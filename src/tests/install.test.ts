import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('install outside Git, retain legacy storage and refuse overwrites', (t) => {
  const base = mkdtempSync(join(tmpdir(), 'bili-install-'))
  t.after(() => rmSync(base, { recursive: true }))
  const skills = join(base, 'skills')
  const dir = join(skills, 'bilibili-research')
  const legacy = join(base, 'bigfattyfish')
  mkdirSync(legacy)
  const call = (...args: string[]) =>
    spawnSync(process.execPath, args, { encoding: 'utf8', input: '{}' })
  const install = (root: string) =>
    call(
      'src/install.ts',
      '--skills-root',
      skills,
      '--data-root',
      root,
      '--config-root',
      base,
    )
  assert.notEqual(install(process.cwd()).status, 0)
  const first = install(base)
  assert.equal(first.status, 0, first.stderr)
  assert.notEqual(install(base).status, 0)
  assert.ok(readFileSync(join(dir, 'SKILL.md'), 'utf8').includes(base))
  const result = call(join(dir, 'scripts', 'fish.ts'), 'history', base)
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(JSON.parse(result.stdout), [])
  assert.ok(existsSync(join(legacy, 'library.sqlite')))
  assert.equal(existsSync(join(base, 'bilibili-research')), false)
})
