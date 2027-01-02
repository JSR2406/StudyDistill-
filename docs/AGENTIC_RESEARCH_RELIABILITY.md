# Agentic research reliability and implementation record

This work builds on draft PR #1 (bounded URL/PDF ingestion), not production/main.

## Inspected flow and changed source
- Next.js `src/app/api/research/route.ts` accepts topic and optional PDF/text/link, extracts context, passes an isolated UTF-8 file to the Python CLI. New opt-in `STUDYDISTILL_ENABLE_RESEARCH=1` is needed on a trusted private host; public auth remains required for public usage. Provider allowlist, 500-character topic, actual 21MiB body cap (not just Content-Length), two concurrent process-local runs, 95-second subprocess deadline and 256KiB stdout cap. Click receives user topic after `--`, fixed CLI path, no shell. Child stderr hidden; nonzero exit, cancellation and output/time limits are explicit. Browser preview does not create report files or shared logs. Source context temp file uses owner-only permissions and is cleaned after child closes.
- `src/lib/boundedResearch.mjs`: streaming process controls; independent, lightweight Node contracts. The caps are process-local, not distributed and not an OS-level sandbox. Provider calls already issued cannot be reverse-billed.
- `omni-research/orchestration/agents.py`: Research -> Analysis -> Writer sequential specialist workflow; structured analysis now requires exactly five nonempty theme and insight strings. Invalid output raises rather than passing raw text as an apparently valid report. Prompt explicitly treats sources as evidence, not instructions. `src/lib/pdfTextExtract.ts` retains actual 1-based page labels for nonempty extracted pages; blank/image-only files remain blank. Page labels improve inspectability but do not prove model citation faithfulness.
- `omni-research/main.py`: private browser preview output (not saved file artifacts); explicit CLI still generates JSON, PDF and DOCX with bounded-safe filename stem. Diagnostic errors do not expose provider exception strings; preview does not write the shared log file.

## Agentic stack audit
| Capability | Implemented / verified boundary | Pending |
|---|---|---|
| Orchestration | Custom sequential Research/Analysis/Writer in `omni-research/orchestration/pipeline.py` | LangGraph/Chain integration with real mapped nodes, typed state, bounded retries and explicit graph parity is not established on inspected branch |
| Source ingestion | Local PDF extraction and bounded public-link transport from PR #1; actual page labels | Scanned/OCR PDFs, isolated CPU/memory/deadline, parser fixtures |
| Retrieval | Whole extracted context, bounded/truncated; no vector search claimed | Explicit chunk index, lexical/embedding retrieval and retrieval benchmark; no fake citations |
| LLM | Provider adapters in `tools/llm_client.py`; user chooses supported provider; explicit enable gate | Model availability, budgets, bounded provider retries and actual inference |
| Guardrails | Source trust instruction, structured analysis validation, body/process/output limits | Citation grounding verifier, prompt-injection evaluation, shared rate limits/auth/tenant ownership |
| Human approval/memory/tools | User provides source and requests run; no autonomous external actions | Persistent per-account history, explicit tool approvals, MCP/A2A only where real interoperability exists |
| Observability | Bounded preview progress/error markers, no shared preview logs | Redacted structured telemetry/trace IDs, queue and latency/load evaluation |
| Release | New synthetic tests; no live provider, real data, deployment or main merge | Full frontend build and hosted validation; no production certification |

## Verification
- `node --test tests/boundedResearch.test.mjs`: actual synthetic Node child processes (success/nonzero, missing executable, stderr redaction, deadline/output limit, cancel, abort, capacity/body cap), all seven cases passed in isolated read-only cloud using exact module/test content via data import. PR CI also runs original URL safety tests.
- `python omni-research/tests/test_agent_contract.py`: fake adapter, actual agent implementation; no provider calls. See exact PR CI for final results.
- No live provider keys/data accessed, no external network test or deployment. A 95-second timeout protects child process in the single-host reviewer path; OS/container quotas, descendant job cleanup and public abuse prevention still require production work. For local testing install repo dependencies from lockfiles and Python requirements, use synthetic source only, then intentionally enable the private route.
