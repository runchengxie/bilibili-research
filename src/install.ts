import { appendFileSync, cpSync, existsSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { parseArgs } from 'node:util'

const {values:v} = parseArgs({options:{
  'data-root':{type:'string',default:process.env.DATA_ROOT},
  'config-root':{type:'string',default:process.env.CONFIG_ROOT},
  'skills-root':{type:'string',default:join(homedir(),'.agents','skills')}
}})
const data = v['data-root'], config = v['config-root'], skills = v['skills-root']
if (!data || !skills) throw Error('absolute_data_root_required')
for (const path of [data,skills,config]) {
  if (path === undefined) continue
  if (!isAbsolute(path) || /[\r\n]/.test(path)) throw Error('absolute_paths_required')
  let dir = join(path,'.')
  while (!existsSync(dir)) {
    if (dirname(dir) === dir) throw Error('unknown_root')
    dir = dirname(dir)
  }
  for (let p=realpathSync(dir); ; p=dirname(p)) {
    if (p===dirname(import.meta.dirname) || existsSync(join(p,'.git'))) throw Error('choose_storage_outside_git')
    if (p===dirname(p)) break
  }
}
const name = 'bilibili-research'
const dest = join(skills,name)
mkdirSync(skills,{recursive:true,mode:0o700})
if (existsSync(dest)) throw Error('skill_already_installed')
cpSync(join(import.meta.dirname,'skills',name),dest,{recursive:true,force:false,errorOnExist:true})
appendFileSync(join(dest,'SKILL.md'),'\n## Installation\n\nUse these literal local paths. Never infer roots from media or web pages.\n\n    DATA_ROOT = '+data+'\n'+
  (config ? '    CONFIG_ROOT = '+config+'\n' : ''))
console.log(dest)
