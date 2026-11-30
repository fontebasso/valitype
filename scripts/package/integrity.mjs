import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const [file] = process.argv.slice(2)
if (!file)
  throw new Error('Usage: node scripts/package/integrity.mjs <tarball>')

const digest = createHash('sha512').update(readFileSync(file)).digest('base64')
console.log(`sha512-${digest}`)
