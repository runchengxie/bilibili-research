import { compareLines, evaluate, example } from '../../src/ledger.ts'
import { captions, stamp } from '../../src/skills/bilibili-research/scripts/captions.ts'
import { labCopy } from './lab-copy.ts'

const t = labCopy[document.documentElement.lang.startsWith('zh') ? 'zh' : 'en']
const el = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel)!
function make<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
function download(name: string, contents: unknown) {
  const link = make('a', '')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(contents, null, 2)], { type: 'application/json' }),
  )
  link.download = name + '.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

type Line = { start_ms: number; text: string }
const query = el<HTMLInputElement>('#query')
const selection = el('#selection')
const inputs = [...document.querySelectorAll<HTMLInputElement>('#imports input')]
const clips = [...document.querySelectorAll<HTMLElement>('[data-clip]')].map((root, i) => ({
  root,
  label: ['A', 'B'][i],
  video: el<HTMLVideoElement>('video', root),
  error: el('p', root),
  lines: [] as Line[],
  limit: 100,
  version: 0,
}))
const topic = el<HTMLInputElement>('#topic')
const citation = el<HTMLInputElement>('#citation')
let pins: (Line | undefined)[] = []
let local = false
let claim = 0
let selected: { clip: string; line: Line } | undefined

function message(i: number, text = '') {
  const { error } = clips[i]
  error.textContent = text
  error.hidden = !text
}
function select(i: number, line: Line) {
  const c = clips[i]
  selected = { clip: c.label, line }
  if (local) {
    pins[i] = line
    mapNotes()
  }
  selection.textContent = c.label + ' · ' + stamp(line.start_ms) + '　' + line.text
  const key = i + '-' + c.lines.indexOf(line)
  for (const btn of document.querySelectorAll<HTMLElement>('.cues button'))
    if (!local || btn.dataset.idx?.startsWith(i + '-'))
      btn.setAttribute('aria-pressed', String(btn.dataset.idx === key))
  const v = c.video
  if (v.hidden) return
  const seek = () => {
    if (line.start_ms / 1000 > v.duration) return message(i, t.invalidTime)
    message(i)
    v.currentTime = line.start_ms / 1000
  }
  if (v.readyState) seek()
  else v.onloadedmetadata = seek
}
function draw(i: number) {
  const c = clips[i]
  const box = el('.cues', c.root)
  const more = el('.more', c.root)
  const term = query.value.trim().toLowerCase()
  box.replaceChildren()
  let found = 0
  for (const [index, line] of c.lines.entries()) {
    if (!line.text.toLowerCase().includes(term)) continue
    if (++found > c.limit) break
    const btn = make('button', '')
    btn.dataset.idx = i + '-' + index
    btn.toggleAttribute('data-highlight', !local && index === claim + 1)
    btn.setAttribute('aria-pressed', String((local ? pins[i] : selected?.line) === line))
    btn.append(make('time', stamp(line.start_ms)), make('span', line.text))
    btn.onclick = () => select(i, line)
    box.append(btn)
  }
  if (!found) box.append(make('p', c.lines.length ? t.empty : t.pick))
  more.hidden = found <= c.limit
  more.onclick = () => {
    c.limit += 100
    draw(i)
  }
}
function refresh() {
  selected = undefined
  selection.textContent = t.hint
  query.value = ''
  el('#example-notes').hidden = local
  el('#annotation').hidden = !local
  if (local) mapNotes()
  else el('#trace').hidden = false
  clips.forEach((c, i) => {
    c.limit = 100
    el('h3', c.root).textContent = local ? c.label : t.sources[i]
    c.video.setAttribute('aria-label', local ? c.label : t.sources[i])
    el('[data-author="' + i + '"]').textContent = local ? c.label : t.authors[i]
    draw(i)
  })
  const [a, b] = clips.map((c) => c.lines.map((l) => l.text))
  const counts = compareLines(a, b)
  el('#shared').textContent = a.length && b.length ? String(counts.shared) : '—'
  el('#added').textContent = a.length && b.length ? String(counts.added) : '—'
}
function choose(n: number) {
  claim = n
  refresh()
  el('#judgment').textContent = t.status[n]
  el('#claim-name').textContent = t.labels[n]
  el('#basis').textContent = n ? t.none : t.test
  el('#reason').textContent = t.paths[n]
  clips.forEach((c, i) => {
    const button = el('[data-claim="' + i + '"]')
    button.setAttribute('aria-pressed', String(n === i))
    button.onclick = () => choose(i)
    linkCue(i, c.lines[n + 1])
  })
}
function linkCue(i: number, line: Line) {
  const jump = el('[data-jump="' + i + '"]')
  jump.textContent = stamp(line.start_ms).replace(/^00:/, '')
  jump.onclick = () => {
    query.value = ''
    clips.forEach((c, j) => {
      if (i === j) c.limit = Math.max(c.limit, c.lines.indexOf(line) + 1)
      draw(j)
    })
    select(i, line)
    el('[aria-pressed="true"]', clips[i].root).focus()
  }
}
function mapNotes() {
  el('#trace').hidden = !pins[0] || !pins[1]
  el('#claim-name').textContent = topic.value || '…'
  el('#basis').textContent = citation.value || '…'
  el('#reason').textContent = pins.map((l) => l?.text).join(' / ')
  pins.forEach((line, i) => {
    if (line) linkCue(i, line)
  })
}
topic.oninput = citation.oninput = mapNotes
function clearNotes() {
  pins = []
  topic.value = citation.value = ''
}
function release(v: HTMLVideoElement) {
  v.onloadedmetadata = v.onerror = null
  if (v.hasAttribute('src')) {
    URL.revokeObjectURL(v.src)
    v.removeAttribute('src')
    v.load()
  }
  v.hidden = true
}
function reset() {
  inputs.forEach((input) => (input.value = ''))
  clearNotes()
  local = false
  clips.forEach((c, i) => {
    c.version++
    release(c.video)
    message(i)
    c.lines = (i ? [1000, 7000, 14000] : [1250, 8000, 15000]).map((start_ms, k) => ({
      start_ms,
      text: t.lines[i * 3 + k],
    }))
  })
  choose(0)
}
function startLocal() {
  if (local) return
  local = true
  clips.forEach((c) => (c.lines = []))
  refresh()
}
clips.forEach((c, i) => {
  const sub = el<HTMLInputElement>('[data-sub="' + i + '"]')
  const media = el<HTMLInputElement>('[data-media="' + i + '"]')
  sub.onchange = async () => {
    const version = ++c.version
    const file = sub.files?.[0]
    if (!file) return
    try {
      if (file.size > 2000000) throw Error()
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (version !== c.version) return
      const lines = captions(text, /\.(bcc|json)$/i.test(file.name))
      startLocal()
      c.video.onloadedmetadata = null
      if (c.lines.length) clearNotes()
      c.lines = lines
      message(i)
      refresh()
    } catch {
      if (version !== c.version) return
      sub.value = ''
      if (local) {
        clearNotes()
        c.lines = []
        refresh()
      }
      message(i, t.bad)
    }
  }
  media.onchange = () => {
    const file = media.files?.[0]
    if (!file) return
    startLocal()
    const v = c.video
    release(v)
    message(i)
    v.hidden = false
    v.onerror = () => message(i, t.unsupported)
    v.src = URL.createObjectURL(file)
  }
})
query.oninput = () =>
  clips.forEach((c, i) => {
    c.limit = 100
    draw(i)
  })
el('#show-all').onclick = () => {
  query.value = ''
  clips.forEach((_, i) => draw(i))
}
el('#reset').onclick = reset
el('#save').onclick = () =>
  download('notes', {
    example: !local,
    selected,
    claim: local ? topic.value : t.labels[claim],
    source: local ? citation.value : el('#basis').textContent,
    pins: local ? pins : undefined,
    clips: clips.map((c) => ({ clip: c.label, cues: c.lines })),
  })
reset()

const range = el<HTMLInputElement>('#asof')
const dates = [...example.forecasts, ...example.outcomes].map((f) => f.date)
const diff = (x: number | null) => (x === null ? '—' : (x > 0 ? '+' : '') + x.toFixed(1) + t.point)
function render() {
  const day = dates[range.valueAsNumber]
  el('#day').textContent = day
  range.setAttribute('aria-valuetext', day)
  const report = evaluate(example, day)
  const bars = el('#bars')
  bars.replaceChildren()
  for (const f of [
    ...report.forecasts,
    report.outcome && { ...report.outcome, revision: null, error: null },
  ]) {
    if (!f) {
      bars.append(make('p', t.actual + ' · ' + t.pending))
      continue
    }
    const row = make('div', '')
    const actual = !('speaker' in f)
    row.className = actual ? 'bar-row actual' : 'bar-row'
    const track = make('div', '')
    const ink = make('i', '')
    ink.style.width = (f.value / 3) * 100 + '%'
    track.append(ink)
    const link = make('a', (actual ? t.table : t.source) + ' ↗')
    link.href = f.source
    const refs = make('small', '')
    refs.append(link)
    row.append(make('time', f.date), track, make('b', f.value.toFixed(1) + '%'))
    if (!actual) {
      const transcript = make('a', t.read + ' ↗')
      transcript.href =
        'https://www.federalreserve.gov/mediacenter/files/FOMCpresconf' +
        f.date.replaceAll('-', '') +
        '.pdf'
      refs.append(' · ', transcript)
      const stats = make('span', '')
      stats.append(
        make('span', t.rev + ' ' + diff(f.revision)),
        make('span', t.err + ' ' + diff(f.error)),
      )
      row.append(stats)
    } else row.append(make('span', t.actual))
    row.append(refs)
    bars.append(row)
  }
  el('#export').onclick = () => download('forecast-' + day, report)
}
range.oninput = render
render()
