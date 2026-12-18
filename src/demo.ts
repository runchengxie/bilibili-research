import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepare } from './skills/bilibili-research/scripts/media.ts'

const temp = mkdtempSync(join(tmpdir(),'bili-demo-'))
try {
  const result = await prepare([join(import.meta.dirname,'../examples/experiment.srt'),'--data-root',temp])
  if (!result.folder) throw Error('missing_demo')
  console.log(readFileSync(join(result.folder,'timeline.txt'),'utf8'))
} finally {
  rmSync(temp,{recursive:true})
}
