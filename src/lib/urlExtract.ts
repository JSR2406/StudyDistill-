import { YoutubeTranscript } from 'youtube-transcript';
import { extractTextFromPdf } from '@/lib/pdfTextExtract';

export interface UrlExtractResult {
  text: string
  title: string
  url: string
  wordCount: number
}

function getYoutubeVideoId(url: string): string | null {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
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
  const trimmedUrl = rawUrl.trim();
  const videoId = getYoutubeVideoId(trimmedUrl);

  if (videoId) {
    try {
      console.log('Fetching transcript for Video ID:', videoId);
      const transcriptChunks = await YoutubeTranscript.fetchTranscript(videoId);
      
      if (transcriptChunks && transcriptChunks.length > 0) {
        const fullTranscript = transcriptChunks.map(c => c.text).join(' ');
        return {
          text: `[YouTube High-Precision Transcript]\n\n${fullTranscript}`,
          title: `YouTube Video (${videoId})`,
          url: trimmedUrl,
          wordCount: fullTranscript.split(/\s+/).filter(Boolean).length
        };
      }
    } catch (err) {
      console.error('YouTube transcript fetch failed:', err);
      // We don't throw here, we fall back to meta-scraping
    }
  }

  // Validate URL
  let url: URL
  try {
    url = new URL(trimmedUrl)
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
        Accept: 'text/html,application/xhtml+xml,text/plain,application/pdf',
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
  if (contentType.includes('application/pdf')) {
    const { text } = await extractTextFromPdf(
      Buffer.from(await response.arrayBuffer())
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

  if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
    throw new Error(
      `URL content type "${contentType}" is not supported. Only HTML, plain text, and PDF pages can be extracted.`
    )
  }

  const html = await response.text()
  const title = extractTitle(html)
  const text = stripHtml(html)

  if (text.length < 100 && !videoId) {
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
