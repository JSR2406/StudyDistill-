import test from 'node:test'
import assert from 'node:assert/strict'
import { boundedResearchStream, reserveResearchSlot, readBoundedRequest } from '../src/lib/boundedResearch.mjs'
const delay = ms => new Promise(r => setTimeout(r, ms))
async function streamFor(code, extra={}) {
  let cleaned=0
  const stream = boundedResearchStream({command:process.execPath,args:['-e',code],cwd:process.cwd(),env:{PATH:process.env.PATH},cleanup:()=>{cleaned++}, deadlineMs:2000, ...extra})
  return {stream, cleaned:()=>cleaned}
}
test('success only after child exits; raw stderr is not exposed', async () => {
  const r=await streamFor('console.log("preview");console.error("secret-marker")')
  const result=await new Response(r.stream).text()
  assert.match(result,/preview/)
  assert.match(result,/PREVIEW COMPLETE/)
  assert.doesNotMatch(result,/secret-marker/)
  await delay(5);assert.equal(r.cleaned(),1)
})
test('non-zero exit and missing executable stop without success',async()=>{
  const r=await streamFor('console.error("secret-marker");process.exit(1)')
  const result=await new Response(r.stream).text()
  assert.match(result,/RESEARCH FAILED/)
  assert.doesNotMatch(result,/COMPLETE|secret-marker/)
  const m=await streamFor('',{command:'this-executable-does-not-exist'})
  assert.match(await new Response(m.stream).text(),/PROCESS ERROR/)
})
test('deadline and output caps terminate real synthetic child',async()=>{
  const a=await streamFor('setInterval(()=>{}, 1000)',{deadlineMs:100})
  assert.match(await new Response(a.stream).text(),/DEADLINE EXCEEDED/)
  const b=await streamFor('console.log("x".repeat(3000))',{byteLimit:100})
  const value=await new Response(b.stream).text()
  assert.match(value,/OUTPUT LIMIT EXCEEDED/); assert.doesNotMatch(value,/COMPLETE/)
})
test('cancelling consumer terminates child and cleans once',async()=>{
  const r=await streamFor('setInterval(()=>{}, 1000)')
  await r.stream.cancel()
  for(let i=0;i<50&&!r.cleaned();i++)await delay(20)
  assert.equal(r.cleaned(),1)
})
test('request abort terminates child without success',async()=>{
  const controller=new AbortController()
  const r=await streamFor('setInterval(()=>{}, 1000)',{signal:controller.signal})
  controller.abort()
  assert.match(await new Response(r.stream).text(),/CANCELLED/)
})
test('capacity is bounded and release idempotent',()=>{
  const a=reserveResearchSlot(),b=reserveResearchSlot()
  assert.ok(a&&b);assert.equal(reserveResearchSlot(),null)
  a();a();const c=reserveResearchSlot();assert.ok(c); assert.equal(reserveResearchSlot(),null)
  b();c()
})
test('actual body limit cannot be bypassed with missing length',async()=>{
  const r=new Request('https://example.invalid/api',{method:'POST',body:'abc'})
  assert.equal(await (await readBoundedRequest(r,3)).text(),'abc')
  const big=new Request('https://example.invalid/api',{method:'POST',body:'abcdefgh'})
  await assert.rejects(readBoundedRequest(big,3),/too large/)
  const bad=new Request('https://example.invalid/api',{method:'POST',headers:{'content-length':'9999'},body:'a'})
  await assert.rejects(readBoundedRequest(bad,3),/too large/)
})
