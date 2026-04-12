import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'StudyDistill — AI Study Assistant',
  description: 'Upload PDFs or paste lecture notes. Get instant summaries, key concepts, formulas, and exam questions powered by Gemini and OpenRouter.',
  keywords: ['study assistant', 'PDF summarizer', 'lecture notes', 'AI study', 'Gemini', 'OpenRouter'],
  openGraph: {
    title: 'StudyDistill — AI Study Assistant',
    description: 'Turn PDFs and lecture notes into structured study guides using Gemini AI.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  )
}
