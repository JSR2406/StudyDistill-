/**
 * chunkText.ts
 * Splits a long string into chunks of at most `maxChars` characters,
 * trying to break at paragraph / sentence boundaries for cleaner context.
 */

export function chunkText(text: string, maxChars = 7000): string[] {
  if (text.length <= maxChars) return [text]

  const chunks: string[] = []
  let remaining = text

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining.trim())
      break
    }

    // Try to cut at a paragraph break within the window
    let cutAt = maxChars
    const paragraphBreak = remaining.lastIndexOf('\n\n', maxChars)
    if (paragraphBreak > maxChars * 0.5) {
      cutAt = paragraphBreak
    } else {
      // Fall back to last sentence end
      const sentenceBreak = remaining.search(/(?<=[.!?])\s+(?=[A-Z])/g)
      // simple approach: find last '. ' within window
      const dotIdx = remaining.lastIndexOf('. ', maxChars)
      if (dotIdx > maxChars * 0.5) {
        cutAt = dotIdx + 1
      }
    }

    chunks.push(remaining.slice(0, cutAt).trim())
    remaining = remaining.slice(cutAt).trim()
  }

  return chunks.filter(Boolean)
}
