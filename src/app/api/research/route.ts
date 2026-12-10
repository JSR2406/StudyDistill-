import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { extractTextFromPdf } from '@/lib/pdfTextExtract';
import { extractTextFromUrl } from '@/lib/urlExtract';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_CONTEXT_CHARS = 200_000;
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

async function parseRequest(req: NextRequest): Promise<ResearchRequest> {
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
      label: result.title ? `${result.title} (${result.url})` : result.url,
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
  await writeFile(contextFile, context, 'utf8');
  return { contextFile, contextDir };
}

export async function POST(req: NextRequest) {
  try {
    const request = await parseRequest(req);
    const topic = request.topic.trim();
    const provider = request.provider || 'openrouter';

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    const source = await buildContext(request);
    const contextFile = source
      ? await createContextFile(
        `SOURCE: ${source.label}\n\nSOURCE CONTENT:\n${source.context}`
      )
      : null;

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const pythonPath = process.env.PYTHON_EXECUTABLE ||
          process.env.PYTHON_PATH ||
          (process.platform === 'win32' ? 'python' : 'python3');
        const scriptPath = path.join(process.cwd(), 'omni-research', 'main.py');

        const process_args = [scriptPath, topic, '--provider', provider];
        if (contextFile) {
          process_args.push('--context-file', contextFile.contextFile);
        }
        
        const child = spawn(pythonPath, process_args, {
          env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
          cwd: path.join(process.cwd(), 'omni-research')
        });

        let finished = false;
        const cleanup = async () => {
          if (contextFile) {
            await rm(contextFile.contextDir, { recursive: true, force: true });
          }
        };

        if (source) {
          controller.enqueue(encoder.encode(`Source extracted: ${source.label}\n`));
        }

        child.stdout.on('data', (data) => {
          controller.enqueue(encoder.encode(data.toString()));
        });

        child.stderr.on('data', (data) => {
          controller.enqueue(encoder.encode(`Error: ${data.toString()}`));
        });

        child.on('close', (code) => {
          if (finished) return;
          finished = true;
          if (code === 0) {
            controller.enqueue(encoder.encode('\n--- RESEARCH COMPLETE ---'));
          } else {
            controller.enqueue(encoder.encode(`\n--- PROCESS EXITED WITH CODE ${code} ---`));
          }
          controller.close();
          void cleanup();
        });

        child.on('error', (err) => {
          if (finished) return;
          finished = true;
          controller.enqueue(encoder.encode(`Fatal Error: ${err.message}`));
          controller.close();
          void cleanup();
        });
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[/api/research] Error:', message);
    const isInvalidRequest =
      message.includes('required') ||
      message.includes('Unsupported') ||
      message.includes('too large') ||
      message.includes('either a URL') ||
      message.includes('Invalid URL') ||
      message.includes('Only http') ||
      message.includes('Could not extract') ||
      message.includes('empty') ||
      message.includes('Failed to fetch URL') ||
      message.includes('timed out') ||
      message.includes('URL returned HTTP') ||
      message.includes('content type');
    return NextResponse.json(
      { error: message },
      { status: isInvalidRequest ? 400 : 500 }
    );
  }
}
