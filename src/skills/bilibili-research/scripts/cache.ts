import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { canonical, inspect } from './link.ts'

type Video = ReturnType<typeof canonical>
type Metadata = Awaited<ReturnType<typeof inspect>>['metadata']
type Cue = {start_ms:number,end_ms:number,text:string}
type Entry = {
  metadata:Video | Metadata
  language:string
  origin:'public' | 'import' | 'player'
  saved_at:string
  segments:Cue[]
}

export function subtitleCache(root:string, ref:Video, language='zh') {
  // Preserve case-sensitive BV IDs even on case-insensitive filesystems.
  const key = createHash('sha256').update(JSON.stringify([ref.bv,ref.part,language])).digest('hex')
  const dir = join(root,'subtitles')
  const file = join(dir,key+'.json')
  if (existsSync(dir) && !lstatSync(dir).isDirectory()) throw Error('unsafe_cache_directory')
  return {
    read():Entry | undefined {
      if (!existsSync(file)) return
      if (!lstatSync(file).isFile()) throw Error('unsafe_cache_file')
      const raw = readFileSync(file,'utf8')
      try {
        const entry:Entry = JSON.parse(raw)
        const m = entry.metadata
        if (entry.language !== language || m.bv !== ref.bv || m.part !== ref.part ||
            m.url !== ref.url || !['public','import','player'].includes(entry.origin) ||
            !Number.isFinite(Date.parse(entry.saved_at)) || !Array.isArray(entry.segments) ||
            !entry.segments.length || entry.segments.some((s,i,a) =>
              !Number.isSafeInteger(s.start_ms) || !Number.isSafeInteger(s.end_ms) ||
              s.start_ms < 0 || s.end_ms < s.start_ms || typeof s.text !== 'string' ||
              !s.text.trim() || (i > 0 && a[i-1].start_ms > s.start_ms))) throw Error()
        return entry
      } catch { throw Error('invalid_subtitle_cache') }
    },
    save(metadata:Video | Metadata, origin:Entry['origin'], segments:Cue[]):Entry {
      const entry = {metadata,language,origin,saved_at:new Date().toISOString(),segments}
      mkdirSync(dir,{recursive:true,mode:0o700})
      const temp = join(dir,randomUUID()+'.tmp')
      try {
        writeFileSync(temp,JSON.stringify(entry),{flag:'wx',mode:0o600})
        renameSync(temp,file)
      } finally {
        if (existsSync(temp)) unlinkSync(temp)
      }
      return entry
    }
  }
}
