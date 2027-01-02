export function reserveResearchSlot(): (() => void) | null
export function readBoundedRequest(req: Request, maxBytes: number): Promise<Request>
export function boundedResearchStream(options: {
  command: string; args: string[]; cwd: string; env: Record<string, string | undefined>;
  signal?: AbortSignal; cleanup: () => void | Promise<void>; deadlineMs?: number; byteLimit?: number
}): ReadableStream<Uint8Array>
