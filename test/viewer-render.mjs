import { readFileSync } from 'node:fs'
import vm from 'node:vm'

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

let code = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
code = code.replace(
  "inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],",
  "__test: { PdfViewer, EpubViewer, TextViewer, SheetViewer, PdfPage, HighlightDrawer, NoteEditor, WorkbenchOverlay, ViewerFrame },\n      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],",
)
vm.runInThisContext(code, { filename: 'client-test.js' })
const factory = globalThis.__pluginFactory

const ctx = {
  locale: { register() { return () => {} }, bind() { return (key) => key } },
  slots: { register() { return () => {} }, inject(_name, callback) { callback(); return () => {} } },
  sidebarRightTabs: { register() { return () => {} } },
  sidebarRight: { openResource() {}, openTab() {}, close() {} },
  get() { return undefined },
  effect(fn) { return fn() },
  on() { return () => {} },
}
const plugin = factory(fakeRequire)
plugin.apply(ctx)
const test = plugin.__test
if (!test) throw new Error('test exports missing')

const highlight = {
  id: 'h1', color: 'amber', note: 'A resonance', text: 'The spice must flow.',
  kind: 'pdf', chapterIndex: 2, chapterTitle: 'Chapter Three', page: 3,
  pages: [{ page: 3, rects: [{ x: 0.1, y: 0.2, w: 0.3, h: 0.02 }] }],
  cfi: 'epubcfi(/6/4!/4/2)', createdAt: Date.now(), updatedAt: Date.now(),
}
const book = {
  id: 'b1', name: 'Dune.epub', title: 'Dune', size: 1048576, addedAt: Date.now(),
  kind: 'epub', totalChapters: 10, currentChapterIndex: 2, chapterTitle: 'Chapter Three',
  percent: 30, mode: 'scroll', page: 3, scrollRatio: 0, cfi: highlight.cfi, fontPct: 100,
  zoom: 'fit', highlights: [highlight], essence: [], lastOpenedAt: Date.now(),
}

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
      return render(new type(node.props).render())
    }
    return render(type(node.props))
  }
  if (node.type === React.Fragment) return render(node.props.children)
  return { tag: node.type, children: render(node.props.children) }
}

function check(label, element) {
  const before = nodes
  render(element)
  if (nodes <= before) throw new Error('FAIL: ' + label + ' rendered nothing')
  console.log('ok - ' + label + ' (' + (nodes - before) + ' nodes)')
}

check('PDF viewer shell', React.createElement(test.PdfViewer, { book: { ...book, name: 'Dune.pdf', kind: 'pdf' } }))
check('PDF page with highlights', React.createElement(test.PdfPage, {
  pdf: {}, pageNumber: 3, size: { width: 600, height: 800 }, scale: 1,
  lib: { renderTextLayer: () => ({ promise: Promise.resolve() }) }, observer: null,
  highlights: [highlight], onHighlightClick() {}, flashId: null,
}))
check('EPUB viewer shell', React.createElement(test.EpubViewer, { book }))
check('Markdown viewer shell', React.createElement(test.TextViewer, { book: { ...book, name: 'notes.md', kind: 'text' } }))
check('sheet viewer shell', React.createElement(test.SheetViewer, { book: { ...book, name: 'table.xlsx', kind: 'sheet' } }))
check('highlight drawer', React.createElement(test.HighlightDrawer, { book, onClose() {}, onJump() {} }))
check('note editor', React.createElement(test.NoteEditor, {
  editor: { mode: 'edit', bookId: 'b1', highlightId: 'h1', color: 'amber', note: 'A resonance', text: highlight.text, chapterIndex: 2, chapterTitle: 'Chapter Three', kind: 'pdf' },
  onClose() {}, onSaved() {}, onDeleted() {},
}))
check('selection overlay', React.createElement(test.WorkbenchOverlay, { t: (key) => key }))
check('viewer frame', React.createElement(test.ViewerFrame, {
  book, state: { phase: 'ready', message: '' }, ready: true, status: '30%', onReload() {},
  actions: [], children: React.createElement('div', null, 'page'),
}))

console.log('client viewer render smoke: all good')
