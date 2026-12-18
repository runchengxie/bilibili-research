import { projectDir } from './paths.ts'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { randomUUID } from 'node:crypto'

// Runs as a self-contained function in Ego's page context.
export function readPage({ uid, mode }: {uid:string, mode:string}) {
  if (location.href !== 'https://www.bilibili.com/' ||
      document.querySelector('.geetest_panel, .bili-captcha, iframe[src*="captcha"]') ||
      /captcha|验证|访问受限|访问异常|412|429/i.test(document.title)) {
    return { status: 'restricted' }
  }
  const avatars = document.querySelectorAll<HTMLAnchorElement>('a.header-entry-avatar')
  if (avatars.length !== 1) return { status: 'session_unverified' }
  const profile = new URL(avatars[0].href)
  if (profile.origin !== 'https://space.bilibili.com' ||
      profile.pathname.replace(/\/$/, '') !== '/' + uid) {
    return { status: 'account_mismatch' }
  }
  if (mode === 'status') return { status: 'matched' }
  if (mode !== 'home') return { status: 'unsupported' }
  const items = new Map()
  for (const link of document.querySelectorAll<HTMLAnchorElement>('h3.bili-video-card__info--tit a')) {
    const match = /^https:\/\/www\.bilibili\.com\/video\/(BV[A-Za-z0-9]{10})\/?(?:[?#]|$)/.exec(link.href)
    const title = (link.textContent ?? '').replace(/[\x00-\x1f]+/g,' ').trim().slice(0,200)
    if (!match || !title || !link.getClientRects().length) continue
    const bv = match[1]
    items.set(bv,{ bv,title,source:'metadata' })
    if (items.size === 10) break
  }
  return items.size ? { status:'matched',items:[...items.values()] } : { status:'no_cards' }
}

type Task = {page(id:string): {
  goto(url:string):Promise<unknown>
  waitForFunction(fn:()=>boolean,arg:undefined,options:{timeout:number}):Promise<unknown>
  evaluate(fn:typeof readPage,input:{uid:string,mode:string}):Promise<unknown>
}}
export async function inspect(task:Task, uid:string, mode:string) {
  const page = task.page('p1')
  await page.goto('https://www.bilibili.com/')
  await page.waitForFunction(() => document.querySelector('a.header-entry-avatar') !== null ||
    location.href !== 'https://www.bilibili.com/', undefined, { timeout:5000 }).catch(() => {})
  return page.evaluate(readPage,{uid,mode})
}

export function request(args:string[], invoke:(code:string)=>string) {
  const [mode, root] = args
  if (args.length !== 2 || !['status','home'].includes(mode) || !isAbsolute(root))
    throw Error('invalid_request')
  const { uid } = JSON.parse(readFileSync(join(projectDir(join(root,'projects')),'ego.json'),'utf8'))
  if (typeof uid !== 'string' || !/^[1-9]\d{0,19}$/.test(uid)) throw Error('invalid_binding')
  const name = 'Fish ' + randomUUID()
  const moduleUrl = import.meta.url.replaceAll("'",'%27')
  const output = invoke("const m=await import('" + moduleUrl + "');const t=await createTaskSpace('" +
    name + "');const r=await m.inspect(t,'" + uid + "','" + mode +
    "');console.log('FISH_RESULT='+JSON.stringify(r))")
  const line = output.split(/\r?\n/).find(s=>s.startsWith('FISH_RESULT='))
  if (!line || output.split(/\r?\n/).some(s=>s.startsWith('[') && s.includes('user_control'))) throw Error('session_unverified')
  const result = JSON.parse(line.slice('FISH_RESULT='.length))
  invoke("const t=await useTaskSpace('" + name + "');await t.finish({keep:[]})")
  return result
}

if (import.meta.main) {
  const exe = join(homedir(),'.local','share','ego','active_version_dir','ego-browser.exe')
  try {
    const result = request(process.argv.slice(2), code => {
      const child = spawnSync(exe,['nodejs','-e',code],{encoding:'utf8',timeout:45000,
        windowsHide:true,stdio:['ignore','pipe','pipe']})
      if (child.status !== 0) throw Error('ego_failed')
      return [child.stdout,child.stderr].join('\n')
    })
    console.log(JSON.stringify(result))
    if (result.status !== 'matched') process.exitCode = 1
  } catch (e) {
    const safe = ['invalid_request','invalid_binding','session_unverified']
    console.error(JSON.stringify({status:e instanceof Error && safe.includes(e.message)?e.message:'ego_or_config_unavailable'}))
    process.exitCode = 1
  }
}
