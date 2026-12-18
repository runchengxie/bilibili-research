import { writeFileSync } from 'node:fs'

type Track = {lan:string, subtitle_url?:string}
type Audio = {baseUrl?:string, base_url?:string, bandwidth:number}
type State = {p?:number, videoData?:{
  bvid:string, title:string, desc:string, owner?:{name:string}, duration:number,
  subtitle?:{list:Track[]}, pages?:{page:number,part:string,duration:number}[]
}}

export function canonical(input:string) {
  const match = /^(?:https:\/\/(?:www\.)?bilibili\.com\/video\/)?(BV[a-zA-Z0-9]{10})\/?(?:[?#].*)?$/.exec(input)
  if (!match) throw Error('invalid_video')
  const url = 'https://www.bilibili.com/video/' + match[1] + '/'
  const part = new URL(input, url).searchParams.get('p') ?? '1'
  if (!/^[1-9]\d{0,3}$/.test(part)) throw Error('invalid_part')
  return {bv:match[1], part:Number(part), url:url + (part === '1' ? '' : '?p=' + part)}
}

// Only parse literal JSON. Do not run page scripts or follow user-supplied URLs.
function embedded(html:string, name:string) {
  const source = html.split('window.' + name + '=')[1]?.split('</script>')[0]
  if (!source) return {}
  try { return JSON.parse(source.split(';(function')[0].trim().replace(/;$/, '')) ?? {} }
  catch { return {} }
}

export function resource(raw:string) {
  const u = new URL(raw.startsWith('//') ? 'https:' + raw : raw)
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !/\.(bilivideo\.com|bilivideo\.cn|hdslb\.com)$/.test(u.hostname))
    throw Error('unsupported_resource')
  return u.href
}

async function download(url:string, limit:number, referer?:string) {
  const r = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(referer ? 120000 : 25000),
    headers:referer ? {Referer:referer} : {}})
  if (!r.ok || !r.body) throw Error('public_resource_unavailable')
  let size = 0
  const chunks:Uint8Array[] = []
  for await (const data of r.body) {
    size += data.length
    if (size > limit) throw Error('resource_too_large')
    chunks.push(data)
  }
  return Buffer.concat(chunks)
}

export async function inspect(input:string, language = 'zh') {
  const ref = canonical(input)
  const html = (await download(ref.url, 8_000_000)).toString()
  const state:State = embedded(html, '__INITIAL_STATE__')
  const video = state.videoData
  if (!video || video.bvid !== ref.bv || typeof video.title !== 'string' ||
      Number(state.p ?? 1) !== ref.part) throw Error('public_page_unavailable')
  const page = video.pages?.find(p => p.page === ref.part)
  const tracks = video.subtitle?.list ?? []
  const open = tracks.filter(t => t.subtitle_url)
  const family = (tag:string) => tag.toLowerCase().replace(/^ai-/, '').split('-')[0]
  const chosen = open.find(t => t.lan === language) ??
    open.find(t => family(t.lan) === family(language))
  const play = embedded(html, '__playinfo__').data
  const streams:Audio[] = play?.is_preview ? [] : play?.dash?.audio ?? []
  const stream = streams.sort((a,b) => a.bandwidth - b.bandwidth)[0]
  const audio = stream?.baseUrl ?? stream?.base_url
  const metadata = {...ref, title:video.title, author:video.owner?.name,
    description:video.desc?.slice(0,4000), part_title:page?.part,
    duration:page?.duration ?? video.duration, listed_languages:tracks.map(t=>t.lan),
    public_subtitle:chosen?.lan ?? null, public_audio:Boolean(audio)}
  return {
    metadata,
    otherLanguageOnly:!chosen && open.length > 0,
    async captions() {
      if (!chosen?.subtitle_url) return
      return (await download(resource(chosen.subtitle_url), 8_000_000, ref.url)).toString()
    },
    async audioFile(path:string) {
      if (!audio) throw Error('no_public_audio')
      writeFileSync(path, await download(resource(audio), 100_000_000, ref.url), {mode:0o600, flag:'wx'})
    }
  }
}
