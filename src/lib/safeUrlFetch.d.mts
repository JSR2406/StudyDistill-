export function validateUrl(value: string): URL
export function isPublicIPv4(address: string): boolean
export function fetchPublicUrl(rawUrl: string): Promise<{
  body: Buffer
  contentType: string
  url: URL
}>
