import {
	type DecodeRecordsOptions,
	normalizeEntryName,
	PROTOBUF_SCHEMA_TYPE,
	RecordDecoder,
} from './decode-records.ts';
import { diagnostics } from './diagnostics.ts';
import {
	type DataLogInput,
	readControlRecordPayload,
	readHeader,
	readTimestamp,
	readVarInt,
	truncatedHeaderError,
} from './read-records.ts';
import { type CatalogEntry, ControlRecordType, type DataLogHeader, type DataRecord } from './types.ts';

/** An entry of an indexed log, from its Start control record to its Finish control record, see {@link indexDataLog}. */
export type IndexedEntry = CatalogEntry & {
	/** Whether a Finish control record ended it. */
	finished: boolean;
	/** How many data records it has. */
	length: number;
	/** Timestamp of each data record in microseconds, in file order. Only the first `length` are used. */
	timestamps: Float64Array<ArrayBuffer>;
	/** Where each data record's payload starts in the log's bytes. Only the first `length` are used. */
	payloadOffsets: Float64Array<ArrayBuffer>;
	/** Size of each data record's payload in bytes. Only the first `length` are used. */
	payloadSizes: Uint32Array<ArrayBuffer>;
	/** When decoded during completion, values replace payload offsets and sizes. */
	numbers?: Float64Array<ArrayBuffer> | undefined;
	/** Compact offsets replace payloadOffsets. A constant size replaces payloadSizes when all sizes match. */
	compact?: { offsets: Uint32Array<ArrayBuffer>; size: number | undefined } | undefined;
};

/** Where the records of a WPILOG file are, see {@link indexDataLog}. */
export type DataLogIndex = {
	header: DataLogHeader;
	/** The log's bytes, which payload offsets point into. */
	bytes: Uint8Array;
	/**
	 * Every entry in the order they were started, with their latest metadata. An entry ID that was started again after
	 * it finished has an entry for each start.
	 */
	entries: IndexedEntry[];
	/** Bytes of the input up to the end of the last record indexed, including the file header. */
	bytesRead: number;
	/** Whether the input ended partway through a record, such as a log cut off by a power loss. */
	truncated: boolean;
	/**
	 * Why indexing stopped before the end of the input: a control record that couldn't be read, or in strict mode a data
	 * record of an entry that wasn't started. Records before it are indexed.
	 */
	error: Error | undefined;
};

/** Records selected for immediate decoding, with counts and time bounds for the whole entry. */
export type PreviewEntry = IndexedEntry & {
	/** Total records, including those deferred until completion. */
	recordCount: number;
	/** Earliest nonnegative timestamp, or Infinity if none. */
	minTimestamp: number;
	/** Latest nonnegative timestamp, or -Infinity if none. */
	maxTimestamp: number;
};

/** A partial index whose deferred entries have length zero until complete() fills them in place. */
export type DataLogPreview = Omit<DataLogIndex, 'entries'> & {
	entries: PreviewEntry[];
	/**
	 * Populate deferred entries once, keeping the input unchanged until this returns.
	 * With `decodeNumbers`, valid scalar numbers are stored as doubles instead of indexing their payloads.
	 * Use `decodeNumbers()` to read them. With `compact`, remaining entries use 32-bit offsets when possible
	 * and share one size for uniform payloads. Both options leave selected entries unchanged.
	 */
	complete: (options?: { decodeNumbers?: boolean; compact?: boolean }) => void;
};

type ScanEntry = PreviewEntry & { selected: boolean; numericWidth: number; isDouble: boolean };
type SelectEntry = (name: string, type: string) => boolean;

const INITIAL_CAPACITY = 16;

function startEntry(
	entryId: number,
	name: string,
	type: string,
	metadata: string,
	select: SelectEntry | undefined,
): ScanEntry {
	name = normalizeEntryName(name);
	const selected = !select || type === 'structschema' || type === PROTOBUF_SCHEMA_TYPE || select(name, type);
	const capacity = selected ? INITIAL_CAPACITY : 0;
	return {
		entryId,
		name,
		selected,
		// Keep the same object shape through both passes and avoid comparing type strings per sample.
		numbers: undefined,
		compact: undefined,
		isDouble: type === 'double',
		numericWidth: type === 'double' || type === 'int64' ? 8 : type === 'float' ? 4 : 0,
		recordCount: 0,
		minTimestamp: Infinity,
		maxTimestamp: -Infinity,
		type,
		metadata,
		finished: false,
		length: 0,
		timestamps: new Float64Array(capacity),
		payloadOffsets: new Float64Array(capacity),
		payloadSizes: new Uint32Array(capacity),
	};
}

function grow(entry: IndexedEntry): void {
	const { length } = entry;

	const timestamps = new Float64Array(length * 2);
	timestamps.set(entry.timestamps);
	entry.timestamps = timestamps;
	const payloadOffsets = new Float64Array(length * 2);
	payloadOffsets.set(entry.payloadOffsets);
	entry.payloadOffsets = payloadOffsets;
	const payloadSizes = new Uint32Array(length * 2);
	payloadSizes.set(entry.payloadSizes);
	entry.payloadSizes = payloadSizes;
}

function appendCompact(
	entry: ScanEntry,
	compact: NonNullable<IndexedEntry['compact']>,
	offset: number,
	size: number,
): void {
	const { length } = entry;
	compact.offsets[length] = offset;
	if (!length) compact.size = size;
	if (compact.size === size) return;
	// Only allocate per-record sizes when the first different payload arrives.
	if (compact.size !== undefined) {
		entry.payloadSizes = new Uint32Array(entry.recordCount);
		entry.payloadSizes.fill(compact.size, 0, length);
		compact.size = undefined;
	}
	entry.payloadSizes[length] = size;
}

function indexControlRecord(
	bytes: Uint8Array,
	entries: ScanEntry[],
	open: (ScanEntry | undefined)[],
	select: SelectEntry | undefined,
): Error | undefined {
	let payload;
	try {
		payload = readControlRecordPayload(bytes);
	} catch (cause) {
		return cause instanceof Error ? cause : new Error(String(cause));
	}
	switch (payload.controlRecordType) {
		case ControlRecordType.Start: {
			const entry = startEntry(payload.entryId, payload.entryName, payload.entryType, payload.entryMetadata, select);
			entries.push(entry);
			open[payload.entryId] = entry;
			break;
		}
		case ControlRecordType.Finish: {
			const entry = open[payload.entryId];
			if (entry) {
				entry.finished = true;
				open[payload.entryId] = undefined;
			}
			break;
		}
		case ControlRecordType.SetMetadata: {
			const entry = open[payload.entryId];
			if (entry) entry.metadata = payload.entryMetadata;
			break;
		}
	}
	return undefined;
}

/** Scan successive prefixes of a WPILOG. Only selected entries and schemas need record storage on the first pass. */
export class DataLogIndexer {
	private readonly entries: ScanEntry[] = [];
	private open: (ScanEntry | undefined)[] = [];
	private readonly select: SelectEntry | undefined;
	private readonly strict: boolean;
	private header: DataLogHeader | undefined;
	private error: Error | undefined;
	private offset = 0;
	private recordsOffset = 0;
	private bytes: Uint8Array = new Uint8Array();
	private ended = false;

	constructor(options: { strict?: boolean; select?: (name: string, type: string) => boolean } = {}) {
		this.select = options.select;
		this.strict = options.strict ?? false;
	}

	/** Supply all bytes received so far, including the unchanged prefix from the previous call. */
	scan(bytes: Uint8Array): void {
		if (this.ended || bytes.length < this.bytes.length) throw new Error('Expected a growing log before end()');
		this.bytes = bytes;
		if (this.error) return;
		const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		if (!this.header) {
			const opened = readHeader(bytes, view);
			if (!opened) return;
			this.header = opened.header;
			this.offset = this.recordsOffset = opened.recordsOffset;
		}
		this.offset = this.scanRecords(view, this.offset, bytes.length, false);
	}

	/** End input. Throws for an incomplete file header. Call complete() after reading the selected entries. */
	end(): DataLogPreview {
		if (this.ended) throw new Error('Log index already ended');
		const { header, bytes, entries, error, offset } = this;
		if (!header) throw truncatedHeaderError(bytes.length);
		this.ended = true;
		let complete = false;
		return {
			header,
			bytes,
			entries,
			error,
			bytesRead: offset,
			truncated: !error && offset < bytes.length,
			complete: ({ decodeNumbers = false, compact = false } = {}) => {
				if (complete) return;
				complete = true;
				let deferred = false;
				for (const entry of entries) {
					if (entry.selected || !entry.recordCount) continue;
					deferred = true;
					entry.timestamps = new Float64Array(entry.recordCount);
					if (decodeNumbers && entry.numericWidth) {
						entry.numbers = new Float64Array(entry.recordCount);
						continue;
					}
					if (compact && offset <= 0xffff_ffff) {
						entry.compact = { offsets: new Uint32Array(entry.recordCount), size: undefined };
						continue;
					}
					entry.payloadOffsets = new Float64Array(entry.recordCount);
					entry.payloadSizes = new Uint32Array(entry.recordCount);
				}
				if (deferred) {
					this.open = [];
					this.scanRecords(
						new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
						this.recordsOffset,
						offset,
						true,
					);
				}
			},
		};
	}

	private scanRecords(view: DataView, offset: number, total: number, replay: boolean): number {
		const { entries, open, bytes, select } = this;
		let ordinal = 0;
		while (offset < total) {
			const bitfield = view.getUint8(offset);
			const entryIdLength = 1 + (bitfield & 3);
			const payloadSizeLength = 1 + ((bitfield >> 2) & 3);
			const timestampLength = 1 + ((bitfield >> 4) & 7);
			const payloadOffset = offset + 1 + entryIdLength + payloadSizeLength + timestampLength;
			if (payloadOffset > total) break;
			const entryId = readVarInt(view, offset + 1, entryIdLength);
			const payloadSize = readVarInt(view, offset + 1 + entryIdLength, payloadSizeLength);
			const end = payloadOffset + payloadSize;
			if (end > total) break;
			if (entryId === 0) {
				if (replay) {
					// Only replay validated records. Reuse the original entries even when IDs were recycled.
					const kind = bytes[payloadOffset];
					if (kind === ControlRecordType.Start) {
						const entry = entries[ordinal++]!;
						open[entry.entryId] = entry;
					} else if (kind === ControlRecordType.Finish) {
						open[view.getUint32(payloadOffset + 1, true)] = undefined;
					}
				} else {
					this.error = indexControlRecord(bytes.subarray(payloadOffset, end), entries, open, select);
					if (this.error) break;
				}
			} else {
				const entry = open[entryId];
				if (entry) {
					const timestamp = readTimestamp(view, payloadOffset - timestampLength, timestampLength);
					if (!replay) {
						entry.recordCount++;
						// A single short record requires normal decoding for the whole entry.
						if (payloadSize < entry.numericWidth) entry.numericWidth = 0;
						if (timestamp >= 0) {
							if (timestamp < entry.minTimestamp) entry.minTimestamp = timestamp;
							if (timestamp > entry.maxTimestamp) entry.maxTimestamp = timestamp;
						}
					}
					if (entry.selected !== replay) {
						// Only the first pass grows arrays. Deferred entries have their exact capacity.
						const { length } = entry;
						if (!replay && length === entry.timestamps.length) grow(entry);
						entry.timestamps[length] = timestamp;
						if (entry.numbers) {
							entry.numbers[length] = entry.isDouble
								? view.getFloat64(payloadOffset, true)
								: entry.numericWidth === 4
									? view.getFloat32(payloadOffset, true)
									: readInt64Number(view, payloadOffset);
						} else if (entry.compact) {
							appendCompact(entry, entry.compact, payloadOffset, payloadSize);
						} else {
							entry.payloadOffsets[length] = payloadOffset;
							entry.payloadSizes[length] = payloadSize;
						}
						entry.length = length + 1;
					}
				} else if (this.strict) {
					this.error = diagnostics.WPILOG_R0006({ entryId });
					break;
				}
			}
			offset = end;
		}
		return offset;
	}
}

/**
 * Index every entry without decoding its values. Use {@link DataLogIndexer} for incremental or selective reads.
 * Throws for an invalid file header. Indexing stops at a damaged record, see {@link DataLogIndex.error}. With
 * `strict`, a data record for an entry that was never started or already finished is damage.
 */
export function indexDataLog(input: DataLogInput, options: { strict?: boolean } = {}): DataLogIndex {
	const indexer = new DataLogIndexer({ strict: options.strict ?? false });
	indexer.scan(input instanceof Uint8Array ? input : new Uint8Array(input));
	const { complete: _, ...index } = indexer.end();
	return index;
}

// One rounding of the exact sum, like converting the bigint.
function readInt64Number(view: DataView, offset: number): number {
	return view.getUint32(offset, true) + view.getInt32(offset + 4, true) * 2 ** 32;
}

/** Decode an indexed log's entries in any order, reading schemas first. */
export class DataLogIndexDecoder {
	private readonly bytes: Uint8Array;
	private readonly view: DataView;
	private readonly decoder: RecordDecoder;

	/** Accepts the `invalidValues` option of `parseDataLog`. */
	constructor(index: DataLogIndex, options: Pick<DecodeRecordsOptions, 'invalidValues'> = {}) {
		this.bytes = index.bytes;
		this.view = new DataView(index.bytes.buffer, index.bytes.byteOffset, index.bytes.byteLength);
		this.decoder = new RecordDecoder(options);
		for (const entry of index.entries) {
			if (entry.type === 'structschema' || entry.type === PROTOBUF_SCHEMA_TYPE) {
				for (let i = 0; i < entry.length; i++) {
					this.decode(entry, i);
				}
			}
		}
	}

	/**
	 * Decode every value of a `double`, `float`, or `int64` entry as a number, in file order, without making a record for
	 * each. `int64` values beyond `Number.MAX_SAFE_INTEGER` round to the nearest number. Returns `undefined` for other
	 * types, and when a value is too short to read, so its records can be decoded one at a time with {@link DataLogIndexDecoder.decode}.
	 */
	decodeNumbers(entry: IndexedEntry): Float64Array<ArrayBuffer> | undefined {
		if (entry.numbers) return entry.numbers;
		if (entry.type !== 'double' && entry.type !== 'float' && entry.type !== 'int64') return undefined;
		const { length, payloadSizes, compact } = entry;
		const payloadOffsets = compact?.offsets ?? entry.payloadOffsets;
		const { view } = this;
		// Integer offsets make bulk DataView reads faster in JavaScriptCore. Keep larger offsets intact.
		const small = view.byteLength <= 0x7fff_ffff;
		const values = new Float64Array(length);
		switch (entry.type) {
			case 'double':
				for (let i = 0; i < length; i++) {
					if ((compact?.size ?? payloadSizes[i]!) < 8) return undefined;
					values[i] = view.getFloat64(small ? payloadOffsets[i]! | 0 : payloadOffsets[i]!, true);
				}
				return values;
			case 'float':
				for (let i = 0; i < length; i++) {
					if ((compact?.size ?? payloadSizes[i]!) < 4) return undefined;
					values[i] = view.getFloat32(small ? payloadOffsets[i]! | 0 : payloadOffsets[i]!, true);
				}
				return values;
			case 'int64':
				for (let i = 0; i < length; i++) {
					if ((compact?.size ?? payloadSizes[i]!) < 8) return undefined;
					const offset = small ? payloadOffsets[i]! | 0 : payloadOffsets[i]!;
					values[i] = readInt64Number(view, offset);
				}
				return values;
		}
	}

	/**
	 * Decode data record `index` of `entry`. Returns `undefined` for a struct or protobuf value whose schema was never
	 * logged. For entries with `numbers`, use `decodeNumbers()` instead as raw offsets are unavailable.
	 * Throws for an invalid value unless `invalidValues` is `'raw'`.
	 */
	decode(entry: IndexedEntry, index: number): DataRecord | undefined {
		if (entry.numbers) throw new Error('Use decodeNumbers() for entries decoded during completion');
		const compact = entry.compact;
		// Only control records decode to anything else
		return this.decoder.decodeEntryData(
			entry,
			entry.timestamps[index]!,
			this.bytes,
			this.view,
			(compact?.offsets ?? entry.payloadOffsets)[index]!,
			compact?.size ?? entry.payloadSizes[index]!,
		) as DataRecord | undefined;
	}
}
