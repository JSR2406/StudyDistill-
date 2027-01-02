import { spawn } from 'node:child_process'

const encoder = new TextEncoder()
let active = 0
export function reserveResearchSlot() {
  if (active >= 2) return null
  active++
  let released = false
  return () => { if (!released) { released = true; active-- } }
}

export async function readBoundedRequest(req, maxBytes) {
  const declared = req.headers.get('content-length')
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) {
    throw new Error('Request too large.')
  }
  const reader = req.body?.getReader()
  const chunks = []
  let size = 0
  if (reader) {
    try {
      while (true) {
        const {done, value} = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxBytes) {
          // Do not await cancellation of an untrusted request producer.
          void reader.cancel().catch(() => {})
          throw new Error('Request too large.')
        }
        chunks.push(value)
      }
    } finally { reader.releaseLock() }
  }
  const headers = new Headers(req.headers)
  headers.delete('content-length')
  return new Request(req.url, {method: req.method, headers, body: Uint8Array.from(Buffer.concat(chunks))})
}

export function boundedResearchStream({command, args, cwd, env, signal, cleanup,
    deadlineMs = 95_000, byteLimit = 256 * 1024, spawnChild = spawn}) {
  let child, timer, controller, finished = false, closing = false, cancelled = false, interrupted = false
  let bytes = 0
  const emit = (value) => {
    if (!cancelled && !finished) controller.enqueue(typeof value === 'string' ? encoder.encode(value) : value)
  }
  const cleanupOnce = () => Promise.resolve().then(cleanup).catch(() => {})
  const finish = (message) => {
    if (finished) return
    if (message && !cancelled) emit(message)
    finished = true
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
    if (!cancelled) controller.close()
    void cleanupOnce()
  }
  const stop = (message) => {
    if (closing || finished) return
    closing = true
    interrupted = true
    clearTimeout(timer)
    if (message && !cancelled) emit(message)
    // The process slot is retained until the child has exited, not just signaled.
    if (child) {
      try { child.kill('SIGKILL') } catch { /* close/error handlers settle cleanup */ }
    } else finish()
  }
  const abort = () => stop('\n--- RESEARCH CANCELLED ---\n')
  return new ReadableStream({
    start(c) {
      controller = c
      if (signal?.aborted) { abort(); return }
      try {
        child = spawnChild(command, args, {cwd, env, shell: false, stdio: ['ignore', 'pipe', 'pipe']})
      } catch {
        finish('\n--- RESEARCH FAILED TO START ---\n')
        return
      }
      signal?.addEventListener('abort', abort, {once: true})
      // A signal may arrive during process setup.
      if (signal?.aborted) abort()
      timer = setTimeout(() => stop('\n--- RESEARCH DEADLINE EXCEEDED ---\n'), deadlineMs)
      child.stdout.on('data', chunk => {
        if (closing || finished) return
        bytes += chunk.byteLength
        if (bytes > byteLimit) { stop('\n--- RESEARCH OUTPUT LIMIT EXCEEDED ---\n'); return }
        emit(chunk)
      })
      // Drain but never expose provider diagnostics, credentials, or file paths.
      child.stderr.on('data', () => {})
      child.on('error', () => {
        if (!closing && !finished) { closing = true; emit('\n--- RESEARCH PROCESS ERROR ---\n') }
      })
      child.on('close', code => {
        if (closing || interrupted) finish()
        else finish(code === 0 ? '\n--- RESEARCH PREVIEW COMPLETE ---\n' : '\n--- RESEARCH FAILED ---\n')
      })
    },
    cancel() {
      cancelled = true
      stop()
    }
  })
}
