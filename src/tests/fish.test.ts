import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const a = { bv: 'BV1234567890', title: 'A', tags: ['CV'] }
const b = { bv: 'BV1234567891', title: 'B', tags: ['cv', 'AI'] }
function session(t: import('node:test').TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'fish-test-'))
  t.after(() => rmSync(root, { recursive: true }))
  return (op: string, data = {}, error = false, dir = root) => {
    const r = spawnSync(
      process.execPath,
      ['src/skills/bilibili-research/scripts/fish.ts', op, dir],
      { input: JSON.stringify(data), encoding: 'utf8', timeout: 5000 },
    )
    assert.equal(r.status, error ? 1 : 0, r.stderr)
    return JSON.parse(error ? r.stderr : r.stdout)
  }
}
test('deduplicate by BV and keep ranking read-only', (t) => {
  const call = session(t)
  const rows = call('rank', {
    items: [
      a,
      b,
      {
        ...a,
        url: 'https://www.bilibili.com/video/' + a.bv + '/?tracking=123',
      },
    ],
  })
  assert.equal(rows.length, 2)
  assert.ok(!rows[0].url.includes('?'))
  assert.deepEqual(call('history'), [])
})
test('explicit interests break ties but never override topic coverage', (t) => {
  const call = session(t)
  call('prefer', { tag: 'AI', weight: -1 })
  assert.equal(call('rank', { topics: ['cv'], items: [b, a] })[0].title, 'A')
  assert.equal(
    call('rank', { topics: ['cv', 'ai'], items: [a, b] })[0].title,
    'B',
  )
  call('prefer', { tag: 'ai', weight: 0 })
  assert.deepEqual(call('profile'), [])
})
test('persistent dispositions and idempotent recommendations', (t) => {
  const call = session(t)
  const rec = { ...a, status: 'recommended', note: '简历示例' }
  call('record', rec)
  assert.equal(call('history', { bv: a.bv }).note, rec.note)
  assert.deepEqual(call('rank', { items: [a] }), [])
  call('feedback', { bv: a.bv, status: 'watched' })
  assert.equal(call('record', rec).status, 'watched')
  assert.equal(call('rank', { items: [a], revisit: true }).length, 1)
  call('feedback', { bv: a.bv, status: 'dismissed' })
  assert.deepEqual(call('rank', { items: [a], revisit: true }), [])
})
test('reject unrelated links, actions, invalid input and source tree storage', (t) => {
  const call = session(t)
  for (const url of [
    'https://www.bilibili.com.evil/video/' + a.bv,
    'javascript:alert(1)',
    'https://b23.tv/unknown',
  ]) {
    call('rank', { items: [{ ...a, url }] }, true)
  }
  for (const op of ['schedule', 'play', 'comment', 'like', 'login'])
    call(op, {}, true)
  call('record', { ...a, status: 'watched', source: 'invented' }, true)
  call('profile', {}, true, process.cwd())
  call('profile', {}, true, 'relative')
  assert.deepEqual(call('history'), [])
})
