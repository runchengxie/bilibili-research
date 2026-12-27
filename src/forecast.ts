import { readFileSync } from 'node:fs'
import { evaluate, example } from './ledger.ts'

const [, , asOf, input] = process.argv
if (!asOf) throw Error('usage: node src/forecast.ts YYYY-MM-DD [ledger.json]')
const data = input ? JSON.parse(readFileSync(input, 'utf8')) : example
console.log(JSON.stringify(evaluate(data, asOf), null, 2))
