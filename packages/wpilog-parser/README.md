# wpilog-parser

Read and write [WPILib data log (`.wpilog`)](https://docs.wpilib.org/en/stable/docs/software/telemetry/datalog.html) files in TypeScript & JavaScript.

## Install

```sh
npm install wpilog-parser
```

## Usage

```ts
import { readFile } from 'node:fs/promises';
import { parseDataLog } from 'wpilog-parser';

const bytes = await readFile('./example.wpilog');

for (const record of parseDataLog(bytes)) {
	console.log(record);
}
```

`parseDataLog()` is the preferred API for fully decoded records. It reads and decodes the file in one pass, avoiding the intermediate record allocations made by composing `readRecords()` and `decodeRecords()`.

Use `readRecords()` and `decodeRecords()` separately when you need access to raw records or want to transform the record stream before decoding it. Both approaches produce the same decoded records.

Struct schemas are compiled lazily into reusable decoders, and struct payloads are returned as plain objects, including nested structs and arrays of structs.
In environments where Content Security Policy blocks runtime code generation, decoding falls back to a CSP-safe implementation.

Protobuf entries, such as a `proto:wpi.proto.ProtobufPose2d` entry, are decoded with the `/.schema/proto:*` schemas WPILib logs for them, into `protobuf` records with a plain object payload. See [wpilib-protobuf](https://github.com/jonahsnider/wpilog-parser/tree/main/packages/wpilib-protobuf#readme) for how fields are decoded.
Struct and protobuf values logged before their schemas are yielded once the schemas arrive, with their original timestamps.

A value that can't be decoded for its entry's type, such as a struct or protobuf value that doesn't match its schema or an invalid schema, throws by default.
Apps that should show what they can of a damaged log can pass `{ invalidValues: 'raw' }` to get these as `raw` records holding their bytes instead, and keep reading.

### Streaming

`DataLogStreamParser` decodes a log as its bytes arrive, such as a download, without holding the whole file in memory. It produces the same records as `parseDataLog()`.

```ts
import { DataLogStreamParser } from 'wpilog-parser';

const parser = new DataLogStreamParser();
for await (const chunk of response.body) {
	for (const record of parser.push(chunk)) {
		console.log(record);
	}
}
parser.end();
```

`push()` keeps only the bytes of a record split between chunks. `bytesRead` and `truncated` report progress and a cut-off last record, like they do on `parseDataLog()`'s generator.

### Reading entries on demand

`indexDataLog()` finds where each entry's records are without decoding their values, which is much faster than decoding the whole log. `DataLogIndexDecoder` then decodes the values of only the entries you need, in any order, so an app can show a few entries of a large log right away and decode the rest later.

```ts
import { DataLogIndexDecoder, indexDataLog } from 'wpilog-parser';

const index = indexDataLog(bytes);
const decoder = new DataLogIndexDecoder(index);

const voltage = index.entries.find((entry) => entry.name === '/SystemStats/BatteryVoltage')!;
// Every value as a number, without making a record for each
const values = decoder.decodeNumbers(voltage);
for (let i = 0; i < voltage.length; i++) {
	console.log(voltage.timestamps[i], values?.[i] ?? decoder.decode(voltage, i)?.payload);
}
```

Each started entry has an `IndexedEntry` with its name, type, latest metadata, and the timestamp, payload offset, and payload size of each of its records in typed arrays. An entry ID that was started again after it finished has an entry for each start.
The decoder reads every struct and protobuf schema in the log before decoding any value, so values logged before their schemas decode too.
Indexing stops at a damaged record and reports why in `error`, keeping the records before it. With `{ strict: true }`, a record of an entry that was never started is damage, like it is for `parseDataLog()`.

### Reading selected entries first

When you know which entries to show first, `DataLogIndexer` can scan the log as it arrives and defer allocating the other entries' record arrays. Pass the entire prefix received so far to each `scan()`. It resumes at the first incomplete record.

```ts
import { DataLogIndexer, DataLogIndexDecoder } from 'wpilog-parser';

const indexer = new DataLogIndexer({ select: (name) => name === '/drive/speed' });
const bytes = new Uint8Array(file.size);
let received = 0;
for await (const chunk of file.stream()) {
	bytes.set(chunk, received);
	received += chunk.length;
	indexer.scan(bytes.subarray(0, received));
}

const index = indexer.end();
const decoder = new DataLogIndexDecoder(index);
const speed = index.entries.find((entry) => entry.name === '/drive/speed')!;
console.log(decoder.decodeNumbers(speed));

// Fill the other entries in place. The same decoder can read them now.
index.complete();
```

Schemas are always selected. Deferred entries have `length` zero until `complete()`, but their `recordCount`, `minTimestamp`, and `maxTimestamp` are available immediately. The bounds ignore negative timestamps. Keep the log bytes unchanged while indexing and decoding. Completing the index takes a second scan, so prefer `indexDataLog()` when you need every entry at once.

For bulk numeric reads, use `index.complete({ decodeNumbers: true, compact: true })`. This affects only deferred entries.

- `decodeNumbers` writes scalar numbers directly into `entry.numbers`. Read them with `decoder.decodeNumbers(entry)`. Skip this option if you need raw offsets, individual records, or exact 64-bit integers. Short payloads keep the whole entry on the regular decoding path.
- `compact` stores remaining offsets in `entry.compact.offsets` when they fit in 32 bits and uses `entry.compact.size` for uniform sizes. Both decoder methods understand this layout. For direct access use `entry.compact?.offsets ?? entry.payloadOffsets` and `entry.compact?.size ?? entry.payloadSizes[i]`.

### Writing logs

```ts
import { createWriteStream } from 'node:fs';
import { Writable } from 'node:stream';
import { DataLogWriter } from 'wpilog-parser';

const writer = new DataLogWriter();
const done = writer.readable.pipeTo(Writable.toWeb(createWriteStream('./example.wpilog')));

const speed = writer.start('/drive/speed', 'double');
writer.addStructSchema('Translation2d', 'double x;double y');
writer.addStructSchema('Rotation2d', 'double value');
writer.addStructSchema('Pose2d', 'Translation2d translation;Rotation2d rotation');
const pose = writer.start('/drive/pose', 'struct:Pose2d');

writer.append(speed, 1.5, 20_000);
writer.append(pose, { translation: { x: 1, y: 2 }, rotation: { value: 0.5 } }, 20_000);

writer.close();
await done;
```

`append()` encodes a value for the entry's type. It accepts the same payloads that `parseDataLog()` returns, and `int64` values can also be safe integer numbers. Other types, such as `raw`, take a `Uint8Array`.
Add every struct schema an entry uses, including nested ones, with `addStructSchema()` before appending to the entry.

Timestamps are integer microseconds. When a timestamp is omitted, the writer uses a monotonic clock counting from the JavaScript time origin.

`writer.readable` is a `ReadableStream` of the log's bytes, so it can be piped to any `WritableStream`, such as a file from the browser's File System API, or through a `CompressionStream`. Records are buffered in memory until the stream reads them, and the stream ends after `close()`. To build a log in memory, close the writer and read the whole stream:

```ts
writer.close();
const bytes = new Uint8Array(await new Response(writer.readable).arrayBuffer());
```

### Extract embedded vendor logs

`extractVendorLogs()` returns one log per `log:<extension>` entry. Pass uncompressed WPILOG bytes to `readRecords()`.

```ts
import { extractVendorLogs, readRecords } from 'wpilog-parser';

for (const { name, extension, chunks } of extractVendorLogs(readRecords(bytes))) {
	console.log(name, extension, chunks.length);
}
```

`chunks` contains the raw bytes in file order. Each chunk shares memory with the input, so editing a chunk also changes the input.

A summary of the full API is available in [wpilog-parser.api.md](https://github.com/jonahsnider/wpilog-parser/blob/main/packages/wpilog-parser/etc/wpilog-parser.api.md).

## CLI

List every entry available in a log before writing an analysis script:

```sh
npx wpilog-parser catalog ./example.wpilog
```

The default output is [TOON](https://toonformat.dev). JSON, JSONL/NDJSON, and CSV are also supported:

```sh
npx wpilog-parser catalog ./example.wpilog --json
```

Extract embedded vendor logs from one or more files, directories, or glob patterns.

```sh
npx wpilog-parser extract-vendor-logs ./example.wpilog
npx wpilog-parser extract-vendor-logs ./logs './practice/*.wpilogxz'
```

For each directory, the CLI reads `.wpilog` and `.wpilogxz` files and skips subdirectories.

The CLI saves each vendor log beside its source file. For example, it writes a `log:hoot` entry from `example.wpilog` to `example.hoot`. If that file exists, the CLI tries `example_1.hoot`, `example_2.hoot`, and so on.

`wpilog` includes shell completions via `wpilog complete`:

```sh
# zsh
source <(wpilog complete zsh)

# bash (requires bash 4+ and bash-completion)
source <(wpilog complete bash)

# fish
wpilog complete fish > ~/.config/fish/completions/wpilog.fish

# PowerShell
wpilog complete powershell | Out-String | Invoke-Expression
```

## Agent skill

This package ships an [Agent Skill](https://agentskills.io) at `skills/analyze-wpilog/SKILL.md` that teaches AI coding agents how to use the library.
It allows agents to analyze robot log files themselves, and create reports or insights based on the data stored in the WPILOG.

You can also install the skill with:

```sh
# https://skills.sh/
npx skills add jonahsnider/wpilog-parser
```

With [pnpm 12.11.0 or later](https://pnpm.io/agent-skills), install the package and approve its skill:

```sh
pnpm add wpilog-parser
pnpm approve
```

Approving skills for `wpilog-parser` records the following in your project's `pnpm-workspace.yaml`:

```yaml
permissions:
  wpilog-parser:
    skills: true
```
