import { fetchPublicUrl, validateUrl } from '@/lib/safeUrlFetch.mjs';
import { extractTextFromPdf } from '@/lib/pdfTextExtract';

export interface UrlExtractResult {
  text: string
  title: string
  url: string
  wordCount: number
}


// Very lightweight HTML → text stripper (no heavy deps)
function stripHtml(html: string): string {
  // ... existing code ...
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')

  text = text.replace(/<\/?(p|div|h[1-6]|li|br|tr|blockquote)[^>]*>/gi, '\n')
  text = text.replace(/<[^>]+>/g, ' ')
  text = text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')

  text = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join('\n')

  text = text.replace(/ {2,}/g, ' ')
  return text.trim()
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!match) return ''
  return match[1].replace(/<[^>]+>/g, '').trim()
}

export async function extractTextFromUrl(rawUrl: string): Promise<UrlExtractResult> {
  const initialUrl = validateUrl(rawUrl.trim())
  // The third-party transcript client bypasses the bounded/pinned transport.
  // Do not silently send requests through it; allow transcript text paste instead.
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(initialUrl.hostname)) {
    throw new Error('URL video transcripts are temporarily unsupported; paste the transcript as text instead.')
  }
  const { body, contentType, url } = await fetchPublicUrl(initialUrl.href)
  if (contentType.includes('application/pdf')) {
    const { text } = await extractTextFromPdf(
      body
    )
    if (!text.trim()) {
      throw new Error('Could not extract text from the linked PDF. It may be image-only or encrypted.')
    }
    const title = url.pathname.split('/').filter(Boolean).pop() || url.hostname
    return {
      text,
      title,
      url: url.toString(),
      wordCount: text.split(/\s+/).filter(Boolean).length,
    }
  }

  if (!contentType.includes('text/html') && !contentType.includes('text/plain') && !contentType.includes('application/xhtml+xml')) {
    throw new Error(
      `URL content type "${contentType}" is not supported. Only HTML, plain text, and PDF pages can be extracted.`
    )
  }

  const html = body.toString('utf8')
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
