import { storage } from './paths.ts'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'


type Candidate = {url?:string, bv?:string, title:string, tags?:string[], source?:string}
type Input = Candidate & {topics?:string[],items:Candidate[],tag:string,weight:number,status:string,note?:string,revisit?:boolean}
type Ranked = { matches:string[], preference:number }
function check(ok:unknown, error = 'invalid_input'): asserts ok {
  if (!ok) throw new Error(error)
}
function clean(value:unknown, max = 200) {
  check(typeof value === 'string' && value.trim() && value.length <= max && !/[\x00-\x1f]/.test(value))
  return value.trim()
}
function id(value:unknown) {
  const match = /^(?:https:\/\/(?:www\.)?bilibili\.com\/video\/)?(BV[a-zA-Z0-9]{10})\/?(?:[?#].*)?$/.exec(clean(value, 2048))
  check(match, 'invalid_video')
  return match[1]
}
function tags(values:string[] = []) {
  check(Array.isArray(values) && values.length <= 30)
  return [...new Set(values.map(x => clean(x, 64).toLowerCase()))]
}
function video(v:Candidate) {
  const bv = id(v.url || v.bv)
  return { bv, url: 'https://www.bilibili.com/video/' + bv + '/',
    title: clean(v.title), tags: tags(v.tags), source: clean(v.source || 'metadata', 20) }
}
function run(db:DatabaseSync, op:string, data:Input) {
  const pref = db.prepare('SELECT tag,weight FROM preferences ORDER BY tag').all()
  const weights = new Map(pref.map(p => [String(p.tag), Number(p.weight)]))
  const lookup = db.prepare('SELECT * FROM history WHERE bv=?')
  if (op === 'profile') return pref
  if (op === 'history') {
    if (data.bv) return lookup.get(id(data.bv)) ?? null
    return db.prepare('SELECT * FROM history ORDER BY updated DESC, rowid DESC LIMIT 30').all()
  }
  if (op === 'prefer') {
    check([-1,0,1].includes(data.weight))
    const tag = clean(data.tag,64).toLowerCase()
    if (!data.weight) db.prepare('DELETE FROM preferences WHERE tag=?').run(tag)
    else db.prepare('INSERT OR REPLACE INTO preferences VALUES (?,?)').run(tag,data.weight)
    return {tag,weight:data.weight}
  }
  if (op === 'rank') {
    const wanted = new Set(tags(data.topics))
    check(Array.isArray(data.items) && data.items.length <= 100)
    const candidates = new Map()
    for (const raw of data.items) {
      const v = video(raw)
      const status = lookup.get(v.bv)?.status
      if (status && !(data.revisit === true && status !== 'dismissed')) continue
      const matches = v.tags.filter(t => wanted.has(t))
      const preference = v.tags.reduce((sum,t) => sum + (weights.get(t) || 0),0)
      const result = {...v, matches, preference, status:status ?? 'new'}
      const prior = candidates.get(v.bv)
      if (!prior || compare(result,prior) < 0) candidates.set(v.bv,result)
    }
    return [...candidates.values()].sort(compare)
  }
  if (op === 'record') {
    const v = video(data)
    check(['metadata','transcript','frames','video'].includes(v.source))
    check(['recommended','watched','dismissed'].includes(data.status))
    const note = data.note ? clean(data.note,1500) : ''
    db.prepare('INSERT OR IGNORE INTO history VALUES (?,?,?,?,?,?)')
      .run(v.bv,v.title,data.status,v.source,note,new Date().toISOString())
    return lookup.get(v.bv)
  }
  if (op === 'feedback') {
    const bv = id(data.bv)
    check(['watched','dismissed','recommended'].includes(data.status))
    check(lookup.get(bv),'unknown_video')
    db.prepare('UPDATE history SET status=?,updated=? WHERE bv=?')
      .run(data.status,new Date().toISOString(),bv)
    return lookup.get(bv)
  }
  throw new Error('unknown_command')
}
function compare(a:Ranked,b:Ranked) {
  return b.matches.length-a.matches.length || b.preference-a.preference
}
function main() {
  const [op,root=process.env.DATA_ROOT,...extra] = process.argv.slice(2)
  check(root && isAbsolute(root) && !extra.length,'absolute_data_root_required')
  const dir = storage(root)
  const input = readFileSync(0,'utf8').trim()
  const data = JSON.parse(input || '{}')
  const db = new DatabaseSync(join(dir,'library.sqlite'),{allowExtension:false})
  try {
    db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS history(bv TEXT PRIMARY KEY,title TEXT,status TEXT,source TEXT,note TEXT,updated TEXT); CREATE TABLE IF NOT EXISTS preferences(tag TEXT PRIMARY KEY,weight INTEGER)')
    const result = run(db,op,data)
    console.log(JSON.stringify(result))
  } finally { db.close() }
}
try { main() } catch (error) {
  console.error(JSON.stringify({error:error instanceof Error && /^[a-z_]+$/.test(error.message)?error.message:'request_failed'}))
  process.exitCode=1
}
