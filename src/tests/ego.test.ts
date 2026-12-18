import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readPage, request } from '../skills/bilibili-research/scripts/ego.ts'

function page({
  mode = 'home',
  href = 'https://www.bilibili.com/',
  avatar = 'https://space.bilibili.com/123',
  challenge = false,
  cards = undefined as unknown[] | undefined,
} = {}) {
  const document = {
    title: 'Bilibili',
    querySelector: () => challenge,
    querySelectorAll(selector: string) {
      if (selector === 'a.header-entry-avatar')
        return avatar ? [{ href: avatar }] : []
      assert.ok(cards, 'unexpected access to recommendations')
      return cards
    },
  }
  const result = runInNewContext('(' + readPage.toString() + ')(input)', {
    URL,
    location: { href },
    document,
    input: { mode, uid: '123' },
  })
  return JSON.parse(JSON.stringify(result))
}

test('status never reads cards and guards run before home access', () => {
  assert.deepEqual(page({ mode: 'status' }), { status: 'matched' })
  assert.equal(page({ avatar: '' }).status, 'session_unverified')
  assert.equal(
    page({ avatar: 'https://space.bilibili.com/1234' }).status,
    'account_mismatch',
  )
  assert.equal(
    page({ avatar: 'https://other.invalid/123' }).status,
    'account_mismatch',
  )
  assert.equal(page({ challenge: true }).status, 'restricted')
  assert.equal(
    page({ href: 'https://passport.bilibili.com/' }).status,
    'restricted',
  )
  assert.equal(page({ mode: 'play' }).status, 'unsupported')
})
test('home returns at most ten distinct visible videos, strips tracking and unrelated links', () => {
  const card = (id: number) => ({
    href:
      'https://www.bilibili.com/video/BV' +
      String(id).padStart(10, '0') +
      '/?foo=bar',
    textContent: ' Example ',
    getClientRects: () => [{}],
  })
  const cards = [
    { ...card(0), href: 'https://evil.invalid/video/BV1234567890' },
    { ...card(0), getClientRects: () => [] },
    card(1),
    ...Array.from({ length: 14 }, (_, i) => card(i + 1)),
  ]
  const v = page({ cards })
  assert.equal(v.items.length, 10)
  assert.deepEqual(v.items[0], {
    bv: 'BV0000000001',
    title: 'Example',
    source: 'metadata',
  })
  assert.equal(v.items.at(-1).bv, 'BV0000000010')
  assert.equal(page({ cards: [] }).status, 'no_cards')
})
test('one manually requested space, no arbitrary actions or injection, respect takeover', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'fish-session-'))
  t.after(() => rmSync(root, { recursive: true }))
  const dir = join(root, 'projects', 'bilibili-research')
  mkdirSync(dir, { recursive: true })
  const bind = (uid: string) =>
    writeFileSync(join(dir, 'ego.json'), JSON.stringify({ uid }))
  const calls: string[] = []
  const invoke = (code: string) => {
    calls.push(code)
    return 'FISH_RESULT={"status":"matched"}\r\n[space ready]'
  }
  bind("123');evil()")
  assert.throws(() => request(['home', root], invoke), /invalid_binding/)
  bind('123')
  for (const op of ['play', 'like', 'schedule', 'https://example.com'])
    assert.throws(() => request([op, root], invoke), /invalid_request/)
  assert.equal(calls.length, 0)
  assert.equal(request(['status', root], invoke).status, 'matched')
  assert.equal(calls.length, 2)
  assert.match(calls[1], /finish/)
  assert.throws(
    () => request(['home', root], (s) => invoke(s) + '\n[task user_control]'),
    /session_unverified/,
  )
  assert.equal(calls.length, 3)
})
