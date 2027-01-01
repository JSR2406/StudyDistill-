import { lookup } from 'node:dns/promises'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'

const MAX_BYTES = 20 * 1024 * 1024
const MAX_REDIRECTS = 4
const TIMEOUT_MS = 15_000

export function validateUrl(value) {
  let url
  try { url = new URL(value) } catch { throw new Error('Invalid URL. Please include http:// or https://') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.port || !url.hostname || url.hostname.endsWith('.') ||
      url.hostname === 'localhost' || url.hostname.endsWith('.localhost') ||
      url.hostname.endsWith('.local') || !url.hostname.includes('.') ||
      (isIP(url.hostname) && !isPublicIPv4(url.hostname))) {
    throw new Error('URL must use a public HTTP(S) host without credentials or custom ports.')
  }
  url.hash = ''
  return url
}

// IPv4-only transport: never fall back to an unvalidated IPv6 address.
export function isPublicIPv4(address) {
  if (isIP(address) !== 4) return false
  const [a, b, c] = address.split('.').map(Number)
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113))
}

function withAbort(promise, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error('URL fetch timeout.'))
    if (signal.aborted) return abort()
    signal.addEventListener('abort', abort, { once: true })
    Promise.resolve(promise).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

async function resolvePublic(url, resolver, signal) {
  const addresses = isIP(url.hostname)
    ? [{ address: url.hostname, family: 4 }]
    : await withAbort(resolver(url.hostname, { all: true, family: 4 }), signal)
  if (!addresses.length || addresses.some(record => !isPublicIPv4(record.address) || record.family !== 4)) {
    throw new Error('URL host does not resolve exclusively to public IPv4 addresses.')
  }
  return addresses[0].address
}

function requestPinned(url, address, signal) {
  const makeRequest = url.protocol === 'https:' ? httpsRequest : httpRequest
  return new Promise((resolve, reject) => {
    const req = makeRequest(url, {
      // Keep the URL hostname for HTTP Host/TLS certificate verification.
      // New socket for every hop; only the validated address is returned.
      agent: false,
      signal,
      family: 4,
      autoSelectFamily: false,
      lookup: (_hostname, options, callback) => {
        if (options.all) callback(null, [{ address, family: 4 }])
        else callback(null, address, 4)
      },
      headers: {
        'User-Agent': 'StudyDistill/1.0',
        Accept: 'text/html,application/xhtml+xml,text/plain,application/pdf',
        'Accept-Encoding': 'identity',
      },
    }, resolve)
    req.on('error', reject)
    req.end()
  })
}

export async function fetchPublicUrl(rawUrl, options = {}) {
  const { resolver = lookup, transport = requestPinned, maxBytes = MAX_BYTES, timeoutMs = TIMEOUT_MS } = options
  const signal = AbortSignal.timeout(timeoutMs)
  let url = validateUrl(rawUrl)
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const address = await resolvePublic(url, resolver, signal)
      const response = await withAbort(transport(url, address, signal), signal)
      try {
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
          if (hop === MAX_REDIRECTS || typeof response.headers.location !== 'string') {
            throw new Error('URL redirect limit exceeded or invalid redirect.')
          }
          const next = validateUrl(new URL(response.headers.location, url).href)
          if (url.protocol === 'https:' && next.protocol !== 'https:') {
            throw new Error('URL redirect cannot downgrade HTTPS.')
          }
          url = next
          continue
        }
        if (response.statusCode < 200 || response.statusCode >= 300) throw new Error('URL returned an unsuccessful HTTP status.')
        const encoding = response.headers['content-encoding']
        if (encoding && encoding !== 'identity') throw new Error('URL response compression is not supported.')
        const contentType = String(response.headers['content-type'] || '').split(';')[0].toLowerCase().trim()
        if (!['text/html', 'application/xhtml+xml', 'text/plain', 'application/pdf'].includes(contentType)) {
          throw new Error('URL content type is not supported.')
        }
        const limit = contentType === 'application/pdf' ? maxBytes : Math.min(maxBytes, 2 * 1024 * 1024)
        const length = response.headers['content-length']
        if (length !== undefined && (!/^\d+$/.test(String(length)) || Number(length) > limit)) {
          throw new Error('URL response exceeds the byte limit.')
        }
        const chunks = []
        let bytes = 0
        const read = async () => {
          for await (const chunk of response) {
            const buffer = Buffer.from(chunk)
            bytes += buffer.length
            if (bytes > limit) throw new Error('URL response exceeds the byte limit.')
            chunks.push(buffer)
          }
        }
        await withAbort(read(), signal)
        return { body: Buffer.concat(chunks, bytes), contentType, url }
      } finally {
        response.destroy()
      }
    }
  } catch (error) {
    if (signal.aborted) throw new Error('URL fetch timeout.')
    // Avoid forwarding arbitrary socket, DNS, header, or URL error strings.
    if (error instanceof Error && /^(URL |Invalid URL)/.test(error.message)) throw error
    throw new Error('URL fetch failed.')
  }
  throw new Error('URL redirect limit exceeded.')
}
