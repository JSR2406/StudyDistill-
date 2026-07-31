import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const { topic, provider = 'openrouter' } = await req.json();

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        // Path to the python executable found earlier
        const pythonPath = 'C:\\Users\\Janmejay Singh\\anaconda3\\python.exe';
        const scriptPath = path.join(process.cwd(), 'omni-research', 'main.py');

        const process_args = [scriptPath, topic, '--provider', provider];
        
        const child = spawn(pythonPath, process_args, {
          env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
          cwd: path.join(process.cwd(), 'omni-research')
        });

        child.stdout.on('data', (data) => {
          controller.enqueue(encoder.encode(data.toString()));
        });

        child.stderr.on('data', (data) => {
          controller.enqueue(encoder.encode(`Error: ${data.toString()}`));
        });

        child.on('close', (code) => {
          if (code === 0) {
            controller.enqueue(encoder.encode('\n--- RESEARCH COMPLETE ---'));
          } else {
            controller.enqueue(encoder.encode(`\n--- PROCESS EXITED WITH CODE ${code} ---`));
          }
          controller.close();
        });

        child.on('error', (err) => {
          controller.enqueue(encoder.encode(`Fatal Error: ${err.message}`));
          controller.close();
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

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
