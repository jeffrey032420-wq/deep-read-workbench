import { Readable } from 'node:stream'
import { apply } from '../index.js'

const routes = new Map()
const tools = new Map()
const guards = []
const disposers = []

const ctx = {
  webServer: {
    register(route) { routes.set(route.path, route); return () => routes.delete(route.path) },
  },
  tools: {
    register(definition) { tools.set(definition.name, definition); return () => tools.delete(definition.name) },
    guard(guard) { guards.push(guard); return () => guards.splice(guards.indexOf(guard), 1) },
  },
  effect(fn) { const dispose = fn(); if (typeof dispose === 'function') disposers.push(dispose); return dispose },
  on() { return () => {} },
  get() { return undefined },
}

apply(ctx)

function assert(condition, message) {
  if (!condition) throw new Error('FAIL: ' + message)
  console.log('ok - ' + message)
}

const route = routes.get('/dsh-deep-read-workbench/api')
assert(!!route, 'host route registered')
assert(!!tools.get('book_context'), 'book_context tool registered')
assert(!!tools.get('book_annotate'), 'book_annotate tool registered')
assert(guards.length === 1, 'spoiler guard registered')

async function post(body) {
  const request = Readable.from([Buffer.from(JSON.stringify(body))])
  request.method = 'POST'
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 0,
      writeHead(code) { this.statusCode = code },
      end(data) {
        resolve({ status: this.statusCode, value: data ? JSON.parse(data) : undefined })
      },
    }
    Promise.resolve(route.handler(request, response)).catch(reject)
  })
}

const state = await post({
  op: 'state', sessionId: 's1',
  book: { id: 'b1', name: 'Dune.epub', title: 'Dune', kind: 'epub', totalChapters: 6 },
  chapterIndex: 2, chapterTitle: 'Chapter Three', percent: 45, spoiler: true,
  notes: [
    { chapterIndex: 2, color: 'sky', text: 'Fear is the mind-killer.', note: 'This explains the Litany.' },
    { chapterIndex: 4, color: 'rose', text: 'SECRET note', note: 'must not leak' },
  ],
})
assert(state.status === 200 && state.value.ok, 'state published')

const unlock = await post({
  op: 'unlock', sessionId: 's1', bookId: 'b1',
  chapters: [
    { index: 0, title: 'One', text: 'chapter zero' },
    { index: 1, title: 'Two', text: 'chapter one' },
    { index: 2, title: 'Three', text: 'chapter two' },
    { index: 3, title: 'Four', text: 'SECRET chapter three' },
    { index: 5, title: 'Six', text: 'SECRET ending' },
  ],
})
assert(unlock.status === 200 && unlock.value.accepted === 3, 'unlock accepts only chapters up to progress')

const tool = tools.get('book_context')
const result = await tool.execute({}, { agent: { id: 's1' } })
assert(result.book && result.book.title === 'Dune', 'tool returns the active book')
assert(result.progress.chapterIndex === 2, 'tool reports current chapter index')
assert(result.chapters.length === 3, 'tool returns only unlocked chapters')
assert(result.notes.length === 1, 'tool returns only notes up to progress')
assert(!JSON.stringify(result).includes('SECRET'), 'tool never returns unread text or notes')

const single = await tool.execute({ chapter: 5 }, { agent: { id: 's1' } })
assert(single.chapters.length === 0, 'requesting a future chapter returns nothing')

const denial = guards[0]({ name: 'read', agent: { id: 's1' }, arguments: { path: 'C:/books/Dune.epub' } })
assert(denial && denial.info.code === 'SPOILER_LOCKED', 'guard blocks reading the active book file')
const allowed = guards[0]({ name: 'read', agent: { id: 's1' }, arguments: { path: 'C:/books/Other.pdf' } })
assert(!allowed, 'guard allows unrelated files')

const off = await post({
  op: 'state', sessionId: 's1',
  book: { id: 'b1', name: 'Dune.epub', title: 'Dune', kind: 'epub', totalChapters: 6 },
  chapterIndex: 2, chapterTitle: 'Chapter Three', percent: 45, spoiler: false,
})
assert(off.value.ok, 'lock can be switched off')
const noDenial = guards[0]({ name: 'read', agent: { id: 's1' }, arguments: { path: 'C:/books/Dune.epub' } })
assert(!noDenial, 'guard stands down when the lock is off')

const laneRole = await post({ op: 'role', sessionId: 'lane-reader', role: 'reader' })
assert(laneRole.value.ok, 'reading lane role accepted')
const laneResult = await tool.execute({}, { agent: { id: 'lane-reader' } })
assert(laneResult.book && laneResult.chapters.length === 3, 'reading lane falls back to the latest reading state')

const annotate = tools.get('book_annotate')
const queued = await annotate.execute({ action: 'add', note: 'A new thought', color: 'sky' }, { agent: { id: 'lane-reader' } })
assert(queued.queued === true, 'lane can queue a new thought card')
const invalidUpdate = await annotate.execute({ action: 'update', highlightId: 'missing', note: 'x' }, { agent: { id: 'lane-reader' } })
assert(invalidUpdate.ok === false, 'unknown highlight ids are rejected')

const techRole = await post({ op: 'role', sessionId: 'lane-tech', role: 'tech' })
assert(techRole.value.ok, 'tech lane role accepted')
const techResult = await tool.execute({}, { agent: { id: 'lane-tech' } })
assert(techResult.chapters.length === 0, 'tech lane does not inherit the book context')

console.log('host smoke: all good')
