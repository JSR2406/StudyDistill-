import { NextRequest, NextResponse } from 'next/server';
import { boundedResearchStream, readBoundedRequest, reserveResearchSlot } from '@/lib/boundedResearch.mjs';
import path from 'path';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { extractTextFromPdf } from '@/lib/pdfTextExtract';
import { extractTextFromUrl } from '@/lib/urlExtract';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_CONTEXT_CHARS = 200_000;
const MAX_REQUEST_BYTES = 21 * 1024 * 1024;
const ALLOWED_PROVIDERS = new Set(['openrouter', 'gemini', 'openai']);
const TEXT_EXTENSIONS = ['.txt', '.md', '.csv', '.json', '.html', '.htm', '.xml', '.rtf'];

interface ResearchRequest {
  topic: string;
  provider: string;
  url?: string;
  file?: File;
}

function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
}

function truncateContext(text: string): string {
  if (text.length <= MAX_CONTEXT_CHARS) return text;
  return `${text.slice(0, MAX_CONTEXT_CHARS)}\n\n[Source content truncated at ${MAX_CONTEXT_CHARS.toLocaleString()} characters.]`;
}

async function extractFileContext(file: File): Promise<{ context: string; label: string }> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('File is too large. Maximum size is 20 MB.');
  }

  const extension = getFileExtension(file.name);
  const isPdf = file.type === 'application/pdf' || extension === '.pdf';
  const isText = file.type.startsWith('text/') ||
    ['application/json', 'application/xml', 'application/rss+xml'].includes(file.type) ||
    TEXT_EXTENSIONS.includes(extension);

  if (!isPdf && !isText) {
    throw new Error('Unsupported file type. Upload a PDF or a plain-text document (.txt, .md, .csv, .json, .html, .xml, or .rtf).');
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (isPdf) {
    const { text, numPages } = await extractTextFromPdf(buffer);
    if (!text.trim()) {
      throw new Error('Could not extract text from this PDF. It may be image-only or encrypted.');
    }
    return {
      context: truncateContext(text),
      label: `${file.name} (${numPages} page${numPages === 1 ? '' : 's'})`,
    };
  }

  const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  if (!text.trim()) {
    throw new Error('The uploaded text file is empty.');
  }

  return {
    context: truncateContext(text),
    label: file.name,
  };
}

async function parseRequest(req: Request): Promise<ResearchRequest> {
  const contentType = req.headers.get('content-type') ?? '';

  if (contentType.includes('application/json')) {
    const body = await req.json() as Partial<ResearchRequest>;
    return {
      topic: typeof body.topic === 'string' ? body.topic : '',
      provider: typeof body.provider === 'string' ? body.provider : 'openrouter',
      url: typeof body.url === 'string' ? body.url : undefined,
    };
  }

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData();
    const fileValue = formData.get('file');
    const file = fileValue && typeof fileValue !== 'string' ? fileValue as File : undefined;
    return {
      topic: typeof formData.get('topic') === 'string' ? formData.get('topic') as string : '',
      provider: typeof formData.get('provider') === 'string' ? formData.get('provider') as string : 'openrouter',
      url: typeof formData.get('url') === 'string' ? formData.get('url') as string : undefined,
      file,
    };
  }

  throw new Error('Unsupported request type. Send JSON or multipart/form-data.');
}

async function buildContext(request: ResearchRequest): Promise<{ context: string; label: string } | null> {
  if (request.url && request.file) {
    throw new Error('Send either a URL or a file, not both.');
  }

  if (request.url) {
    const result = await extractTextFromUrl(request.url);
    return {
      context: truncateContext(result.text),
      label: new URL(result.url).origin,
    };
  }

  if (request.file) {
    return extractFileContext(request.file);
  }

  return null;
}

async function createContextFile(context: string): Promise<{ contextFile: string; contextDir: string }> {
  const contextDir = await mkdtemp(path.join(tmpdir(), 'studydistill-research-'));
  const contextFile = path.join(contextDir, 'source-context.txt');
  try {
    await writeFile(contextFile, context, {encoding: 'utf8', mode: 0o600});
  } catch (error) {
    await rm(contextDir, { recursive: true, force: true });
    throw error;
  }
  return { contextFile, contextDir };
}

export async function POST(req: NextRequest) {
  // An operator must deliberately enable provider-backed research on a private
  // deployment. This is not a substitute for user authentication or quotas.
  if (process.env.STUDYDISTILL_ENABLE_RESEARCH !== '1') {
    return NextResponse.json({error: 'Provider-backed research is disabled on this host.'}, {status: 503});
  }
  const release = reserveResearchSlot();
  if (!release) return NextResponse.json({error: 'Research capacity reached. Try again later.'}, {status: 429});
  let contextFile: {contextFile: string; contextDir: string} | null = null;
  let handedOff = false;
  const cleanup = async () => {
    try {
      if (contextFile) await rm(contextFile.contextDir, {recursive: true, force: true});
    } finally { release(); }
  };
  try {
    const request = await parseRequest(await readBoundedRequest(req, MAX_REQUEST_BYTES));
    const topic = request.topic.trim();
    const provider = request.provider || 'openrouter';
    if (!topic || topic.length > 500) {
      return NextResponse.json({error: 'Topic must be between 1 and 500 characters.'}, {status: 400});
    }
    if (!ALLOWED_PROVIDERS.has(provider)) {
      return NextResponse.json({error: 'Unsupported research provider.'}, {status: 400});
    }
    const source = await buildContext(request);
    contextFile = source ? await createContextFile(`SOURCE: ${source.label}\n\nSOURCE CONTENT:\n${source.context}`) : null;
    const pythonPath = process.env.PYTHON_EXECUTABLE || process.env.PYTHON_PATH ||
      (process.platform === 'win32' ? 'python' : 'python3');
    const scriptPath = path.join(process.cwd(), 'omni-research', 'main.py');
    const args = [scriptPath, '--provider', provider, '--preview-only'];
    if (contextFile) args.push('--context-file', contextFile.contextFile);
    // Stop Click option parsing before the user-controlled topic.
    args.push('--', topic);
    const stream = boundedResearchStream({
      command: pythonPath, args, cwd: path.join(process.cwd(), 'omni-research'),
      env: {...process.env, PYTHONIOENCODING: 'utf-8', STUDYDISTILL_PREVIEW_ONLY: '1'},
      signal: req.signal, cleanup
    });
    handedOff = true;
    return new NextResponse(stream, {headers: {
      'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    }});
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    console.error('[/api/research] Request failed');
    if (message === 'Request too large.') {
      return NextResponse.json({error: message}, {status: 413});
    }
    const invalid = /required|Unsupported|too large|either a URL|URL|Could not extract|empty|timed out|content type/i.test(message);
    // Do not echo provider/transport paths or arbitrary exception strings.
    return NextResponse.json({error: invalid ? 'Could not read the supplied source. Check its type, size and accessibility.' : 'Research request failed.'}, {status: invalid ? 400 : 500});
  } finally {
    if (!handedOff) await cleanup();
  }
}
