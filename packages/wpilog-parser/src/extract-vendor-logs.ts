import type { ReadRecord } from './read-records.ts';
import { ControlRecordType } from './types.ts';

/** An embedded vendor log with its raw payloads in file order. */
export type VendorLog = {
	name: string;
	extension: string;
	chunks: Uint8Array[];
};

/**
 * Return embedded logs in the order their `log:<extension>` entries start.
 * Each chunk references the original record payload.
 * Extensions must start with a letter or digit and contain only ASCII letters, digits, periods, underscores, or hyphens.
 */
export function extractVendorLogs(records: Iterable<ReadRecord>): VendorLog[] {
	const logs: VendorLog[] = [];
	const active = new Map<number, VendorLog>();
	for (const record of records) {
		if (record.kind === 'header') continue;
		if (record.kind === 'data') {
			const { entryId, payload } = record.record;
			active.get(entryId)?.chunks.push(payload);
			continue;
		}
		const { payload } = record;
		if (payload.controlRecordType === ControlRecordType.SetMetadata) continue;
		active.delete(payload.entryId);
		if (payload.controlRecordType !== ControlRecordType.Start || !payload.entryType.startsWith('log:')) continue;

		const extension = payload.entryType.slice(4);
		if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(extension)) {
			throw new Error(`Invalid vendor log extension: ${JSON.stringify(extension)}`);
		}
		const log: VendorLog = { name: payload.entryName, extension, chunks: [] };
		active.set(payload.entryId, log);
		logs.push(log);
	}
	return logs;
}
