# StudyDistill · Source-Grounded AI Research Workspace

`Next.js` · `TypeScript` · `React` · `Python` · `Document Extraction` · `LLM orchestration`

StudyDistill is a Next.js research workspace that can ground an autonomous research
run in uploaded documents or public links.

## Architecture

```mermaid
flowchart LR
    U[Research question + source] --> W[Next.js workspace]
    W --> E[Source extraction]
    E --> P[OmniResearch Python pipeline]
    P --> R[Research output]
```

| Layer | Source |
| --- | --- |
| App and routes | [`src/app/`](src/app) |
| Source-handling utilities | [`src/lib/`](src/lib) |
| Research runner | [`omni-research/main.py`](omni-research/main.py) |
| Pipeline orchestration | [`omni-research/orchestration/`](omni-research/orchestration) |
| Research tools | [`omni-research/tools/`](omni-research/tools) |
| Demo and tests | [`demo/`](demo), [`omni-research/test_all.py`](omni-research/test_all.py) |

## Source extraction

The Deep Research page accepts:

- PDF documents
- Plain-text documents (`.txt`, `.md`, `.csv`, `.json`, `.html`, `.htm`, `.xml`, `.rtf`)
- Public HTML or plain-text URLs
- Public PDF URLs
- Pasted YouTube transcript text (direct transcript retrieval is disabled)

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

Install dependencies with `npm ci` and inspect [the Python pipeline guide](omni-research/README.md). Then run the development server:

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
on Windows or `python3` on other systems. Set `STUDYDISTILL_ENABLE_RESEARCH=1` only for an intentionally enabled private, trusted local run. Browser research displays a preview; local CLI retains its explicit JSON/PDF/DOCX export. See [research reliability and stack audit](docs/AGENTIC_RESEARCH_RELIABILITY.md).

## Learn More

A production release is not verified. Provider-backed web research is disabled unless the operator explicitly sets `STUDYDISTILL_ENABLE_RESEARCH=1` on a private trusted host. Public authentication, rate/spend limits, hard PDF sandboxing and real deployment evaluation remain release gates.

## Validation and contributions

Use the included demo PDF and a public sample URL to compare extracted content and research output. The package defines `npm run lint` and `npm run build` for frontend checks; the Python pipeline includes its own tests. A grounded answer can still be incomplete or inaccurate—check cited evidence before relying on a report. Keep uploaded material and provider credentials private.
