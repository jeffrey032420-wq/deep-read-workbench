import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const modules = new Map()
globalThis.window = {
  __ModuleLoader__: {
    load(spec) {
      modules.set(spec.chunk || spec.id, spec.factory())
    },
  },
  addEventListener() {}, removeEventListener() {}, navigator: { userAgent: 'node' },
  location: { href: 'http://local/' },
  setTimeout, clearTimeout,
}
globalThis.document = {
  createElement() { return { style: {}, setAttribute() {}, appendChild() {} } },
  createTextNode() { return {} },
  documentElement: { style: {} },
  querySelector() { return null },
}
globalThis.self = globalThis.window

function evaluate(file) {
  vm.runInThisContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), { filename: file })
  return modules.get(file)
}

const jszip = evaluate('client.jszip.js')
if (!jszip || typeof jszip.loadAsync !== 'function') throw new Error('FAIL: jszip chunk did not export loadAsync')
console.log('ok - client.jszip.js exports JSZip under the enhanced entry id')
