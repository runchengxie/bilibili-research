import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { storage } from './paths.ts'
import { canonical, inspect } from './link.ts'
import { subtitleCache } from './cache.ts'
import { client } from './openai.ts'

const subs = ['.srt','.vtt','.ass','.ssa','.json','.bcc']
const media = ['.mp4','.mkv','.mov','.webm','.wav','.mp3','.m4a','.flac','.ogg']
const ext = (path:string) => extname(path).toLowerCase()

function local(path:string, allowed:string[]) {
  if (/^(?:[\\/]{2}|[a-z]+:\/\/)/i.test(path) || !allowed.includes(ext(path)) ||
      !statSync(path).isFile()) throw Error('unsupported_file')
  return realpathSync(path)
}

function ffmpeg(input:string, args:string[], formats='mov,matroska,wav,mp3,flac,ogg') {
  const r = spawnSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error',
    '-protocol_whitelist','file','-format_whitelist',formats,'-i',input,...args],
    {windowsHide:true,timeout:600000,maxBuffer:16_000_000})
  if (r.error) throw Error('ffmpeg_missing_or_timeout')
  if (r.status !== 0) throw Error('decode_failed')
  return r.stdout
}

function cue(start_ms:number,end_ms:number,text:string) {
  if (!Number.isSafeInteger(start_ms) || !Number.isSafeInteger(end_ms) ||
      start_ms < 0 || end_ms < start_ms || typeof text !== 'string') throw Error('invalid_cue')
  return {start_ms,end_ms,text:text.replace(/\s+/g,' ').trim()}
}

function stamp(ms:number) {
  const seconds = Math.floor(ms/1000)
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(v=>String(v).padStart(2,'0')).join(':') + '.' + String(ms%1000).padStart(3,'0')
}

function time(value:string) {
  const [s,m,h=0] = value.replace(',','.').split(':').reverse().map(Number)
  return Math.round(1000*(h*3600+m*60+s))
}

export function captions(text:string, json=false) {
  const rows:ReturnType<typeof cue>[] = []
  if (json) {
    for (const row of JSON.parse(text.replace(/^\uFEFF/,'')).body)
      rows.push(cue(Math.round(row.from*1000),Math.round(row.to*1000),row.content))
  } else {
    for (const block of text.replace(/\r/g,'').split(/\n[ \t]*\n/)) {
      const lines = block.split('\n')
      const i = lines.findIndex(l=>l.includes('-->'))
      if (i < 0) continue
      const match = /^([\d:.,]+)\s+-->\s+([\d:.,]+)/.exec(lines[i].trim())
      if (!match) throw Error('invalid_cue')
      rows.push(cue(time(match[1]),time(match[2]),lines.slice(i+1).join(' ').replace(/<[^>]*>/g,'')))
    }
  }
  const valid = rows.filter(r=>r.text).sort((a,b)=>a.start_ms-b.start_ms)
  if (!valid.length) throw Error('empty_subtitles')
  return valid
}

function subtitle(path:string) {
  if (['.ass','.ssa'].includes(ext(path)))
    return captions(ffmpeg(path,['-f','srt','pipe:1'],'ass').toString())
  return captions(readFileSync(path,'utf8'),['.json','.bcc'].includes(ext(path)))
}

function flags(args:string[]) {
  const {positionals,values:v} = parseArgs({args,allowPositionals:true,options:{
    'data-root':{type:'string',default:process.env.DATA_ROOT},
    'config-root':{type:'string',default:process.env.CONFIG_ROOT},
    subtitle:{type:'string'}, media:{type:'string'}, language:{type:'string'}, glossary:{type:'string'},
    interval:{type:'string',default:'20'},limit:{type:'string',default:'60'},
    'frames-only':{type:'boolean'},'no-frames':{type:'boolean'},'no-ocr':{type:'boolean'},
    cloud:{type:'boolean'}, offline:{type:'boolean'}, 'metadata-only':{type:'boolean'},
    refresh:{type:'boolean'}, 'captions-only':{type:'boolean'}
  }})
  const interval = Number(v.interval), limit = Number(v.limit)
  if (positionals.length !== 1 || (v['frames-only'] && v['no-frames'])) throw Error('invalid_request')
  if (!Number.isInteger(interval) || interval < 1 || interval > 86400 ||
      !Number.isInteger(limit) || limit < 1 || limit > 120) throw Error('invalid_sampling')
  if (v.offline && v.cloud) throw Error('conflicting_cloud_flags')
  return {...v,cloud:!v.offline,interval,limit,input:positionals[0]}
}

type Options = ReturnType<typeof flags>
type Frame = {at_ms:number,file:string,ocr:{text:string}[]}

async function speech(file:string, tmp:string, opts:Options) {
  if (!opts.cloud) throw Error('offline_requires_subtitles_or_frames')
  const api = client(opts['config-root'])
  ffmpeg(file,['-map','0:a:0','-ac','1','-ar','16000','-c:a','pcm_s16le',
    '-f','segment','-segment_time','30','-segment_format','s16le',join(tmp,'%06d.pcm')])
  let bytes = 0
  const rows:ReturnType<typeof cue>[] = []
  for (const name of readdirSync(tmp).filter(n=>n.endsWith('.pcm')).sort()) {
    const chunk = readFileSync(join(tmp,name))
    if (!chunk.length) continue
    const header = Buffer.alloc(44)
    header.write('RIFF')
    header.writeUInt32LE(chunk.length+36,4)
    header.write('WAVEfmt ',8)
    for (const [offset,value] of [[16,16],[24,16000],[28,32000],[40,chunk.length]])
      header.writeUInt32LE(value,offset)
    for (const [offset,value] of [[20,1],[22,1],[32,2],[34,16]]) header.writeUInt16LE(value,offset)
    header.write('data',36)
    const text = await api.transcribe(Buffer.concat([header,chunk]),opts.language,opts.glossary)
    const start = bytes
    bytes += chunk.length
    if (text.trim()) rows.push(cue(Math.round(start/32),Math.round(bytes/32),text))
  }
  if (!rows.length) throw Error('empty_transcription')
  return rows
}

async function sample(file:string,folder:string,opts:Options) {
  const frames:Frame[] = []
  const api = opts.cloud && !opts['no-ocr'] ? client(opts['config-root']) : null
  const filter = 'setpts=PTS-STARTPTS,select=gte(t\\,selected_n*' + opts.interval +
    '),scale=min(1600\\,iw):min(1200\\,ih):force_original_aspect_ratio=decrease'
  ffmpeg(file,['-map','0:v:0','-vf',filter,'-frames:v',String(opts.limit+1),
    '-fps_mode','passthrough','-enc_time_base','1:1000','-frame_pts','1','-threads','1',join(folder,'frame-%d.png')])
  const names = readdirSync(folder).filter(n=>/^frame-\d+\.png$/.test(n))
  const at = (name:string)=>Number(name.slice(6,-4))
  names.sort((a,b)=>at(a)-at(b))
  let previous:Buffer|undefined
  for (const [i,name] of names.entries()) {
    const path = join(folder,name)
    if (i === opts.limit) { rmSync(path); break }
    const thumb = ffmpeg(path,['-vf','scale=120:80','-pix_fmt','gray','-f','rawvideo','pipe:1'],'png_pipe')
    const prior = previous
    if (prior && thumb.reduce((sum,x,j)=>sum+Math.abs(x-prior[j]),0) < thumb.length) {
      rmSync(path)
      continue
    }
    previous = thumb
    frames.push({at_ms:at(name),file:name,ocr:api ? await api.ocr(readFileSync(path)) : []})
  }
  return {frames,truncated:names.length>opts.limit}
}

export async function prepare(args:string[]) {
  const opts = flags(args)
  const remote = /^(BV[a-z0-9]{10}\/?(?:[?#].*)?$|https?:)/i.test(opts.input)
  const ref = remote ? canonical(opts.input) : undefined
  const cacheable = ref && !opts['metadata-only'] && !opts.media && !opts['frames-only']
  if ((opts.refresh || opts['captions-only']) && !cacheable) throw Error('invalid_cache_request')
  if (opts.refresh && (opts.offline || opts.subtitle)) throw Error('invalid_refresh')
  if (remote && opts.offline && !cacheable) throw Error('offline_requires_local_file')
  const cache = ref && cacheable ? subtitleCache(storage(opts['data-root'] ?? ''),ref,opts.language) : undefined
  const hit = opts.refresh || opts.subtitle ? undefined : cache?.read()
  if (ref && opts.offline && !hit && !opts.subtitle) throw Error('subtitle_cache_miss')
  const page = ref && !hit && !opts.offline ? await inspect(opts.input,opts.language) : undefined
  const metadata = hit?.metadata ?? page?.metadata ?? ref
  if (opts['metadata-only']) {
    if (!page) throw Error('expected_link')
    return {source:'metadata',...page.metadata}
  }
  if (opts['frames-only'] && page && !opts.media) throw Error('local_video_required')
  if (!page && opts.media) throw Error('expected_link')
  const file = ref ? opts.media && local(opts.media,media) : local(opts.input,[...media,...subs])
  const standalone = file && subs.includes(ext(file))
  if (standalone && opts.subtitle) throw Error('expected_media')
  const sidecar = opts.subtitle ? local(opts.subtitle,subs) : standalone ? file : undefined
  const publicText = !sidecar && !opts['frames-only'] ? await page?.captions() : undefined
  const usePublicAudio = opts.cloud && page?.metadata.public_audio && !page.otherLanguageOnly &&
    !opts['frames-only'] && !opts['captions-only'] && !opts.refresh
  if (!hit && !sidecar && !file && !publicText && !usePublicAudio)
    return {source:'metadata',...page?.metadata,reason:'no_accessible_transcript'}
  const parent = join(storage(opts['data-root'] ?? ''),'evidence')
  mkdirSync(parent,{recursive:true,mode:0o700})
  const folder = mkdtempSync(join(parent,'review-'))
  const tmp = mkdtempSync(join(folder,'scratch-'))
  try {
    let source = 'frames'
    let segments:ReturnType<typeof cue>[] = []
    if (hit || sidecar || publicText) {
      source = 'subtitle'
      segments = hit?.segments ?? (sidecar ? subtitle(sidecar) : captions(publicText!,true))
    } else if (!opts['frames-only']) {
      source = 'asr'
      const audio = file || join(tmp,'audio.m4a')
      if (!file) {
        client(opts['config-root'])
        await page!.audioFile(audio)
      }
      segments = await speech(audio,tmp,opts)
    }
    const {frames,truncated} = file && !opts['no-frames'] && ['.mp4','.mov','.mkv','.webm'].includes(ext(file))
      ? await sample(file,folder,opts) : {frames:[],truncated:false}
    if (!segments.length && !frames.length) throw Error('no_evidence')
    const entry = hit ?? (source === 'subtitle' && metadata ?
      cache?.save(metadata,sidecar ? 'import' : 'public',segments) : undefined)
    const subtitle_cache = entry && {hit:!!hit,origin:entry.origin,language:entry.language,saved_at:entry.saved_at}
    const data = {input:file ? basename(file) : metadata?.bv, metadata,source,subtitle_cache,
      subtitle:sidecar ? basename(sidecar) : undefined,segments,frames,sample_limit_reached:truncated,
      ...(source==='asr' ? {timing:'audio_chunk',asr_model:'gpt-transcribe',language:opts.language,glossary:opts.glossary} : {}),
      ...(frames.length && opts.cloud && !opts['no-ocr'] ? {ocr_model:'gpt-5.4-mini'} : {})}
    const lines = [...segments.map(s=>({at:s.start_ms,text:source+' | '+s.text})),
      ...frames.map(f=>({at:f.at_ms,text:f.file+' | '+f.ocr.map(x=>x.text).join(' ')}))]
    writeFileSync(join(folder,'timeline.txt'),lines.sort((a,b)=>a.at-b.at).map(l=>'['+stamp(l.at)+'] '+l.text+'\n').join(''),{mode:0o600})
    writeFileSync(join(folder,'evidence.json'),JSON.stringify(data,null,2),{mode:0o600})
    return {folder,source,segments:segments.length,frames:frames.length,sample_limit_reached:truncated,metadata,subtitle_cache}
  } finally {
    if (existsSync(tmp)) rmSync(tmp,{recursive:true})
  }
}

if (import.meta.main) {
  try { console.log(JSON.stringify(await prepare(process.argv.slice(2)))) }
  catch (e) {
    const code = e instanceof Error && /^[a-z_0-9]+$/.test(e.message) ? e.message : 'media_failed'
    console.error(JSON.stringify({error:code}))
    process.exitCode = 1
  }
}
