StudyDistill is a Next.js research workspace that can ground an autonomous research
run in uploaded documents or public links.

## Source extraction

The Deep Research page accepts:

- PDF documents
- Plain-text documents (`.txt`, `.md`, `.csv`, `.json`, `.html`, `.htm`, `.xml`, `.rtf`)
- Public HTML or plain-text URLs
- Public PDF URLs
- YouTube URLs with available transcripts

Uploaded and linked source text is extracted in the Next.js API route and passed to
the OmniResearch Python pipeline as source context. The research agent uses that
context as primary evidence.

## Demo inputs

Use the included [demo PDF](./demo/StudyDistill-demo-source.pdf) to verify uploaded
PDF extraction. It contains a short fictional renewable-energy case study with
specific facts that should appear in the research output.

Use these public links to verify URL extraction:

- [Wikipedia article](https://en.wikipedia.org/wiki/Quantum_mechanics)
- [Linked PDF](https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf)

For a local demo, open `/research`, choose **Document / file**, upload the demo
PDF, enter a research question, and start the research pipeline. To test a link,
choose **Web link** and paste one of the URLs above.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) and use `/research` for the
source-grounded research demo.

The OmniResearch Python pipeline requires Python and the provider API key
configured in the environment (`OPENROUTER_API_KEY`, `OPENAI_API_KEY`, or
`GEMINI_API_KEY`). Set `PYTHON_EXECUTABLE` if Python is not available as `python`
on Windows or `python3` on other systems.

## Learn More

The app is deployed through the repository's configured hosting provider. Pushes
to the configured deployment branch update the deployed version.
