import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'StudyDistill — AI Study Assistant',
  description: 'Upload PDFs or paste lecture notes. Prepare generated study notes, key concepts, formulas, and practice questions from your source materials.',
  keywords: ['study assistant', 'PDF summarizer', 'lecture notes', 'AI study', 'Gemini', 'OpenRouter'],
  openGraph: {
    title: 'StudyDistill — AI Study Assistant',
    description: 'Turn PDFs and lecture notes into structured study guides with configurable AI providers.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" >
      <body className="antialiased">{children}</body>
    </html>
  )
}
