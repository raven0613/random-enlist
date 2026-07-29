import assert from 'node:assert/strict'
import test from 'node:test'
import {
  decodeSaveExport,
  encodeSaveExport,
} from '../../../src/service/save/codec/saveExportCodec.ts'

const SAMPLE_DOCUMENT = {
  format: 'random-enlist-save',
  schemaVersion: 1,
  saveId: 'codec-test',
  message: '可攜式存檔',
  values: [1, 2, 3],
}

test('round-trips a JSON-compatible save through the export code', async () => {
  const exportCode = await encodeSaveExport(SAMPLE_DOCUMENT)

  const result = await decodeSaveExport(exportCode)

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.deepEqual(result.value, SAMPLE_DOCUMENT)
})

test('rejects an export code whose authenticated payload was changed', async () => {
  const exportCode = await encodeSaveExport(SAMPLE_DOCUMENT)
  const lastCharacter = exportCode.at(-1)
  assert.ok(lastCharacter)
  const tamperedCode =
    `${exportCode.slice(0, -1)}${lastCharacter === 'A' ? 'B' : 'A'}`

  const result = await decodeSaveExport(tamperedCode)

  assert.equal(result.ok, false)
  assert.ok(
    !result.ok
    && [
      'SAVE_EXPORT_CONTAINER_INVALID',
      'SAVE_EXPORT_CHECKSUM_MISMATCH',
    ].includes(result.code),
  )
})

test('rejects an encoded input before parsing when it exceeds the configured limit', async () => {
  const result = await decodeSaveExport(
    `RE1.${'A'.repeat(101)}`,
    {
      maximumEncodedCharacters: 100,
      maximumDecodedBytes: 1_000,
    },
  )

  assert.deepEqual(result, {
    ok: false,
    code: 'SAVE_EXPORT_TOO_LARGE',
    message: 'Save export exceeds 100 encoded characters',
  })
})
