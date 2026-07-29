import {
  SAVE_CONFIG,
} from '../../../configs/save/saveConfig.ts'
import {
  decodeBase64Url,
  encodeBase64Url,
} from './base64Url.ts'

const EXPORT_PREFIX = 'RE1.'
const EXPORT_CONTAINER_VERSION = 1
const TEXT_ENCODER = new TextEncoder()
const TEXT_DECODER = new TextDecoder('utf-8', {
  fatal: true,
})

interface SaveExportContainerV1 {
  readonly version: typeof EXPORT_CONTAINER_VERSION
  readonly compression: 'gzip'
  readonly checksum: string
  readonly payload: string
}

export interface SaveExportWarning {
  readonly code: 'SAVE_EXPORT_CHECKSUM_MISMATCH'
  readonly message: string
}

export type DecodeSaveExportResult =
  | {
      readonly ok: true
      readonly value: unknown
      readonly warnings: readonly SaveExportWarning[]
    }
  | {
      readonly ok: false
      readonly code:
        | 'SAVE_EXPORT_TOO_LARGE'
        | 'SAVE_EXPORT_CONTAINER_INVALID'
        | 'SAVE_EXPORT_DECOMPRESSION_FAILED'
        | 'SAVE_EXPORT_JSON_INVALID'
      readonly message: string
    }

type SaveExportFailureCode = Extract<
  DecodeSaveExportResult,
  { readonly ok: false }
>['code']

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maximumBytes: number,
): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  while (true) {
    const result = await reader.read()

    if (result.done) {
      break
    }

    totalBytes += result.value.byteLength

    if (totalBytes > maximumBytes) {
      await reader.cancel()
      throw new Error(
        `Decoded save exceeds ${maximumBytes} bytes`,
      )
    }

    chunks.push(result.value)
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0

  chunks.forEach((chunk) => {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  })

  return bytes
}

async function transformBytes(
  bytes: Uint8Array,
  transform:
    CompressionStream | DecompressionStream,
  maximumBytes: number,
): Promise<Uint8Array> {
  const source = new Blob([
    bytes.slice().buffer,
  ]).stream()
  const transformed = source.pipeThrough(transform)

  return readStreamWithLimit(transformed, maximumBytes)
}

async function createChecksum(
  bytes: Uint8Array,
): Promise<Uint8Array> {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    bytes.slice().buffer,
  )

  return new Uint8Array(digest)
}

function checksumsMatch(
  actual: Uint8Array,
  expected: Uint8Array,
): boolean {
  if (actual.byteLength !== expected.byteLength) {
    return false
  }

  let difference = 0

  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual[index] ^ expected[index]
  }

  return difference === 0
}

function isExportContainer(
  value: unknown,
): value is SaveExportContainerV1 {
  if (
    typeof value !== 'object'
    || value === null
    || Array.isArray(value)
  ) {
    return false
  }

  const record = value as Record<string, unknown>

  return record.version === EXPORT_CONTAINER_VERSION
    && record.compression === 'gzip'
    && typeof record.checksum === 'string'
    && typeof record.payload === 'string'
}

function createDecodeFailure(
  code: SaveExportFailureCode,
  message: string,
): DecodeSaveExportResult {
  return {
    ok: false,
    code,
    message,
  }
}

export async function encodeSaveExport(
  value: unknown,
): Promise<string> {
  const json = JSON.stringify(value)

  if (json === undefined) {
    throw new Error('Save value is not JSON-serializable')
  }

  const jsonBytes = TEXT_ENCODER.encode(json)

  if (jsonBytes.byteLength > SAVE_CONFIG.maximumDecodedBytes) {
    throw new Error(
      `Save document exceeds ${SAVE_CONFIG.maximumDecodedBytes} bytes`,
    )
  }
  const compressedBytes = await transformBytes(
    jsonBytes,
    new CompressionStream('gzip'),
    SAVE_CONFIG.maximumDecodedBytes,
  )
  const checksum = await createChecksum(compressedBytes)
  const container: SaveExportContainerV1 = {
    version: EXPORT_CONTAINER_VERSION,
    compression: 'gzip',
    checksum: encodeBase64Url(checksum),
    payload: encodeBase64Url(compressedBytes),
  }
  const encodedContainer = encodeBase64Url(
    TEXT_ENCODER.encode(JSON.stringify(container)),
  )

  return `${EXPORT_PREFIX}${encodedContainer}`
}

export async function decodeSaveExport(
  exportCode: string,
  limits: {
    readonly maximumEncodedCharacters: number
    readonly maximumDecodedBytes: number
  } = SAVE_CONFIG,
): Promise<DecodeSaveExportResult> {
  if (exportCode.length > limits.maximumEncodedCharacters) {
    return createDecodeFailure(
      'SAVE_EXPORT_TOO_LARGE',
      `Save export exceeds ${limits.maximumEncodedCharacters} encoded characters`,
    )
  }

  if (!exportCode.startsWith(EXPORT_PREFIX)) {
    return createDecodeFailure(
      'SAVE_EXPORT_CONTAINER_INVALID',
      'Save export has an unknown format prefix',
    )
  }

  let container: unknown

  try {
    const containerBytes = decodeBase64Url(
      exportCode.slice(EXPORT_PREFIX.length),
    )
    container = JSON.parse(TEXT_DECODER.decode(containerBytes))
  } catch {
    return createDecodeFailure(
      'SAVE_EXPORT_CONTAINER_INVALID',
      'Save export container cannot be decoded',
    )
  }

  if (!isExportContainer(container)) {
    return createDecodeFailure(
      'SAVE_EXPORT_CONTAINER_INVALID',
      'Save export container fields are invalid',
    )
  }

  let payload: Uint8Array
  let expectedChecksum: Uint8Array

  try {
    payload = decodeBase64Url(container.payload)
    expectedChecksum = decodeBase64Url(container.checksum)
  } catch {
    return createDecodeFailure(
      'SAVE_EXPORT_CONTAINER_INVALID',
      'Save export payload encoding is invalid',
    )
  }

  if (payload.byteLength > limits.maximumDecodedBytes) {
    return createDecodeFailure(
      'SAVE_EXPORT_TOO_LARGE',
      `Save export exceeds ${limits.maximumDecodedBytes} compressed bytes`,
    )
  }

  const actualChecksum = await createChecksum(payload)
  const warnings: SaveExportWarning[] = checksumsMatch(
    actualChecksum,
    expectedChecksum,
  )
    ? []
    : [{
        code: 'SAVE_EXPORT_CHECKSUM_MISMATCH',
        message:
          'Save export checksum does not match its payload',
      }]

  let decompressedBytes: Uint8Array

  try {
    decompressedBytes = await transformBytes(
      payload,
      new DecompressionStream('gzip'),
      limits.maximumDecodedBytes,
    )
  } catch {
    return createDecodeFailure(
      'SAVE_EXPORT_DECOMPRESSION_FAILED',
      'Save export payload cannot be decompressed',
    )
  }

  try {
    return {
      ok: true,
      value: JSON.parse(TEXT_DECODER.decode(decompressedBytes)),
      warnings,
    }
  } catch {
    return createDecodeFailure(
      'SAVE_EXPORT_JSON_INVALID',
      'Save export payload is not valid JSON',
    )
  }
}
