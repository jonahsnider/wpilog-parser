import { existsSync, globSync, openAsBlob, readdirSync, statSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, parse, resolve } from 'node:path';
import { Diagnostic } from 'nostics';
import xz from 'xz-decompress';
import { extractVendorLogs, type VendorLog } from '../extract-vendor-logs.ts';
import { readRecords } from '../read-records.ts';

function inputFiles(paths: string[]): Set<string> {
	const files = new Set<string>();
	for (const path of paths) {
		for (const match of existsSync(path) ? [path] : globSync(path)) {
			const stat = statSync(match);
			if (stat.isFile()) files.add(resolve(match));
			if (stat.isDirectory()) {
				for (const entry of readdirSync(match, { withFileTypes: true })) {
					if (entry.isFile() && /\.wpilog(xz)?$/.test(entry.name)) files.add(resolve(match, entry.name));
				}
			}
		}
	}
	if (!files.size) throw new Error('No WPILOG files matched the supplied paths.');
	return files;
}

async function readLog(file: string): Promise<Uint8Array> {
	if (!file.endsWith('.wpilogxz')) return readFile(file);
	const compressed = await openAsBlob(file);
	const chunks: Uint8Array[] = [];
	try {
		for await (const chunk of new xz.XzReadableStream(compressed.stream())) chunks.push(chunk);
	} catch (cause) {
		// A robot can lose power before the XZ stream is finalized.
		if (!chunks.some((chunk) => chunk.length)) throw new Error(`Could not decompress ${file}`, { cause });
		console.warn(`Could only decompress part of ${file}. Extracting available records.`);
	}
	return Buffer.concat(chunks);
}

// Process one input at a time to bound memory and assign suffixes in entry order.
// oxlint-disable eslint/no-await-in-loop
async function writeLog(file: string, log: VendorLog): Promise<void> {
	const { dir, name } = parse(file);
	for (let i = 0; ; i++) {
		const output = join(dir, `${name}${i ? `_${i}` : ''}.${log.extension}`);
		try {
			await writeFile(output, log.chunks, { flag: 'wx' });
			console.log(`Extracted "${log.name}" to "${output}"`);
			return;
		} catch (error) {
			if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
		}
	}
}

export async function extractVendorLogFiles(paths: string[]): Promise<void> {
	for (const file of inputFiles(paths)) {
		try {
			const logs = extractVendorLogs(readRecords(await readLog(file)));
			if (!logs.length) console.log(`No embedded vendor logs found in "${file}".`);
			for (const log of logs) await writeLog(file, log);
		} catch (error) {
			if (error instanceof Diagnostic) error.sources = [file, ...(error.sources ?? [])];
			throw error;
		}
	}
}
