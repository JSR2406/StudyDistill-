/**
 * lib/urlExtract.ts
 * Fetches a public URL and extracts clean readable text from its HTML.
 * Used as a third input source alongside PDF upload and pasted text.
 */

export interface UrlExtractResult {
  text: string
  title: string
  url: string
  wordCount: number
}

// Very lightweight HTML → text stripper (no heavy deps)
function stripHtml(html: string): string {
  // Remove script/style tags and their content
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')

  // Replace block-level elements with newlines
  text = text.replace(/<\/?(p|div|h[1-6]|li|br|tr|blockquote)[^>]*>/gi, '\n')

  // Strip all remaining tags
  text = text.replace(/<[^>]+>/g, ' ')

  // Decode common HTML entities
  text = text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')

  // Collapse excessive whitespace / blank lines
  text = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join('\n')

  // Collapse multiple spaces
  text = text.replace(/ {2,}/g, ' ')

  return text.trim()
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!match) return ''
  return match[1].replace(/<[^>]+>/g, '').trim()
}

export async function extractTextFromUrl(rawUrl: string): Promise<UrlExtractResult> {
  // Validate URL
  let url: URL
  try {
    url = new URL(rawUrl.trim())
  } catch {
    throw new Error('Invalid URL. Please include http:// or https://')
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only http and https URLs are supported.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)

  let response: Response
  try {
    response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'StudyDistill/1.0 (study assistant bot; +https://studydistill.app)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('abort')) throw new Error('Request timed out after 15 seconds.')
    throw new Error(`Failed to fetch URL: ${msg}`)
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    throw new Error(`URL returned HTTP ${response.status}: ${response.statusText}`)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
    throw new Error(
      `URL content type "${contentType}" is not supported. Only HTML and plain text pages can be extracted.`
    )
  }

  const html = await response.text()
  const title = extractTitle(html)
  const text = stripHtml(html)

  if (text.length < 100) {
    throw new Error('Could not extract meaningful text from this URL. It may require JavaScript to render.')
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length

  return {
    text,
    title,
    url: url.toString(),
    wordCount,
  }
}
