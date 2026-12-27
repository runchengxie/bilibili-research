const theme = document.querySelector('select')!
theme.value = document.documentElement.dataset.theme || 'system'
theme.onchange = () => {
  document.documentElement.dataset.theme = theme.value
  try {
    localStorage.setItem('bili-research-theme', theme.value)
  } catch {}
}
const locale = document.querySelector<HTMLAnchorElement>('#locale')!
const nav = [...document.querySelectorAll<HTMLAnchorElement>('aside a')]
function highlight() {
  const active =
    nav
      .filter(
        (a) =>
          document.querySelector(a.hash)!.getBoundingClientRect().top < 135,
      )
      .at(-1) ?? nav[0]
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
  const current = atEnd ? nav.at(-1) : active
  for (const a of nav) {
    if (a === current) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  }
  locale.hash = location.hash
}
highlight()
window.addEventListener('scroll', highlight, { passive: true })
window.addEventListener('hashchange', highlight)
const modes = document.querySelectorAll<HTMLButtonElement>('[data-mode]')
for (const mode of modes)
  mode.onclick = () => {
    for (const other of modes)
      other.setAttribute('aria-pressed', String(mode === other))
    for (const panel of document.querySelectorAll<HTMLElement>('[data-panel]'))
      panel.hidden = panel.dataset.panel !== mode.dataset.mode
  }
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const label = btn.querySelector('span')!
  const original = label.textContent
  const code = btn.closest('.code')!.querySelector('code')!
  btn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? '')
      document.dispatchEvent(new Event("whale:note"))
      label.textContent = btn.dataset.success!
    } catch {
      window.getSelection()?.selectAllChildren(code)
      label.textContent = btn.dataset.failed!
    }
    setTimeout(() => (label.textContent = original), 1800)
  }
}
export {}
