import { readFile } from 'node:fs/promises';
import { encode as encodeAsToon } from '@toon-format/toon';
import { Diagnostic } from 'nostics';
import { catalogEntries, type CatalogEntry } from '../catalog.ts';
import { diagnostics } from '../diagnostics.ts';
import { readControlRecordPayload, RecordCursor, type ReadRecord } from '../read-records.ts';

export type CatalogFormat = 'toon' | 'json' | 'jsonl' | 'ndjson' | 'csv';

export type CatalogOutputOptions = {
	json?: boolean;
	jsonl?: boolean;
	ndjson?: boolean;
	csv?: boolean;
};

function* controlRecords(bytes: Uint8Array): Generator<ReadRecord> {
	const cursor = RecordCursor.open(bytes);
	while (cursor.next()) {
		if (cursor.entryId !== 0) continue;
		yield {
			kind: 'control',
			entryId: 0,
			timestamp: cursor.timestamp,
			payload: readControlRecordPayload(cursor.getPayload()),
		};
	}
}

export async function catalogFile(filePath: string): Promise<CatalogEntry[]> {
	let bytes: Buffer<ArrayBuffer>;
	try {
		bytes = await readFile(filePath);
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
			throw diagnostics.WPILOG_C0003({ filePath, cause: error });
		}

		throw error;
	}

	try {
		return Array.from(catalogEntries(controlRecords(bytes)));
	} catch (error) {
		if (error instanceof Diagnostic) {
			error.sources = [filePath, ...(error.sources ?? [])];
		}
		throw error;
	}
}

export function selectCatalogFormat(options: CatalogOutputOptions): CatalogFormat {
	const selected = [options.json && 'json', (options.jsonl || options.ndjson) && 'jsonl', options.csv && 'csv'].filter(
		(format): format is CatalogFormat => Boolean(format),
	);
	if (selected.length > 1) {
		throw diagnostics.WPILOG_C0002();
	}
	return selected[0] ?? 'toon';
}

function escapeCsv(text: string): string {
	if (/[",\r\n]/.test(text)) {
		return `"${text.replaceAll('"', '""')}"`;
	}
	return text;
}

/** Serialize catalog entries in the selected output format. */
export function formatCatalog(entries: CatalogEntry[], format: CatalogFormat = 'toon'): string {
	switch (format) {
		case 'toon':
			return encodeAsToon(entries);
		case 'json':
			return JSON.stringify(entries, null, 2);
		case 'jsonl':
		case 'ndjson':
			return entries.map((entry) => JSON.stringify(entry)).join('\n');
		case 'csv': {
			const escaped = new Map<string, string>();
			const escapeRepeated = (text: string): string => {
				let cell = escaped.get(text);
				if (cell === undefined) {
					cell = escapeCsv(text);
					escaped.set(text, cell);
				}
				return cell;
			};
			return [
				'entryId,name,type,metadata',
				...entries.map(
					({ entryId, name, type, metadata }) =>
						`${entryId},${escapeCsv(name)},${escapeRepeated(type)},${escapeRepeated(metadata)}`,
				),
			].join('\n');
		}
	}
}
