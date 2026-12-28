// Self-contained for Playwright page.evaluate. Use a fresh, paused video tab.
export async function capturePlayer({bv, part, track}) {
  function matches() {
    return location.origin === 'https://www.bilibili.com' &&
      location.pathname.replace(/\/$/, '') === '/video/' + bv &&
      (new URLSearchParams(location.search).get('p') ?? '1') === String(part)
  }
  if (!matches() || !/^BV[\da-zA-Z]{10}$/.test(bv) || track !== 'ai-zh')
    throw Error('wrong_player')
  const player = document.querySelector('.bpx-player-ctrl-subtitle')
  if (!player?.offsetWidth) throw Error('missing_player')
  player.dispatchEvent(new MouseEvent('mouseenter'))
  await new Promise(resolve => setTimeout(resolve, 500))
  const item = player.querySelector('.bpx-player-ctrl-subtitle-language-item[data-lan="' + track + '"]')
  if (!item?.offsetWidth || !matches()) throw Error('track_unavailable')
  const active = () => item.classList.contains('bpx-state-active')
  if (active() || player.querySelector('.bpx-player-ctrl-subtitle-language-item.bpx-state-active'))
    throw Error('start_with_subtitles_off')

  const proto = XMLHttpRequest.prototype
  const original = proto.send
  const pending = new Set()
  let timer, finish
  const result = new Promise(resolve => { finish = resolve })
  function loaded() {
    if (this.status !== 200 || !this.responseURL) return
    const url = new URL(this.responseURL)
    if (url.origin !== 'https://aisubtitle.hdslb.com' || !url.pathname.startsWith('/bfs/ai_subtitle/')) return
    try {
      const data = this.responseType === 'json' ? this.response : JSON.parse(this.responseText)
      if (!Array.isArray(data.body) || !data.body.length) throw Error()
      const body = data.body.map(({from, to, content}) => {
        if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < from ||
            typeof content !== 'string') throw Error()
        return {from, to, content}
      })
      finish({bv, part, track, body})
    } catch { finish(null) }
  }
  function observe(...args) {
    pending.add(this)
    this.addEventListener('load', loaded, {once:true})
    return original.apply(this, args)
  }
  try {
    proto.send = observe
    timer = setTimeout(() => finish(null), 8000)
    item.click()
    const data = await result
    if (!data || !matches() || !item.isConnected || !active()) throw Error('no_player_captions')
    return data
  } finally {
    clearTimeout(timer)
    if (proto.send === observe) proto.send = original
    for (const request of pending) request.removeEventListener('load', loaded)
    if (matches() && active()) player.querySelector('.bpx-player-ctrl-subtitle-close-switch')?.click()
    player.dispatchEvent(new MouseEvent('mouseleave'))
  }
}

// Print a Neo run body. The browser receives only the canonical target.
if (import.meta.main) {
  const {canonical} = await import('./link.ts')
  const {bv,part,url} = canonical(process.argv[2] ?? '')
  const target = JSON.stringify({bv,part,track:'ai-zh'})
  console.log(`const task = await neo.createTask('Player captions')
const p = await task.newPage()
try {
  await p.addInitScript(() => document.addEventListener('play', event => {
    if (event.target instanceof HTMLVideoElement) event.target.pause()
  }, true))
  await p.goto(${JSON.stringify(url)}, {waitUntil:'domcontentloaded'})
  await p.locator('.bpx-player-ctrl-subtitle-language-item[data-lan="ai-zh"]').waitFor({state:'attached',timeout:12000})
  return await p.evaluate(${capturePlayer.toString()}, ${target})
} finally {
  await p.close()
}`)
}
