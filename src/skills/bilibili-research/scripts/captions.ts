export function cue(start_ms:number,end_ms:number,text:string) {
  if (!Number.isSafeInteger(start_ms) || !Number.isSafeInteger(end_ms) ||
      start_ms < 0 || end_ms < start_ms || typeof text !== 'string') throw Error('invalid_cue')
  return {start_ms,end_ms,text:text.replace(/\s+/g,' ').trim()}
}

export function stamp(ms:number) {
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
