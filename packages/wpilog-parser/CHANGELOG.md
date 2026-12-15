# Changelog

## [4.8.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.7.0...wpilog-parser-v4.8.0) (2026-12-15)


### Features

* **wpilog-parser:** extract embedded vendor logs from the CLI and library ([58cd9d3](https://github.com/jonahsnider/wpilog-parser/commit/58cd9d3117cd950e2332647cfb2e9b88080e2d7c))

## [4.7.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.6.0...wpilog-parser-v4.7.0) (2026-12-14)


### Features

* **wpilog-parser:** decode deferred numbers and compact log indexes ([#136](https://github.com/jonahsnider/wpilog-parser/issues/136)) ([6d18717](https://github.com/jonahsnider/wpilog-parser/commit/6d187175505dbb752e26f6182baa44c3e147fe7c))

## [4.6.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.5.1...wpilog-parser-v4.6.0) (2026-12-14)


### Features

* **wpilog-parser:** index selected entries as log bytes arrive ([be5dabb](https://github.com/jonahsnider/wpilog-parser/commit/be5dabb20606daa48b87e715d4affbdb8fedc064))

## [4.5.1](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.5.0...wpilog-parser-v4.5.1) (2026-12-14)


### Bug Fixes

* **deps:** update dependency [@bomb](https://github.com/bomb).sh/tab to ^0.0.24 ([#134](https://github.com/jonahsnider/wpilog-parser/issues/134)) ([5d448bf](https://github.com/jonahsnider/wpilog-parser/commit/5d448bfde9319c378471d9c07148acca748c09e1))


### Performance Improvements

* speed up WPILOG catalog scans and CSV formatting ([58bc992](https://github.com/jonahsnider/wpilog-parser/commit/58bc992d9fac9f83455dc1f64a4fcff45ef6877f))
* **wpilog-parser:** speed up bulk numeric decoding in JavaScriptCore ([7ab5cb7](https://github.com/jonahsnider/wpilog-parser/commit/7ab5cb7c58d5a97c780e1e356b8bed0cf8219e91))

## [4.5.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.4.1...wpilog-parser-v4.5.0) (2026-11-28)


### Features

* index logs and decode entries on demand with indexDataLog ([0459188](https://github.com/jonahsnider/wpilog-parser/commit/0459188d0441adfa25f57a516ed7b837b6ff8073))

## [4.4.1](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.4.0...wpilog-parser-v4.4.1) (2026-11-25)


### Bug Fixes

* release packages whose npm publish failed ([5ea6a5c](https://github.com/jonahsnider/wpilog-parser/commit/5ea6a5cbacc2bb30faba08def48f8154d88d9045))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-protobuf bumped to 1.0.1
    * wpilib-struct bumped to 1.1.1

## [4.4.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.3.0...wpilog-parser-v4.4.0) (2026-11-25)


### Features

* decode protobuf entries ([a65cf69](https://github.com/jonahsnider/wpilog-parser/commit/a65cf69ebefe0f1f26a584e1d5545d8ba373561f))
* parse logs from chunks as they arrive with DataLogStreamParser ([7cb23ca](https://github.com/jonahsnider/wpilog-parser/commit/7cb23ca3a650938bf6d86b58377d2b1b1d6ddb6e))
* yield values that can't be decoded as raw records with invalidValues ([27b2758](https://github.com/jonahsnider/wpilog-parser/commit/27b2758f1c60ff63d99f2f2742abae216adb9e77))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-protobuf bumped to 1.0.0

## [4.3.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.2.1...wpilog-parser-v4.3.0) (2026-11-19)


### Features

* write WPILOG files with DataLogWriter ([22f737d](https://github.com/jonahsnider/wpilog-parser/commit/22f737dd9be65915755dc305c5a97fcc39435dfb))


### Bug Fixes

* register struct schemas only once their record can be written ([63076ae](https://github.com/jonahsnider/wpilog-parser/commit/63076ae79fc1fcbf68e06cc8b301814171204427))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-struct bumped to 1.1.0

## [4.2.1](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.2.0...wpilog-parser-v4.2.1) (2026-11-19)


### Bug Fixes

* decode 8-byte record timestamps as signed ([20180df](https://github.com/jonahsnider/wpilog-parser/commit/20180dfe3d90db79ba60f5772eafe9413f59e4c8))
* **deps:** update dependency [@bomb](https://github.com/bomb).sh/tab to ^0.0.23 ([#102](https://github.com/jonahsnider/wpilog-parser/issues/102)) ([dd5f507](https://github.com/jonahsnider/wpilog-parser/commit/dd5f50732214d9e91f1817831fb7f4cee25e9674))

## [4.2.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.1.0...wpilog-parser-v4.2.0) (2026-11-16)


### Features

* report truncated logs on parser generators ([a2d2c1a](https://github.com/jonahsnider/wpilog-parser/commit/a2d2c1adb0e0d32276a260e795cd7e5c99cfd2a4))


### Bug Fixes

* decode int64[] values as signed ([d359514](https://github.com/jonahsnider/wpilog-parser/commit/d3595142e2d2c447eb2da3d9af419dcd910d34b3))

## [4.1.0](https://github.com/jonahsnider/wpilog-parser/compare/wpilog-parser-v4.0.0...wpilog-parser-v4.1.0) (2026-11-16)


### Features

* expose bytesRead on parser generators to track progress ([db6bf86](https://github.com/jonahsnider/wpilog-parser/commit/db6bf86fa6b897a36f48a547f5f5134ac40c51e1))

## [4.0.0](https://github.com/jonahsnider/wpilog-parser/compare/v3.2.2...v4.0.0) (2026-11-15)


### ⚠ BREAKING CHANGES

* data records now have an `entry` field (`{ entryId, name, type, metadata }`) instead of `entryId`, `name`, and `metadata` fields. Use `record.entry.name` instead of `record.name`.
* `timestamp` on decoded records, `RawRecord`, and `ReadRecord` is now a `number` instead of a `bigint`.

### Features

* share one entry object across decoded data records ([a6b0791](https://github.com/jonahsnider/wpilog-parser/commit/a6b0791a79bee451ee5c7e27b80a164c82726abc))
* use number instead of bigint for timestamps ([1de65de](https://github.com/jonahsnider/wpilog-parser/commit/1de65deeaea9fc9a349c15d8bdeb674948d4caab))

## [3.2.2](https://github.com/jonahsnider/wpilog-parser/compare/v3.2.1...v3.2.2) (2026-11-15)


### Performance Improvements

* make record creation faster during decode ([#94](https://github.com/jonahsnider/wpilog-parser/issues/94)) ([6a09f53](https://github.com/jonahsnider/wpilog-parser/commit/6a09f53c1434f7dfa2f8e7a1de2df7b6099c9a68))
* reduce heap memory usage from raw log entries ([#93](https://github.com/jonahsnider/wpilog-parser/issues/93)) ([07c2b33](https://github.com/jonahsnider/wpilog-parser/commit/07c2b33a70c5a3f5ab86076482fc010f07d4e743))
* **wpilib-struct:** use closures instead of plain interpreted decoding ([#83](https://github.com/jonahsnider/wpilog-parser/issues/83)) ([e24f2a0](https://github.com/jonahsnider/wpilog-parser/commit/e24f2a0b95b7da9248476f1ebc17330ab696c852))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-struct bumped to 1.0.2

## [3.2.1](https://github.com/jonahsnider/wpilog-parser/compare/v3.2.0...v3.2.1) (2026-10-31)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-struct bumped to 1.0.1

## [3.2.0](https://github.com/jonahsnider/wpilog-parser/compare/v3.1.2...v3.2.0) (2026-10-31)


### Features

* extract wpilib-struct into a pnpm workspace ([801f4b8](https://github.com/jonahsnider/wpilog-parser/commit/801f4b86380a52c96e0e21e2824247a25a47f8d7))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * wpilib-struct bumped to 1.0.0

## [3.1.2](https://github.com/jonahsnider/wpilog-parser/compare/v3.1.1...v3.1.2) (2026-10-27)


### Performance Improvements

* replace Chevrotain with a hand-written struct parser ([#72](https://github.com/jonahsnider/wpilog-parser/issues/72)) ([b928902](https://github.com/jonahsnider/wpilog-parser/commit/b9289028774f036d486efe6fb1483b7931c75799))

## [3.1.1](https://github.com/jonahsnider/wpilog-parser/compare/v3.1.0...v3.1.1) (2026-10-24)


### Performance Improvements

* reduce bigint operations in timestamp decoding ([#70](https://github.com/jonahsnider/wpilog-parser/issues/70)) ([5d60dbc](https://github.com/jonahsnider/wpilog-parser/commit/5d60dbc3d131c0d849440e007a6e5e3f045d4594))

## [3.1.0](https://github.com/jonahsnider/wpilog-parser/compare/v3.0.0...v3.1.0) (2026-10-24)


### Features

* add shell completions to CLI ([#68](https://github.com/jonahsnider/wpilog-parser/issues/68)) ([b23f30b](https://github.com/jonahsnider/wpilog-parser/commit/b23f30b000c82c1a19f19b14496d71c9b9899527))

## [3.0.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.5.0...v3.0.0) (2026-10-20)


### ⚠ BREAKING CHANGES

* return struct payloads as plain objects ([#63](https://github.com/jonahsnider/wpilog-parser/issues/63))

### Features

* return struct payloads as plain objects ([#63](https://github.com/jonahsnider/wpilog-parser/issues/63)) ([79567a1](https://github.com/jonahsnider/wpilog-parser/commit/79567a1d5ed5c2a12cfbe7f0e6a0eade2cc42755))

## [2.5.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.4.1...v2.5.0) (2026-10-19)


### Features

* report CLI status with OSC 7501 ([8533227](https://github.com/jonahsnider/wpilog-parser/commit/8533227569f83fe57c554f1d4867302d881a5dc5))


### Bug Fixes

* fix struct fields named __proto__ in structPayloadToJson ([6a1baf2](https://github.com/jonahsnider/wpilog-parser/commit/6a1baf25b67f677df6d8a8b003dafa5649d9eaf7))
* replace dependencies when struct schemas change ([76d4bf9](https://github.com/jonahsnider/wpilog-parser/commit/76d4bf9ec41019b134803e8d6a8068ffbba22839))


### Performance Improvements

* improve struct parsing by compiling decoders for struct schemas ([a6f827e](https://github.com/jonahsnider/wpilog-parser/commit/a6f827ea3bfbe62272d45efc8ca4ad6a7350c75b))

## [2.4.1](https://github.com/jonahsnider/wpilog-parser/compare/v2.4.0...v2.4.1) (2026-09-29)


### Bug Fixes

* fix path to wpilog binary in package.json ([ec35788](https://github.com/jonahsnider/wpilog-parser/commit/ec357884e33457a2fba4d44220da51b64831d682))

## [2.4.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.3.0...v2.4.0) (2026-09-29)


### Features

* add parseDataLog() for faster end-to-end log parse workflows ([e0fbc63](https://github.com/jonahsnider/wpilog-parser/commit/e0fbc63a1b37f7c52f254fadbc8bc3bea5edf9fd))
* support parsing bit-field members in structs ([04a7f6f](https://github.com/jonahsnider/wpilog-parser/commit/04a7f6f60bba3c8e9efa7ab166e2a0e305d8876a))
* use structured error messages for CLI and parser ([c153489](https://github.com/jonahsnider/wpilog-parser/commit/c153489048f3e93d518a4065841db56e817001c5))


### Bug Fixes

* fix struct records that reuse schema definition entry IDs ([b74bf28](https://github.com/jonahsnider/wpilog-parser/commit/b74bf28eb9f884e49cab37420df885ea5eadf24f))
* handle /NT:/ prefixed log entry names in structschema records ([dec70c3](https://github.com/jonahsnider/wpilog-parser/commit/dec70c3790cfda31950a88c2cf4818d2d70c524c))
* handle SetMetadata control records ([47eb955](https://github.com/jonahsnider/wpilog-parser/commit/47eb9559922e6cc59e51b28b183b1213a4ca9a42))
* only use erasable TS syntax ([4c39435](https://github.com/jonahsnider/wpilog-parser/commit/4c39435ecb59a97c99463ca219d8b84208f54a09))

## [2.3.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.2.0...v2.3.0) (2026-08-24)


### Features

* add wpilog CLI ([#26](https://github.com/jonahsnider/wpilog-parser/issues/26)) ([fdc6caa](https://github.com/jonahsnider/wpilog-parser/commit/fdc6caa04586a074ee0b0b1a7451e07a6e1b6893))

## [2.2.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.1.0...v2.2.0) (2026-04-26)


### Features

* rename skill to analyze-wpilog ([5d399e6](https://github.com/jonahsnider/wpilog-parser/commit/5d399e602d1ec5e45fd1b6244dde1ea9afe490ab))

## [2.1.0](https://github.com/jonahsnider/wpilog-parser/compare/v2.0.0...v2.1.0) (2026-04-25)


### Features

* add graceful handling of corrupt log records ([1fd15cf](https://github.com/jonahsnider/wpilog-parser/commit/1fd15cf541c6234182a05f335095669c63deb321))
* include SKILL.md in npm package ([2bdf6f0](https://github.com/jonahsnider/wpilog-parser/commit/2bdf6f0816f4c68a43e39b81417b4267d55638b0))


### Bug Fixes

* fix catalogEntries() not normalizing names ([5c92e53](https://github.com/jonahsnider/wpilog-parser/commit/5c92e539cf20f13ebcef5e4fa2f857a3069e79d4))

## [2.0.0](https://github.com/jonahsnider/wpilog-parser/compare/v1.0.1...v2.0.0) (2026-04-17)


### ⚠ BREAKING CHANGES

* remove support for parsing streams

### Features

* remove support for parsing streams ([bd3fab7](https://github.com/jonahsnider/wpilog-parser/commit/bd3fab7014c740da3b4a2db2e71527d01f94e7a2))


### Bug Fixes

* fix return type of catalogEntries() ([26076c3](https://github.com/jonahsnider/wpilog-parser/commit/26076c3b77a8cc84763af5f2172b96f3b00e5ada))

## [1.0.1](https://github.com/jonahsnider/wpilog-js/compare/v1.0.0...v1.0.1) (2026-04-03)


### Bug Fixes

* rename to wpilog-parser ([1b3258d](https://github.com/jonahsnider/wpilog-js/commit/1b3258d52c9e0118ce51c7203c4349195a336291))

## 1.0.0 (2026-03-31)


### Features

* export DataRecord.ControlRecord types and isDataRecord helper ([c5b09fa](https://github.com/jonahsnider/wpilog-js/commit/c5b09faf8d860d2ca4bb3e6bc26ea28e2c1b19c7))
* initial implementation ([b02a841](https://github.com/jonahsnider/wpilog-js/commit/b02a8419351888bc1a25d930f1df829df3e26f32))
* support loading DataLog from buffer and iterating over just entry metadata ([1b4ea32](https://github.com/jonahsnider/wpilog-js/commit/1b4ea326484ac4d772d1834148203da7f90691d1))
