import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve, relative, sep } from 'node:path'

export function projectDir(root: string) {
  if (!isAbsolute(root)) throw Error('absolute_root_required')
  const current = join(root, 'bilibili-research')
  const legacy = join(root, 'bigfattyfish')
  return !existsSync(current) && existsSync(legacy) ? legacy : current
}

export function storage(root: string) {
  const dir = projectDir(root)
  let parent = dir
  while (!existsSync(parent)) {
    if (dirname(parent) === parent) throw Error('invalid_root')
    parent = dirname(parent)
  }
  const actual = resolve(realpathSync(parent), relative(parent, dir))
  const path = relative(resolve(import.meta.dirname, '..'), actual)
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw Error('unsafe_data_root')
  for (let p = actual; ; p = dirname(p)) {
    if (existsSync(join(p, '.git'))) throw Error('unsafe_data_root')
    if (p === dirname(p)) break
  }
  mkdirSync(actual, { recursive: true, mode: 0o700 })
  return actual
}
