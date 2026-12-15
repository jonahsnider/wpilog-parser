import { test } from 'vite-plus/test';
import { DataLogWriter, extractVendorLogs, readRecords } from '../src/index.ts';

test('preserves chunk boundaries and shares the input buffer across metadata changes', async ({ expect }) => {
	const writer = new DataLogWriter();
	const id = writer.start('/CTRE', 'log:hoot');
	writer.append(id, Uint8Array.of(1, 2));
	writer.setMetadata(id, '{}');
	writer.append(id, Uint8Array.of(3));
	writer.finish(id);
	writer.close();

	const bytes = await new Response(writer.readable).bytes();
	const logs = extractVendorLogs(readRecords(bytes));
	expect(logs).toEqual([{ name: '/CTRE', extension: 'hoot', chunks: [Uint8Array.of(1, 2), Uint8Array.of(3)] }]);
	expect(logs[0].chunks[0].buffer).toBe(bytes.buffer);
});

test('rejects path separators in vendor log extensions', async ({ expect }) => {
	const writer = new DataLogWriter();
	writer.start('unsafe', 'log:foo/../../outside');
	writer.close();
	const bytes = await new Response(writer.readable).bytes();
	expect(() => extractVendorLogs(readRecords(bytes))).toThrow('Invalid vendor log extension');
});
