const BINARY_CHUNK_SIZE = 32_768

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''

  for (
    let offset = 0;
    offset < bytes.length;
    offset += BINARY_CHUNK_SIZE
  ) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + BINARY_CHUNK_SIZE),
    )
  }

  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '')
}

export function decodeBase64Url(value: string): Uint8Array {
  if (
    !/^[A-Za-z0-9_-]*$/u.test(value)
    || value.length % 4 === 1
  ) {
    throw new Error('Invalid Base64URL input')
  }

  const paddingLength = (4 - value.length % 4) % 4
  const base64 = value
    .replaceAll('-', '+')
    .replaceAll('_', '/')
    .padEnd(value.length + paddingLength, '=')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}
