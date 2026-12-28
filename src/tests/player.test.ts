import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { execFileSync } from 'node:child_process'
import { prepare } from '../skills/bilibili-research/scripts/media.ts'

const bv = 'BV1234567890'
const body = [{from:1.25,to:3,content:'example'}]
const target = {bv,part:2,track:'ai-zh'}

test('Neo snippet selects the requested part and restores the temporary observer', async () => {
  const code = execFileSync(process.execPath, ['src/skills/bilibili-research/scripts/player.js',
    bv+'?p=2&tracking=discard'], {encoding:'utf8'})
  assert.ok(!code.includes('discard'))
  for (const invalid of [false,true]) {
    let active = false, closed = false
    class Request extends EventTarget {
      status = 200
      responseURL = 'https://aisubtitle.hdslb.com/bfs/ai_subtitle/example?private=discard'
      responseType = 'json'
      response = {body:invalid ? [{}] : [{...body[0],extra:'discard'}]}
      send() { this.dispatchEvent(new Event('load')) }
    }
    const send = Request.prototype.send
    const item = {offsetWidth:10,isConnected:true,classList:{contains:()=>active},
      click(){ active=true; new Request().send() }}
    const player = {offsetWidth:10,dispatchEvent(){},querySelector(selector:string) {
      if (selector.includes('close-switch')) return {click(){active=false}}
      return selector.includes('data-lan') ? item : null
    }}
    const page = {
      addInitScript(){}, goto(url:string){assert.equal(url,'https://www.bilibili.com/video/'+bv+'/?p=2')},
      locator(){return {waitFor(){}}}, close(){closed=true},
      evaluate:(fn:CallableFunction,arg:unknown)=>fn(arg)
    }
    const result = runInNewContext('(async()=>{'+code+'})()', {
      neo:{createTask:()=>({newPage:()=>page})}, location:new URL('https://www.bilibili.com/video/'+bv+'/?p=2'),
      URL,URLSearchParams,document:{querySelector:()=>player},MouseEvent:Event,XMLHttpRequest:Request,
      setTimeout:(fn:()=>void,ms:number)=>setTimeout(fn,ms===500 ? 0 : ms),clearTimeout
    })
    if (invalid) await assert.rejects(result,/no_player_captions/)
    else assert.deepEqual(JSON.parse(JSON.stringify(await result)),{...target,body})
    assert.equal(Request.prototype.send,send)
    assert.ok(closed && !active)
  }
})

test('player imports require exact offline target and preserve existing captions', async t => {
  const root = mkdtempSync(join(tmpdir(),'bili-player-'))
  t.after(()=>rmSync(root,{recursive:true}))
  const file = join(root,'capture.json')
  const args = [bv+'?p=2','--data-root',root,'--offline']
  const capture = [...args,'--player-json',file]
  for (const fields of [{part:1},{bv:'BV1234567891'},{track:'en'},{body:[{}]}]) {
    writeFileSync(file,JSON.stringify({...target,body,...fields}))
    await assert.rejects(prepare(capture),/invalid_player_capture/)
  }
  writeFileSync(file,JSON.stringify({...target,body}))
  await assert.rejects(prepare(capture.filter(a=>a!=='--offline')),/invalid_player_request/)
  await prepare(capture)
  await assert.rejects(prepare(capture),/player_cache_exists/)
  const result = await prepare(args)
  assert.ok('subtitle_cache' in result && result.subtitle_cache?.origin==='player' && result.subtitle_cache.hit)
})
