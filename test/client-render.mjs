import { readFileSync } from 'node:fs'
import vm from 'node:vm'

/** A deliberately tiny React stand-in: enough to execute render bodies and catch missing names. */
const React = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) {
    return { type, props: { ...(props || {}), children: children.flat(Infinity) } }
  },
  useState(initial) { return [typeof initial === 'function' ? initial() : initial, () => {}] },
  useEffect() {},
  useLayoutEffect() {},
  useRef(value) { return { current: value } },
  useCallback(fn) { return fn },
  useMemo(fn) { return fn() },
  Component: class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState() {}
  },
}

globalThis.window = {
  __ModuleLoader__: { load(spec) { globalThis.__pluginFactory = spec.factory } },
  addEventListener() {}, removeEventListener() {}, open() {},
  innerWidth: 1200, innerHeight: 900, devicePixelRatio: 1,
  getSelection() { return null },
}
globalThis.document = {
  addEventListener() {}, removeEventListener() {}, visibilityState: 'visible',
  createElement() { return { style: {}, setAttribute() {}, appendChild() {}, remove() {} } },
  body: { appendChild() {}, removeChild() {} },
  querySelector() { return null }, querySelectorAll() { return [] },
}
globalThis.localStorage = {
  store: new Map(),
  getItem(key) { return this.store.has(key) ? this.store.get(key) : null },
  setItem(key, value) { this.store.set(key, String(value)) },
  removeItem(key) { this.store.delete(key) },
}
globalThis.indexedDB = undefined
Object.defineProperty(globalThis, 'crypto', {
  configurable: true,
  value: { randomUUID: () => 'test-id-' + Math.random().toString(16).slice(2) },
})

function fakeRequire(name) {
  if (name === 'react') return React
  throw new Error('unexpected require: ' + name)
}
fakeRequire.async = async () => ({})

const code = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
vm.runInThisContext(code, { filename: 'client.js' })
const factory = globalThis.__pluginFactory
if (!factory) throw new Error('client bundle did not register a factory')

const entryId = 'dsh-deep-read-workbench'
for (const name of ['client.epub.js', 'client.jszip.js', 'client.markdown.js', 'client.xlsx.js', 'client.pdfjs.js', 'client.pdfjs-worker.js']) {
  const text = readFileSync(new URL('../' + name, import.meta.url), 'utf8')
  if (!text.includes(`id: "${entryId}"`)) throw new Error('FAIL: ' + name + ' is not bound to ' + entryId)
}
console.log('ok - every reader chunk is bound to the enhanced entry id')

const slots = new Map()
const tabTypes = new Map()
const ctx = {
  locale: {
    register() { return () => {} },
    bind() { return (key) => key },
  },
  slots: {
    register(options, component) { slots.set(options.key || options.id || options.name, component); return () => {} },
    inject(_name, callback) { callback(); return () => {} },
  },
  sidebarRightTabs: {
    register(definition) { tabTypes.set(definition.kind, definition); return () => {} },
  },
  sidebarRight: {
    openResource() {}, openTab() {}, close() {},
  },
  get() { return undefined },
  effect(fn) { const dispose = fn(); return dispose },
  on() { return () => {} },
}

const plugin = factory(fakeRequire)
plugin.apply(ctx)

function assert(condition, message) {
  if (!condition) throw new Error('FAIL: ' + message)
  console.log('ok - ' + message)
}

assert(tabTypes.has('deepread-workbench'), 'picker tab type registered')
assert(tabTypes.has('deepread-workbench-viewer'), 'viewer tab type registered')
assert(slots.has('dsh-deep-read-workbench'), 'picker body slot registered')
assert(slots.has('dsh-deep-read-workbench/viewer'), 'viewer body slot registered')
assert(slots.has('deepread-workbench-selection'), 'selection overlay registered')

let nodes = 0
function render(node) {
  if (node === null || node === undefined || node === false || node === true) return null
  if (Array.isArray(node)) return node.map(render)
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (!node || !node.props) return null
  nodes += 1
  if (typeof node.type === 'function') {
    const type = node.type
    if (type.prototype && type.prototype instanceof React.Component) {
      const instance = new type(node.props)
      return render(instance.render())
    }
    return render(type(node.props))
  }
  if (node.type === React.Fragment) return render(node.props.children)
  return { tag: node.type, children: render(node.props.children) }
}

function renderPicker(forceTab) {
  const Picker = slots.get('dsh-deep-read-workbench')
  const useTabInfo = () => ({
    tab: { contentId: 'x', navigation: { address: 'x', revision: 0, params: { tab: forceTab || 'read' } } },
    sidebar: { expanded: true, fullscreen: false }, panel: { id: 'p1', isFloating: false },
  })
  if (forceTab === 'library') {
    // The component's first state is its tab; prime it through the fake hook's initial value.
    const original = React.useState
    React.useState = (initial) => original(initial === 'read' ? 'library' : initial)
    try { return render(React.createElement(Picker, { useTabInfo, t: (key) => key })) } finally { React.useState = original }
  }
  return render(React.createElement(Picker, { useTabInfo, t: (key) => key }))
}

renderPicker('read')
assert(nodes > 30, 'read tab renders a real tree (' + nodes + ' nodes)')
const beforeLibrary = nodes
renderPicker('library')
assert(nodes > beforeLibrary + 20, 'library tab renders a real tree (' + (nodes - beforeLibrary) + ' nodes)')

console.log('client render smoke: all good')
