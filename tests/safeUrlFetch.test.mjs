import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { fetchPublicUrl, validateUrl, isPublicIPv4 } from '../src/lib/safeUrlFetch.mjs'

const resolver = async () => [{address:'8.8.8.8', family:4}]
function reply(statusCode, headers, chunks = []) {
  return Object.assign(Readable.from(chunks), { statusCode, headers })
}
test('reject private, reserved and mapped addresses, credentials, protocols, unusual ports', () => {
  for (const ip of ['127.0.0.1','10.0.0.1','172.16.0.1','192.168.1.1','169.254.169.254','100.64.0.1','192.0.2.1','198.18.0.1','203.0.113.1','224.1.1.1','::ffff:127.0.0.1','::1']) assert.equal(isPublicIPv4(ip),false,ip)
  for (const url of ['http://127.1','http://2130706433','http://0x7f000001','http://[::1]','http://user:secret@example.com','http://localhost','http://example.local','file:///etc/passwd','https://example.com:8443']) assert.throws(()=>validateUrl(url))
})
test('reject mixed DNS response before attempting connection', async () => {
  let called = false
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver:async()=>[{address:'8.8.8.8',family:4},{address:'10.0.0.1',family:4}],transport:async()=>{called=true}}),/public IPv4/)
  assert.equal(called,false)
})
test('validates redirect before a second connection', async () => {
  let calls=0
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,transport:async()=>{calls++;return reply(302,{location:'https://127.0.0.1'})}}),/public HTTP/)
  assert.equal(calls,1)
})
test('re-resolves redirect and transmits pinned address, preserves public HTML/PDF', async () => {
  const hosts=[], pins=[]
  const look=async (host)=>{hosts.push(host);return [{address:host==='example.com'?'8.8.8.8':'9.9.9.9',family:4}]}
  const result=await fetchPublicUrl('https://example.com',{resolver:look,transport:async(url,ip)=>{pins.push(ip);return url.hostname==='example.com'?reply(302,{location:'https://other.example/pdf'}):reply(200,{'content-type':'application/pdf'},['%PDF-'])}})
  assert.deepEqual(hosts,['example.com','other.example'])
  assert.deepEqual(pins,['8.8.8.8','9.9.9.9'])
  assert.equal(result.body.toString(),'%PDF-')
  const html=await fetchPublicUrl('https://example.com',{resolver,transport:async()=>reply(200,{'content-type':'text/html'},['hello'])})
  assert.equal(html.body.toString(),'hello')
})
test('reject oversized declared and actual chunked body', async () => {
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,maxBytes:4,transport:async()=>reply(200,{'content-type':'text/plain','content-length':'5'})}),/byte limit/)
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,maxBytes:4,transport:async()=>reply(200,{'content-type':'text/plain'},['123','456'])}),/byte limit/)
})
test('reject compressed, excessive redirects, and HTTPS downgrade', async () => {
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,transport:async()=>reply(200,{'content-type':'text/plain','content-encoding':'gzip'})}),/compression/)
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,transport:async()=>reply(302,{location:'/again'})}),/redirect limit/)
  await assert.rejects(fetchPublicUrl('https://example.com',{resolver,transport:async()=>reply(302,{location:'http://other.example'})}),/downgrade/)
})
test('DNS timeout and stalled body both share a wall-clock budget', async () => {
  const keepAlive=setInterval(()=>{},100)
  try {
    await assert.rejects(fetchPublicUrl('https://example.com',{timeoutMs:10,resolver:()=>new Promise(()=>{})}),/timeout/)
    await assert.rejects(fetchPublicUrl('https://example.com',{timeoutMs:10,resolver,transport:async()=>Object.assign(new Readable({read(){}}),{statusCode:200,headers:{'content-type':'text/plain'}})}),/timeout/)
  } finally { clearInterval(keepAlive) }
})
