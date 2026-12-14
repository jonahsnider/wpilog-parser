import { readFile } from 'node:fs/promises';
import { describe, test } from 'vite-plus/test';
import {
	type DataRecord,
	DataLogIndexDecoder,
	DataLogIndexer,
	DataLogWriter,
	type DecodeRecordsOptions,
	indexDataLog,
	isDataRecord,
	parseDataLog,
} from '../src/index.ts';
import { LOG_FIXTURES } from './helpers/log-fixtures.ts';

const options = { strict: true, invalidValues: 'raw' } as const satisfies DecodeRecordsOptions;

/** Each entry's values, by name, ordered by time */
function byName(records: Iterable<DataRecord>): Map<string, [number, string, unknown][]> {
	const names = new Map<string, [number, string, unknown][]>();
	for (const { entry, timestamp, type, payload } of records) {
		let values = names.get(entry.name);
		if (!values) {
			values = [];
			names.set(entry.name, values);
		}
		values.push([timestamp, type, payload]);
	}
	for (const values of names.values()) {
		// Stable, so values logged at the same time stay in file order
		values.sort((a, b) => a[0] - b[0]);
	}
	return names;
}

/** The data records `parseDataLog` reads before any damage */
function* parseUntilDamage(bytes: Uint8Array): Generator<DataRecord> {
	try {
		for (const record of parseDataLog(bytes, options)) {
			if (isDataRecord(record)) yield record;
		}
	} catch {
		// Leftover data after the last record, like a log cut off by a power loss
	}
}

function* decodeAll(bytes: Uint8Array): Generator<DataRecord> {
	const index = indexDataLog(bytes, options);
	const decoder = new DataLogIndexDecoder(index, options);
	for (const entry of index.entries) {
		for (let i = 0; i < entry.length; i++) {
			const record = decoder.decode(entry, i);
			if (record) yield record;
		}
	}
}

describe('indexDataLog', () => {
	test.for(LOG_FIXTURES)('decodes the same values as parseDataLog for $name', async ({ filePath }, { expect }) => {
		const bytes = await readFile(filePath);
		const expected = byName(parseUntilDamage(bytes));

		expect(byName(decodeAll(bytes))).toStrictEqual(expected);
	});

	test.for(LOG_FIXTURES)('decodes numbers like their records for $name', async ({ filePath }, { expect }) => {
		const index = indexDataLog(await readFile(filePath));
		const decoder = new DataLogIndexDecoder(index);
		const entries = index.entries.filter((entry) => ['double', 'float', 'int64'].includes(entry.type));

		expect(entries.length).toBeGreaterThan(0);
		for (const entry of entries) {
			const records = Array.from({ length: entry.length }, (_, i) => Number(decoder.decode(entry, i)!.payload));
			expect([...decoder.decodeNumbers(entry)!], entry.name).toStrictEqual(records);
		}
	});

	test('stops at a record of an entry that was never started in strict mode', async ({ expect }) => {
		const log = await readFile(LOG_FIXTURES[0]!.filePath);
		// A record of entry 0xffff with an empty payload, then a whole record of a real entry
		const tail = [0x01, 0xff, 0xff, 0, 0, 0x00, 1, 8, 0, 0, 0, 0, 0, 0, 0, 0xf0, 0x3f];
		const bytes = new Uint8Array([...log, ...tail]);
		const records = (index: { entries: { length: number }[] }) =>
			index.entries.reduce((total, entry) => total + entry.length, 0);

		const strict = indexDataLog(bytes, { strict: true });
		expect(strict.error?.message).toContain('No type registered for entry ID 65535');
		expect(strict.bytesRead).toBe(log.byteLength);
		expect(records(strict)).toBe(records(indexDataLog(log)));

		const lenient = indexDataLog(bytes);
		expect(lenient.error).toBeUndefined();
		expect(lenient.bytesRead).toBe(bytes.byteLength);
		expect(records(lenient)).toBe(records(indexDataLog(log)) + 1);
	});

	test('leaves a partial last record out of the bytes read', async ({ expect }) => {
		const bytes = (await readFile(LOG_FIXTURES[0]!.filePath)).subarray(0, -1);
		const index = indexDataLog(bytes);

		expect(index.truncated).toBe(true);
		expect(index.bytesRead).toBeLessThan(bytes.byteLength);
		const whole = indexDataLog(bytes.subarray(0, index.bytesRead));
		expect(whole.truncated).toBe(false);
		expect(whole.bytesRead).toBe(index.bytesRead);
	});
});

async function smallLog(): Promise<Uint8Array> {
	const writer = new DataLogWriter({ extraHeader: 'WPILOG extra header: 🤖' });
	const reused = writer.start('/first', 'double', 'old', 0);
	writer.append(reused, 1.25, -2);
	writer.setMetadata(reused, 'new metadata', 3);
	writer.finish(reused, 4);
	const float = writer.start('/float', 'float', '', 5);
	writer.append(float, 2.5, 6);
	const raw = writer.start('/raw', 'raw', '', 7);
	writer.append(raw, new Uint8Array(300).fill(42), 8);
	writer.close();
	const first = new Uint8Array(await new Response(writer.readable).arrayBuffer());

	// The new writer starts at ID 1 again, so appending its records reuses a finished entry ID.
	const next = new DataLogWriter();
	const int = next.start('/second', 'int64', '', 9);
	next.append(int, -9223372036854775807n, 10);
	next.close();
	const second = new Uint8Array(await new Response(next.readable).arrayBuffer());
	// End with an empty payload starting exactly at EOF for the raw entry.
	return new Uint8Array([...first, ...second.subarray(12), 0, raw, 0, 11]);
}

describe('DataLogIndexer', () => {
	test('decodes numeric runs and preserves variable payloads across reused IDs', async ({ expect }) => {
		const bytes = await smallLog();
		const indexer = new DataLogIndexer({ select: () => false });
		indexer.scan(bytes);
		const preview = indexer.end();
		preview.complete({ decodeNumbers: true, compact: true });
		const decoder = new DataLogIndexDecoder(preview);
		const [first, float, raw, int] = preview.entries;
		expect(decoder.decodeNumbers(first!)).toEqual(new Float64Array([1.25]));
		expect(decoder.decodeNumbers(float!)).toEqual(new Float64Array([2.5]));
		expect(decoder.decodeNumbers(int!)).toEqual(new Float64Array([Number(-9223372036854775807n)]));
		expect(decoder.decode(raw!, 0)?.payload).toEqual(new Uint8Array(300).fill(42));
		expect(decoder.decode(raw!, 1)?.payload).toEqual(new Uint8Array());
	});

	test('a short numeric payload preserves earlier records and exact int64 values', async ({ expect }) => {
		const bytes = new Uint8Array([...(await smallLog()), 0, 1, 2, 12, 42, 43]);
		const indexer = new DataLogIndexer({ select: () => false });
		indexer.scan(bytes);
		const preview = indexer.end();
		preview.complete({ decodeNumbers: true, compact: true });
		const decoder = new DataLogIndexDecoder(preview, options);
		const int = preview.entries.at(-1)!;
		expect(decoder.decodeNumbers(int)).toBeUndefined();
		expect(decoder.decode(int, 0)?.payload).toBe(-9223372036854775807n);
		expect(decoder.decode(int, 1)?.payload).toEqual(new Uint8Array([42, 43]));
	});

	test('compact indexes alone retain exact scalar records', async ({ expect }) => {
		const bytes = await smallLog();
		const indexer = new DataLogIndexer({ select: () => false });
		indexer.scan(bytes);
		const preview = indexer.end();
		preview.complete({ compact: true });
		const decoder = new DataLogIndexDecoder(preview);
		const records = preview.entries.flatMap((entry) =>
			Array.from({ length: entry.length }, (_, i) => decoder.decode(entry, i)!),
		);
		expect(byName(records)).toStrictEqual(byName(decodeAll(bytes)));
		expect(decoder.decodeNumbers(preview.entries[0]!)).toEqual(new Float64Array([1.25]));
	});

	test('defers records across every possible split, including a reused ID', async ({ expect }) => {
		const bytes = await smallLog();
		const expected = byName(decodeAll(bytes));
		for (let cut = 0; cut <= bytes.length; cut++) {
			const indexer = new DataLogIndexer({ ...options, select: (name) => name === '/first' });
			indexer.scan(bytes.slice(0, cut));
			indexer.scan(bytes);
			const preview = indexer.end();
			const decoder = new DataLogIndexDecoder(preview, options);
			const [first, other] = preview.entries;
			expect(first).toMatchObject({
				metadata: 'new metadata',
				finished: true,
				length: 1,
				minTimestamp: Infinity,
				maxTimestamp: -Infinity,
			});
			expect(decoder.decodeNumbers(first!)).toEqual(new Float64Array([1.25]));
			expect(other).toMatchObject({ recordCount: 1, length: 0, minTimestamp: 6, maxTimestamp: 6 });
			preview.complete();
			preview.complete();
			expect(other!.timestamps.length).toBe(1);
			const records = preview.entries.flatMap((entry) =>
				Array.from({ length: entry.length }, (_, i) => decoder.decode(entry, i)!),
			);
			expect(byName(records)).toStrictEqual(expected);
		}
	});
	test('stops both passes at damage and ignores incomplete tails', async ({ expect }) => {
		const bytes = await smallLog();
		for (const tail of [
			[0, 250, 0, 1],
			[0, 1, 8],
		]) {
			const indexer = new DataLogIndexer({ ...options, select: () => false });
			const input = new Uint8Array([...bytes, ...tail]);
			for (let i = 1; i <= input.length; i++) indexer.scan(input.subarray(0, i));
			const index = indexer.end();
			expect(index.bytesRead).toBe(bytes.length);
			expect(index.truncated).toBe(tail.length === 3);
			expect(Boolean(index.error)).toBe(tail.length === 4);
			index.complete();
			expect(index.entries.map((e) => e.length)).toEqual([1, 1, 2, 1]);
		}
	});
});
