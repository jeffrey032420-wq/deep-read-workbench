import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const partsDir = join(root, 'src', 'parts')
const parts = readdirSync(partsDir).filter((name) => name.endsWith('.js')).sort()
const body = parts.map((name) => `/* ---- ${name} ---- */\n` + readFileSync(join(partsDir, name), 'utf8')).join('\n')
writeFileSync(join(root, 'client.js'), body, 'utf8')
console.log(`built client.js from ${parts.length} parts (${body.length} bytes)`)

// The copied reader chunks were published for dsh-side-reader. Rebind their
// module ids to this package so `require.async` resolves them under this entry.
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
for (const name of readdirSync(root)) {
  if (!/^client\..+\.js$/.test(name) || name === 'client.js') continue
  const path = join(root, name)
  const text = readFileSync(path, 'utf8')
  const next = text.replace(/id:\s*"[^"]+",\n(\s*)chunk:/, `id: "${pkg.name}",\n$1chunk:`)
  if (next !== text) {
    writeFileSync(path, next, 'utf8')
    console.log(`rebound ${name} to ${pkg.name}`)
  }
}
