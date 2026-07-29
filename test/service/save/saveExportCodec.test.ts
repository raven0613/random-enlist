import assert from 'node:assert/strict'
import test from 'node:test'
import {
  decodeSaveExport,
  encodeSaveExport,
} from '../../../src/service/save/codec/saveExportCodec.ts'
import {
  decodeBase64Url,
  encodeBase64Url,
} from '../../../src/service/save/codec/base64Url.ts'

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

test('warns but continues when a valid JSON payload has a mismatched checksum', async () => {
  const exportCode = await encodeSaveExport(SAMPLE_DOCUMENT)
  const container = JSON.parse(
    new TextDecoder().decode(
      decodeBase64Url(exportCode.slice('RE1.'.length)),
    ),
  ) as Record<string, unknown>
  container.checksum = encodeBase64Url(new Uint8Array(32))
  const tamperedCode = `RE1.${encodeBase64Url(
    new TextEncoder().encode(JSON.stringify(container)),
  )}`

  const result = await decodeSaveExport(tamperedCode)

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.deepEqual(result.value, SAMPLE_DOCUMENT)
  assert.deepEqual(result.warnings, [{
    code: 'SAVE_EXPORT_CHECKSUM_MISMATCH',
    message:
      'Save export checksum does not match its payload',
  }])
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
