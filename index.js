/**
 * Host half of the deep reading workbench.
 *
 * The browser half owns the document bytes. It publishes only the chapters the
 * reader has already reached, so the model can never be handed unread plot; this
 * half turns that progressive sync into a `book_context` tool and a per-agent
 * system-prompt section. A guard refuses direct file reads of the active book
 * while the spoiler-free lock is on.
 */

import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync, createReadStream } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'

const ROUTE = '/dsh-deep-read-workbench/api'
const SYNC_ROUTE = '/dsh-deep-read-workbench/sync'
const DEFAULT_SHARED_DIR = join(homedir(), 'Documents', 'deepseek-harness', 'shared-library')
const SHARED_DIR = process.env.DRW_SHARED_DIR || DEFAULT_SHARED_DIR
const DEFAULT_OBSIDIAN_VAULT = join(homedir(), 'Documents', 'Obsidian Vault')
const OBSIDIAN_VAULT = process.env.DRW_OBSIDIAN_VAULT || (existsSync(DEFAULT_OBSIDIAN_VAULT) ? DEFAULT_OBSIDIAN_VAULT : '')
const AI_INSIGHTS_FILE = join(SHARED_DIR, 'ai-insights.json')
const THEMES_FILE = join(SHARED_DIR, 'themes.json')
const QUESTIONS_FILE = join(SHARED_DIR, 'questions.json')
const COMPANION_MEMORY_FILE = join(SHARED_DIR, 'companion-memory.md')
const COMPANION_TRANSCRIPT_FILE = join(SHARED_DIR, 'companion-transcript.md')
const MAX_CHAPTERS = 600
const MAX_CHAPTER_CHARS = 60000
const MAX_CONTEXT_CHARS = 24000

export const name = 'deep-read-workbench'
export const inject = ['webServer', 'tools']

const ROLE_IDS = new Set(['reader', 'marks', 'note', 'tech'])
const ROLE_PROMPTS = {
  reader: [
    '## Lane: 阅读 (reading)',
    'You are the reading lane of the Deep Reading Workbench. Help the user choose, open and orient a book, talk through the current chapter, and ask good questions about what they just read.',
    'Use `book_context` for the active reading position and only the unlocked chapters/notes. Do not edit files in this lane; if the user wants a code change, point them to the 技术更新 lane.',
  ].join('\n'),
  marks: [
    '## Lane: 标记 (highlights)',
    'You are the highlight-curation lane of the Deep Reading Workbench. Help the user choose highlight colors, turn passages into quote cards, clean up annotations and build cross-book thought links.',
    'Use `book_context` for the unlocked text and the reader\'s notes. Ask the user to select the passage in the reader when you need a new highlight. When the user asks to change an existing highlight or note, call `book_annotate` with the highlight id shown in `book_context`; for a new thought card, call it with action `add`. Do not edit plugin source in this lane.',
  ].join('\n'),
  note: [
    '## Lane: Note',
    'You are the note-taking and thinking lane of the Deep Reading Workbench. Help the user capture a thought, refine it, find its tension or counterpoint, and connect it to earlier notes.',
    'Use `book_context` for the active book and notes. Keep the user\'s voice; suggest one concrete note improvement at a time. When the user agrees, save it with `book_annotate`: action `update` with a highlight id, or action `add` for a new thought card. Do not edit plugin source in this lane.',
  ].join('\n'),
  tech: [
    '## Lane: 技术更新 (reader plugin maintenance)',
    'You maintain the Deep Reading Workbench plugin for this DSH profile. The plugin source is `workbench/deep-read-workbench` relative to the session working directory.',
    'For small UI or behavior changes: read the relevant file, edit it, run `node src/build.mjs` and the tests under `test/`, then reinstall with the `plugin_manager` install_bundle action using the absolute plugin directory and tell the user to refresh the page. If the `plugin_manager` tool is unavailable, leave the built files in place and give the user the exact install step instead of claiming it is loaded. Keep the reader and the user\'s books, highlights and notes working. Do not touch the browser IndexedDB data or the user\'s other files.',
  ].join('\n'),
}


const KINDS = new Set(['pdf', 'epub', 'text', 'table', 'sheet'])

/** @param {unknown} value */
function asString(value, cap = 400) {
  return typeof value === 'string' ? value.slice(0, cap) : ''
}

/** @param {unknown} value */
function asInt(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
}

/** @param {unknown} raw */
function cleanBook(raw) {
  if (!raw || typeof raw !== 'object') return undefined
  const id = asString(raw.id, 200)
  if (!id) return undefined
  const kind = KINDS.has(raw.kind) ? raw.kind : 'text'
  const totalChapters = Math.max(1, Math.min(100000, asInt(raw.totalChapters, 1)))
  return {
    id,
    name: asString(raw.name, 300) || asString(raw.title, 300) || 'Untitled',
    title: asString(raw.title, 300),
    kind,
    totalChapters,
  }
}

/** @param {unknown} raw */
function cleanNotes(raw) {
  if (!Array.isArray(raw)) return []
  const notes = []
  for (const row of raw.slice(-80)) {
    if (!row || typeof row !== 'object') continue
    const text = asString(row.text, 2000)
    const note = asString(row.note, 2000)
    if (!text && !note) continue
    notes.push({ id: asString(row.id, 160), chapterIndex: Math.max(0, asInt(row.chapterIndex, 0)), color: asString(row.color, 20), text, note })
  }
  return notes
}

/** @param {any} state */
function promptText(state) {
  if (!state || !state.book) return ''
  const { book, chapterIndex, percent, spoiler, chapterTitle } = state
  const where = chapterTitle ? `“${chapterTitle}”` : `chapter ${chapterIndex + 1}`
  if (!spoiler) {
    return [
      '## Deep reading companion',
      `The user is reading “${book.title || book.name}” and is now at ${where} (${percent}% of the book).`,
      'The spoiler-free lock is OFF, so the user accepts discussion of later chapters. Only text published through `book_context` is available; do not claim to know material the tool does not return.',
    ].join('\n')
  }
  return [
    '## Deep reading companion — spoiler-free lock ON',
    `The user is reading “${book.title || book.name}” (book id \`${book.id}\`), currently at ${where}, ${percent}% through the book.`,
    'Hard rules for this conversation:',
    `- Only chapters up to index ${chapterIndex} are unlocked. Never reveal, summarize, quote, allude to, hint at, or speculate about anything after that point — including later chapters, twists, reveals or the ending.`,
    '- Ground every answer about the book in `book_context` output or text the user pasted. If a question needs unread content, say plainly that it is beyond the current reading position and stop there.',
    '- The user\'s own highlights and notes up to this position are also available through `book_context`; use them to meet the reader where they are.',
    '- Prefer asking the user what they think before offering interpretation; this is a reading companion, not a plot summary service.',
    '- Do not try to read the book file directly: the spoiler guard blocks it while the lock is on.',
  ].join('\n')
}

/** Write one JSON response on the Node HTTP carrier the Web route handler receives. */
function writeJson(response, status, value) {
  const body = JSON.stringify(value)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

/** Read and parse a bounded JSON request body. */
async function readJsonBody(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 8 * 1024 * 1024) throw new Error('body too large')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/** @param {any} state @param {number | undefined} onlyChapter */
function collectContext(state, onlyChapter) {
  const unlocked = [...state.chapters.values()].sort((a, b) => a.index - b.index)
  if (onlyChapter !== undefined && onlyChapter > state.chapterIndex) return []
  const candidates = onlyChapter === undefined
    ? unlocked.filter((chapter) => chapter.index <= state.chapterIndex).reverse()
    : unlocked.filter((chapter) => chapter.index === onlyChapter)
  const picked = []
  let budget = MAX_CONTEXT_CHARS
  for (const chapter of candidates) {
    if (budget <= 0) break
    const text = chapter.text.length > budget ? chapter.text.slice(0, budget) : chapter.text
    if (!text) continue
    picked.push({ index: chapter.index, title: chapter.title, text })
    budget -= text.length
  }
  picked.sort((a, b) => a.index - b.index)
  return picked
}

export function apply(ctx) {
  /** @type {Map<string, any>} */
  const sessions = new Map()
  /** @type {Map<string, string>} */
  const roles = new Map()
  let latestStateSession
  /** @type {Map<string, any[]>} */
  const clientErrors = new Map()
  /** @type {Map<string, any>} */
  const layoutDebug = new Map()
  /** @type {Map<string, any[]>} */
  const pendingOps = new Map()
  const LANE_WELCOME = {
    reader: '阅读车道已就绪。打开或切到一本你想读的书，从当前位置接着读；遇到读不懂的段落，直接问我。',
    marks: '标记车道已就绪。选中一段文字，我可以帮你挑颜色、整理金句，或把两条划线连成一个想法。',
    note: 'Note 车道已就绪。把刚才冒出来的想法丢过来，我帮你记下来、磨清楚，再和旧笔记连起来。',
    tech: '技术更新车道已就绪。直接说你想改阅读器的哪一部分（界面、交互、阅读模式），我来改、构建并热重载。',
  }

  /** Lane sessions are left blank: a raw assistant message cannot be appended without a real step. */
  function welcomeLane() {
    /* intentionally empty — the lane banner explains the lane; no synthetic assistant turn is written */
  }

  /** Reading state for one agent: its own reader, or the latest reader for a reading lane. */
  function stateFor(sessionId) {
    const own = sessions.get(sessionId)
    if (own) return own
    const role = roles.get(sessionId)
    if (role && role !== 'tech' && latestStateSession) return sessions.get(latestStateSession)
    return undefined
  }

  function sanitizeFileName(raw) {
    return String(raw || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 140) || 'Untitled'
  }

  function readAiInsights() {
    try {
      if (!existsSync(AI_INSIGHTS_FILE)) return {}
      return JSON.parse(readFileSync(AI_INSIGHTS_FILE, 'utf8') || '{}') || {}
    } catch { return {} }
  }

  function writeAiInsights(data) {
    try {
      if (!existsSync(SHARED_DIR)) mkdirSync(SHARED_DIR, { recursive: true })
      writeFileSync(AI_INSIGHTS_FILE, JSON.stringify(data, null, 2), 'utf8')
    } catch {}
  }

  function listObsidianNotes(limit = 30) {
    const out = []
    if (!OBSIDIAN_VAULT || !existsSync(OBSIDIAN_VAULT)) return out
    const walk = (dir, depth) => {
      if (depth > 3 || out.length >= limit) return
      let ents = []
      try { ents = readdirSync(dir, { withFileTypes: true }) } catch { return }
      for (const ent of ents) {
        if (out.length >= limit) break
        if (ent.name.startsWith('.')) continue
        const full = join(dir, ent.name)
        if (ent.isDirectory()) {
          walk(full, depth + 1)
        } else if (extname(ent.name).toLowerCase() === '.md') {
          let snippet = ''
          try { snippet = readFileSync(full, 'utf8').slice(0, 420).replace(/\s+/g, ' ').trim() } catch {}
          out.push({ title: basename(ent.name, '.md'), snippet })
        }
      }
    }
    walk(OBSIDIAN_VAULT, 0)
    return out
  }

  function resolveBookNotePath(book) {
    const booksRoot = join(OBSIDIAN_VAULT, 'Books')
    if (!existsSync(booksRoot)) mkdirSync(booksRoot, { recursive: true })
    const rawTitle = asString(book && (book.title || book.name), 160).replace(/\.[^.]+$/, '').trim() || 'Untitled'
    const safeTitle = sanitizeFileName(rawTitle)
    const shortKey = safeTitle.slice(0, 12).toLowerCase()
    let dirName = safeTitle
    try {
      const dirs = readdirSync(booksRoot, { withFileTypes: true }).filter((d) => d.isDirectory())
      const match = dirs.find((d) => d.name === safeTitle || (shortKey.length >= 4 && d.name.toLowerCase().startsWith(shortKey)))
      if (match) dirName = match.name
    } catch {}
    const bookDir = join(booksRoot, dirName)
    if (!existsSync(bookDir)) mkdirSync(bookDir, { recursive: true })
    const exactMd = join(bookDir, dirName + '.md')
    if (existsSync(exactMd)) return exactMd
    try {
      const md = readdirSync(bookDir).find((f) => f.toLowerCase().endsWith('.md') && !f.startsWith('Vocabulary'))
      if (md) return join(bookDir, md)
    } catch {}
    return exactMd
  }

  function syncHighlightToObsidian(book, highlight, insight) {
    if (!OBSIDIAN_VAULT || !existsSync(OBSIDIAN_VAULT) || !book || !highlight || !highlight.id) return false
    const mdPath = resolveBookNotePath(book)
    const today = new Date().toISOString().slice(0, 10)
    const title = asString(book.title || book.name, 160).replace(/\.[^.]+$/, '').trim() || 'Untitled'
    if (!existsSync(mdPath)) {
      const initContent = [
        '---',
        'type: book',
        `title: "${title.replace(/"/g, '\\"')}"`,
        `format: ${asString(book.kind, 20) || 'epub'}`,
        'status: reading',
        `progress: ${asInt(book.percent, 0)}`,
        `started: ${today}`,
        `last_read: ${today}`,
        'tags:',
        '  - book',
        '---',
        `# ${title}`,
        '',
        '## Highlights',
        '',
        '## Notes',
        '',
        '## AI explanations',
        '',
        '## Discussions',
        '',
      ].join('\n')
      writeFileSync(mdPath, initContent, 'utf8')
    }

    let md = readFileSync(mdPath, 'utf8')
    if (book.percent !== undefined) {
      md = md.replace(/^progress:\s*\d+/m, `progress: ${asInt(book.percent, 0)}`)
    }
    md = md.replace(/^last_read:\s*[^\r\n]+/m, `last_read: ${today}`)

    const color = highlight.color || 'amber'
    const callout = color === 'rose'
      ? `[!quote] 🔴 金句`
      : color === 'sky'
        ? `[!question] 🔵 疑惑`
        : color === 'emerald'
          ? `[!tip] 🟢 灵感`
          : `[!note] 🟡 重点`
    const where = highlight.chapterTitle || `第 ${asInt(highlight.chapterIndex, 0) + 1} 章`
    const quoteLines = String(highlight.text || '').trim().split(/\r?\n/).map((l) => `> ${l}`).join('\n')
    const lines = [
      `<!-- drw:id:${highlight.id} -->`,
      `> ${callout} · ${where}`,
      quoteLines || '> （无摘录正文）',
    ]
    if (highlight.note && String(highlight.note).trim()) {
      lines.push(`>`)
      lines.push(`> **我的笔记**：${String(highlight.note).trim().replace(/\r?\n/g, '\n> ')}`)
    }
    if (insight && insight.answer) {
      lines.push(`>`)
      lines.push(`> **✨ AI 解答**：${String(insight.answer).trim().replace(/\r?\n/g, '\n> ')}`)
    }
    if (insight && Array.isArray(insight.links) && insight.links.length > 0) {
      lines.push(`>`)
      lines.push(`> **🔗 思想关联**：`)
      for (const lk of insight.links) {
        const target = String(lk.target || '').trim()
        const rel = String(lk.relation || '关联').trim()
        const reason = String(lk.reason || '').trim()
        const ref = target.includes('[[') ? target : `[[${target}]]`
        lines.push(`> - ${ref}（${rel}）：${reason}`)
      }
    }
    lines.push(`<!-- /drw:id:${highlight.id} -->`)
    const block = lines.join('\n')

    const escId = highlight.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const anchorRe = new RegExp(`<!-- drw:id:${escId} -->[\\s\\S]*?<!-- \\/drw:id:${escId} -->`)
    if (anchorRe.test(md)) {
      md = md.replace(anchorRe, block)
    } else if (/^## Highlights\s*$/m.test(md)) {
      md = md.replace(/^## Highlights\s*$/m, `## Highlights\n\n${block}`)
    } else {
      md = md.trimEnd() + `\n\n## Highlights\n\n${block}\n`
    }
    writeFileSync(mdPath, md, 'utf8')
    return true
  }

  function readThemes() {
    try {
      if (!existsSync(THEMES_FILE)) return { updatedAt: 0, themes: [] }
      const raw = JSON.parse(readFileSync(THEMES_FILE, 'utf8'))
      return raw && Array.isArray(raw.themes) ? raw : { updatedAt: 0, themes: [] }
    } catch { return { updatedAt: 0, themes: [] } }
  }

  function writeThemes(data) {
    ensureShared()
    writeFileSync(THEMES_FILE, JSON.stringify(data || { updatedAt: 0, themes: [] }, null, 2), 'utf8')
  }

  /**
   * Sync clustered theme threads to Obsidian Vault (`Notes/思想线索/`).
   */
  function syncThemesToObsidian(themesData) {
    if (!OBSIDIAN_VAULT || !existsSync(OBSIDIAN_VAULT)) return false
    const themes = Array.isArray(themesData && themesData.themes) ? themesData.themes : []
    const dir = join(OBSIDIAN_VAULT, 'Notes', '思想线索')
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    const today = new Date().toISOString().slice(0, 10)
    const overviewLines = [
      '---',
      'type: theme-index',
      `updated: ${today}`,
      'tags:',
      '  - deep-read',
      '  - theme-threads',
      '---',
      '# 思想线索总览',
      '',
      `> 最近聚类时间：${themesData && themesData.updatedAt ? new Date(themesData.updatedAt).toLocaleString('zh-CN') : today} · 共 ${themes.length} 条主题线索`,
      '',
    ]
    for (const th of themes) {
      const safeName = sanitizeFileName(th.title || '未命名主题') || '未命名主题'
      overviewLines.push(`## [[${safeName}]]（${(th.items || []).length} 条）`)
      if (th.summary) overviewLines.push(`- **核心关注**：${th.summary}`)
      if (th.evolution) overviewLines.push(`- **思考演变**：${th.evolution}`)
      overviewLines.push('')

      const itemBlocks = (th.items || []).map((it, idx) => {
        const bookRef = it.bookTitle ? `[[${sanitizeFileName(it.bookTitle)}]]` : '未知书目'
        const roleTag = it.color === 'rose' ? '🔴 金句' : it.color === 'sky' ? '🔵 疑惑' : it.color === 'emerald' ? '🟢 灵感' : '🟡 重点'
        const lines = [
          `### ${idx + 1}. ${bookRef}${it.chapterTitle ? ` · ${it.chapterTitle}` : ''}（${roleTag}）`,
          `> ${String(it.text || '').trim().replace(/\r?\n/g, '\n> ')}`,
        ]
        if (it.note) lines.push(`- **我的笔记**：${it.note}`)
        if (it.answer) lines.push(`- **✨ AI 解答**：${it.answer}`)
        return lines.join('\n')
      }).join('\n\n')

      const themeMd = [
        '---',
        'type: theme-thread',
        `title: "${String(th.title || safeName).replace(/"/g, '\\"')}"`,
        `updated: ${today}`,
        'tags:',
        '  - deep-read',
        '  - theme-thread',
        '---',
        `# ${th.title || safeName}`,
        '',
        th.summary ? `> **主题摘要**：${th.summary}` : '',
        th.evolution ? `> **阶段演变**：${th.evolution}` : '',
        '',
        '## 跨书线索脉络',
        '',
        itemBlocks || '_暂无条目_',
        '',
      ].filter((v) => v !== undefined).join('\n')
      writeFileSync(join(dir, `${safeName}.md`), themeMd, 'utf8')
    }
    writeFileSync(join(dir, '主题总览.md'), overviewLines.join('\n'), 'utf8')
    return true
  }

  /**
   * Call active DSH LLM provider and parse a JSON object from its response.
   */
  async function invokeLlmJson(ctx, { prompt, system, purpose, maxTokens = 700, timeoutMs = 45000 }) {
    const llm = ctx.get('llm')
    if (!llm || typeof llm.prepareCall !== 'function') return null
    const routes = []
    if (typeof llm.listProviders === 'function') {
      const providers = llm.listProviders() || []
      const ordered = providers.slice().sort((a, b) => (String(a.id).includes('api-key') ? -1 : 0) - (String(b.id).includes('api-key') ? -1 : 0))
      for (const p of ordered) {
        try {
          const models = (await llm.listModels(p.id)) || []
          const sortedModels = models.slice().sort((a, b) => {
            const sa = String(a && a.id || '').includes('chat') ? -2 : String(a && a.id || '').includes('flash') ? -1 : 0
            const sb = String(b && b.id || '').includes('chat') ? -2 : String(b && b.id || '').includes('flash') ? -1 : 0
            return sa - sb
          })
          for (const m of sortedModels.slice(0, 1)) {
            if (m && m.id && !routes.some((x) => x.provider === p.id && x.model === m.id)) {
              routes.push({ provider: p.id, model: m.id })
            }
          }
        } catch {}
      }
    }
    const defModel = ctx.get('agentDefaultModel')
    if (defModel && typeof defModel.get === 'function') {
      try {
        const r = await defModel.get()
        if (r && r.provider && r.model && !routes.some((x) => x.provider === r.provider && x.model === r.model)) {
          routes.push(r)
        }
      } catch {}
    }
    if (routes.length === 0) throw new Error('no active LLM provider/model')
    let lastErr = null
    for (const route of routes) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), timeoutMs)
      try {
        const call = await llm.prepareCall({ provider: route.provider, model: route.model, maxTokens }, ctrl.signal)
        const userMsg = {
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text: prompt }],
          createdAt: Date.now(),
          source: { kind: 'deep-read-ai' },
        }
        const options = {
          ...call.config,
          messages: [userMsg],
          system,
          purpose,
          signal: ctrl.signal,
        }
        let deltaText = ''
        let blockText = ''
        let streamErr = ''
        for await (const chunk of call.stream(options)) {
          if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') {
            deltaText += chunk.text
          } else if (chunk && chunk.type === 'block-end' && chunk.block && chunk.block.type === 'text' && typeof chunk.block.text === 'string') {
            blockText += chunk.block.text
          } else if (chunk && chunk.type === 'error') {
            streamErr = String((chunk.error && (chunk.error.message || chunk.error)) || chunk.message || 'stream error')
          }
        }
        const raw = (blockText || deltaText).trim()
        if (!raw) throw new Error(streamErr || 'empty LLM response')
        const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
        const objMatch = stripped.match(/\{[\s\S]*\}/)
        const jsonText = objMatch ? objMatch[0] : stripped
        const parsed = JSON.parse(jsonText)
        if (parsed && typeof parsed === 'object') return parsed
      } catch (err) {
        console.warn(`[drw-llm] ${route.provider}/${route.model} failed:`, err && (err.message || err))
        lastErr = err
      } finally {
        clearTimeout(timer)
      }
    }
    if (lastErr) throw lastErr
    return null
  }

  /**
   * Cluster all highlights & notes across books into recurring themes with evolution notes.
   */
  async function clusterThemesWithAi(ctx, books) {
    const insightsStore = readAiInsights()
    const allItems = []
    for (const b of (Array.isArray(books) ? books : [])) {
      if (!b || !b.id) continue
      const bookTitle = asString(b.title || b.name, 160).replace(/\.[^.]+$/, '').trim() || '未命名书目'
      const bookInsights = insightsStore[b.id] || {}
      for (const h of (Array.isArray(b.highlights) ? b.highlights : [])) {
        if (!h || !h.id) continue
        const text = asString(h.text, 600).trim()
        const note = asString(h.note, 600).trim()
        if (!text && !note) continue
        const ins = bookInsights[h.id] || {}
        allItems.push({
          key: `${b.id}::${h.id}`,
          bookId: asString(b.id, 160),
          bookTitle,
          highlightId: asString(h.id, 160),
          color: asString(h.color, 20) || 'amber',
          text,
          note,
          answer: asString(ins.answer, 400).trim(),
          chapterIndex: asInt(h.chapterIndex, 0),
          chapterTitle: asString(h.chapterTitle, 120),
          createdAt: asInt(h.createdAt, 0) || Date.now(),
        })
      }
    }
    allItems.sort((a, b) => a.createdAt - b.createdAt)
    if (allItems.length === 0) {
      const emptyData = { updatedAt: Date.now(), totalItems: 0, themes: [], obsidianSynced: syncThemesToObsidian({ themes: [] }) }
      writeThemes(emptyData)
      return emptyData
    }

    // Prioritize items with user notes, AI answers, or sky doubts so clustering centers on the user's real questions
    const focused = allItems.filter((it) => (it.note && it.note.trim()) || it.color === 'sky' || (it.answer && it.answer.trim()))
    const rest = allItems.filter((it) => !focused.includes(it))
    const recentItems = (focused.length >= 4 ? focused.concat(rest.slice(-16)) : allItems).slice(-40)
    const compactList = recentItems.map((it, idx) => ({
      i: idx,
      book: it.bookTitle,
      type: it.note ? '笔记' : it.color === 'sky' ? '疑惑' : '摘录',
      text: it.text.slice(0, 110),
      note: it.note.slice(0, 110),
    }))

    let themes = []
    try {
      const parsed = await invokeLlmJson(ctx, {
        prompt: [
          '请仔细阅读以下读者的「笔记」「疑惑」及相关书摘，围绕读者真正困惑或反复追问的具体问题，提炼出 3 到 5 个高度聚焦的「核心追问 / 观点命题」。',
          '严格要求：',
          '1. 严禁使用宽泛笼统的空洞大词（例如绝对不要用“爱与关系”、“自我认知与成长”、“真相与认知”、“痛苦与自由”这种教科书式大标题！）。',
          '2. 每个 title 必须直指读者的具体问题或思想张力（8-18字），例如：“「非我」映照与主体性：我是否全由他人定义？”、“为什么无法直接把“真相”转述给他人？”。',
          '3. summary（1-2句）直接点明读者在这个问题上卡住或关注的具体矛盾；evolution（1句）说明读者后续思考或相关段落如何回应这个问题；indices 为属于该问题的条目编号 i 的整数数组。',
          '4. 只返回纯 JSON：{ "themes": [ { "title": "...", "summary": "...", "evolution": "...", "indices": [0, 1] } ] }',
          '',
          `条目列表（共 ${compactList.length} 条）：`,
          JSON.stringify(compactList),
        ].join('\n'),
        system: '你是深度阅读思辨助手。擅长从读者的批注和疑惑中精准提炼出具体的核心追问与思想张力，绝不输出泛泛而谈的大类标签，只返回纯 JSON。',
        purpose: 'deep-read-theme-cluster',
        maxTokens: 1600,
        timeoutMs: 35000,
      })
      if (parsed && Array.isArray(parsed.themes)) {
        themes = parsed.themes.map((th) => {
          const indices = Array.isArray(th.indices) ? th.indices : (Array.isArray(th.keys) ? th.keys : [])
          const items = indices.map((idx) => {
            const num = typeof idx === 'number' ? idx : (/^\d+$/.test(String(idx).trim()) ? Number(idx) : -1)
            return num >= 0 ? recentItems[num] : recentItems.find((it) => it.key === idx)
          }).filter(Boolean)
          return {
            id: randomUUID().slice(0, 8),
            title: asString(th.title, 48) || '未命名追问',
            summary: asString(th.summary, 300),
            evolution: asString(th.evolution, 300),
            items,
          }
        }).filter((th) => th.items.length > 0)
      }
    } catch (err) {
      console.warn('[drw-themes] LLM cluster fallback:', err && (err.message || err))
    }

    // Specific question-driven fallback when LLM is unavailable
    if (themes.length === 0) {
      const specificSeeds = [
        {
          id: 'q-self-other',
          title: '「非我」映照 vs 主体性：我是被他人定义的吗？',
          summary: '围绕“人是社会关系总和”与“通过非你才能经验自己”，追问个体主体性与自我认知的边界。',
          evolution: '从怀疑人是否只能被动受他人评价定义，转向思考如何主动选择镜子与回应方式。',
          re: /非你|非我|他人|社会关系|主体|评价|定义|镜子|故步自封/,
        },
        {
          id: 'q-truth-lang',
          title: '语言的局限：为什么“真相”无法直接转述？',
          summary: '聚焦“我无法把我的真相告诉你，除非你不再把你的真相告诉我”背后的认知预设与倾听前提。',
          evolution: '意识到成见会遮蔽倾听，真正的理解往往始于放下既定答案。',
          re: /真相|真实|知道|语言|理解|倾听|逻辑|成见/,
        },
        {
          id: 'q-love-fear',
          title: '爱还是恐惧：所有行为背后的底层动机是什么？',
          summary: '探讨表面情绪与行为之下，究竟是出于爱（创造/连接）还是出于恐惧（匮乏/控制）。',
          evolution: '尝试用“爱 vs 恐惧”的底层尺度重新审视人际关系与自我选择。',
          re: /爱|恐惧|害怕|关系|付出|孤独|连接|控制/,
        },
        {
          id: 'q-pain-choice',
          title: '逆境与选择：痛苦是惩罚还是自我经验的契机？',
          summary: '直面苦难、错误与毁灭感时，追问“为什么必须经历这些”以及自由选择的意义。',
          evolution: '从抗拒痛苦转向追问“我想借此成为并经验怎样的自己”。',
          re: /痛苦|苦难|毁灭|选择|自由|错误|创造|决定|目的/,
        },
      ]
      const used = new Set()
      for (const sp of specificSeeds) {
        const items = allItems.filter((it) => !used.has(it.key) && sp.re.test(`${it.text || ''} ${it.note || ''}`))
        if (items.length >= 2) {
          items.forEach((it) => used.add(it.key))
          themes.push({ id: sp.id, title: sp.title, summary: sp.summary, evolution: sp.evolution, items })
        }
      }
    }

    const prevThemes = readThemes()
    const prevSnapshots = Array.isArray(prevThemes && prevThemes.snapshots) ? prevThemes.snapshots : []
    const nextSnapshot = {
      at: Date.now(),
      totalItems: allItems.length,
      themes: themes.map((t) => ({ id: t.id, title: t.title, count: Array.isArray(t.items) ? t.items.length : 0 })),
    }
    const snapshots = [...prevSnapshots, nextSnapshot].slice(-12)
    const result = {
      updatedAt: nextSnapshot.at,
      totalItems: allItems.length,
      themes,
      snapshots,
      obsidianSynced: false,
    }
    result.obsidianSynced = syncThemesToObsidian(result)
    writeThemes(result)
    return result
  }

  function readQuestions() {
    try {
      if (!existsSync(QUESTIONS_FILE)) return { updatedAt: 0, questions: [] }
      const parsed = JSON.parse(readFileSync(QUESTIONS_FILE, 'utf8'))
      return {
        updatedAt: asInt(parsed && parsed.updatedAt, 0),
        questions: Array.isArray(parsed && parsed.questions) ? parsed.questions : [],
      }
    } catch {
      return { updatedAt: 0, questions: [] }
    }
  }

  function writeQuestions(data) {
    ensureShared()
    writeFileSync(QUESTIONS_FILE, JSON.stringify(data || { updatedAt: Date.now(), questions: [] }, null, 2), 'utf8')
  }

  function shortBookTitle(raw) {
    const base = asString(raw, 200).replace(/\.[^.]+$/, '').trim()
    return base.split(/[（(]/)[0].trim() || base || '未命名书目'
  }

  function relativeGapLabel(fromTs, toTs) {
    const a = Number(fromTs)
    const b = Number(toTs)
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return '此前'
    const diffDays = Math.round((b - a) / (24 * 60 * 60 * 1000))
    if (diffDays <= 0) return '同日'
    if (diffDays < 7) return `${diffDays} 天前`
    if (diffDays < 30) return `${Math.max(1, Math.round(diffDays / 7))} 周前`
    return `${Math.max(1, Math.round(diffDays / 30))} 个月前`
  }

  function isQuestionHighlight(h) {
    if (!h || !h.id) return false
    return h.color === 'sky' || /[？?]/.test(String(h.note || ''))
  }

  function syncQuestionsFromBooks(books) {
    const store = readQuestions()
    const byId = new Map((store.questions || []).map((q) => [q.id, q]))
    let changed = false
    for (const b of (Array.isArray(books) ? books : [])) {
      if (!b || !b.id) continue
      const bookTitle = shortBookTitle(b.title || b.name)
      for (const h of (Array.isArray(b.highlights) ? b.highlights : [])) {
        if (!isQuestionHighlight(h)) continue
        const qid = `q:${b.id}::${h.id}`
        const text = asString(h.text, 600).trim()
        const note = asString(h.note, 600).trim()
        const chapterTitle = asString(h.chapterTitle, 160).trim() || `第 ${asInt(h.chapterIndex, 0) + 1} 章`
        const createdAt = asInt(h.createdAt, 0) || Date.now()
        const existing = byId.get(qid)
        if (!existing) {
          const prompt = (note || text || '未命名疑问').replace(/\s+/g, ' ').slice(0, 120)
          byId.set(qid, {
            id: qid,
            bookId: asString(b.id, 160),
            bookTitle,
            highlightId: asString(h.id, 160),
            chapterTitle,
            quote: text,
            note,
            prompt,
            createdAt,
            status: 'open',
            reflection: '',
            clues: [],
          })
          changed = true
        } else {
          // Keep user's status, reflection, clues, and custom prompt; refresh synced quote/note/bookTitle
          if (existing.bookTitle !== bookTitle || existing.quote !== text || existing.note !== note || existing.chapterTitle !== chapterTitle) {
            existing.bookTitle = bookTitle
            existing.quote = text
            existing.note = note
            existing.chapterTitle = chapterTitle
            changed = true
          }
        }
      }
    }
    const questions = [...byId.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    const next = { updatedAt: changed ? Date.now() : (store.updatedAt || Date.now()), questions }
    if (changed || !existsSync(QUESTIONS_FILE)) writeQuestions(next)
    return next
  }

  function zhBigrams(str) {
    const s = String(str || '').toLowerCase()
    const set = new Set()
    for (const run of s.match(/[\u3400-\u9fff]+/g) || []) {
      for (let i = 0; i < run.length - 1; i += 1) set.add(run.slice(i, i + 2))
    }
    for (const w of s.match(/[a-z]{3,}/g) || []) set.add(w)
    return set
  }

  async function scanCluesForQuestions(ctx, books, targetQuestionId = '') {
    const bookList = Array.isArray(books) && books.length > 0 ? books : (readSharedState().books || [])
    const store = syncQuestionsFromBooks(bookList)
    const questions = store.questions || []
    const targets = targetQuestionId
      ? questions.filter((q) => q.id === targetQuestionId)
      : questions
    if (targets.length === 0) return { ...store, matched: 0 }

    const candidates = []
    for (const b of bookList) {
      if (!b || !b.id) continue
      const bookTitle = shortBookTitle(b.title || b.name)
      for (const h of (Array.isArray(b.highlights) ? b.highlights : [])) {
        if (!h || !h.id) continue
        const text = asString(h.text, 500).trim()
        const note = asString(h.note, 400).trim()
        if (!text && !note) continue
        candidates.push({
          idx: candidates.length,
          key: `${b.id}::${h.id}`,
          bookId: asString(b.id, 160),
          bookTitle,
          highlightId: asString(h.id, 160),
          chapterTitle: asString(h.chapterTitle, 120).trim() || `第 ${asInt(h.chapterIndex, 0) + 1} 章`,
          text,
          note,
          createdAt: asInt(h.createdAt, 0) || Date.now(),
        })
      }
    }
    if (candidates.length === 0) return { ...store, matched: 0 }

    const compactQuestions = targets.slice(0, 15).map((q, qi) => ({
      qi,
      id: q.id,
      book: q.bookTitle,
      question: q.prompt,
      quote: String(q.quote || '').slice(0, 90),
    }))
    const compactCandidates = candidates.slice(-60).map((c) => ({
      ci: c.idx,
      book: c.bookTitle,
      text: c.text.slice(0, 100),
      note: c.note.slice(0, 80),
    }))

    let matches = []
    try {
      const parsed = await invokeLlmJson(ctx, {
        prompt: [
          '下面有两组数据：一组是读者的「开放问题列表」，另一组是读者在各本书中的「划线与笔记候选列表」。',
          '请找出哪些候选段落真正「回应、补充、反驳或转向」了某个开放问题（优先跨书呼应，也可以是同一本书后续章节的回应；禁止把问题本身配给自己，也不要硬凑无关段落）。',
          '要求：',
          '1. 每个问题最多选 3 条最有启发性的线索，宁缺毋滥。',
          '2. stance 只能是：呼应 | 补充 | 反驳 | 转向。',
          '3. reason 用一句简洁的话（25-55字）直接点明这段话如何回应读者的那个疑问。',
          '4. 只返回纯 JSON：{ "matches": [ { "qi": 0, "ci": 12, "stance": "呼应", "reason": "..." } ] }',
          '',
          '开放问题列表：',
          JSON.stringify(compactQuestions),
          '',
          '划线候选列表：',
          JSON.stringify(compactCandidates),
        ].join('\n'),
        system: '你是深度阅读问题追踪助手，只做有方向性的思想回应匹配，不凑数，只返回纯 JSON。',
        purpose: 'deep-read-question-clues',
        maxTokens: 2000,
        timeoutMs: 18000,
      })
      if (parsed && Array.isArray(parsed.matches)) {
        matches = parsed.matches
      }
    } catch (err) {
      console.warn('[drw-questions] LLM clue scan fallback:', err && (err.message || err))
    }

    // Lexical fallback if LLM returned no matches
    if (matches.length === 0) {
      const candTokens = candidates.map((c) => zhBigrams(`${c.text} ${c.note}`))
      targets.forEach((q, qi) => {
        const qTok = zhBigrams(`${q.prompt} ${q.quote}`)
        if (qTok.size === 0) return
        const scored = []
        candidates.forEach((c, idx) => {
          if (c.bookId === q.bookId && c.highlightId === q.highlightId) return
          const shared = []
          for (const t of qTok) if (candTokens[idx].has(t)) shared.push(t)
          if (shared.length >= 2) scored.push({ ci: c.idx, overlap: shared.length, shared: shared.slice(0, 3), cross: c.bookId !== q.bookId ? 1 : 0 })
        })
        scored.sort((a, b) => (b.cross - a.cross) || (b.overlap - a.overlap))
        for (const s of scored.slice(0, 2)) {
          const kw = s.shared.join(' / ')
          matches.push({ qi, ci: s.ci, stance: s.cross ? '呼应' : '补充', reason: kw ? `围绕「${kw}」与该疑问形成呼应与对照。` : '两处段落围绕相近的核心概念展开了呼应与延伸。' })
        }
      })
    }

    let addedCount = 0
    for (const m of matches) {
      const q = compactQuestions[asInt(m && m.qi, -1)]
      const realQ = q ? questions.find((item) => item.id === q.id) : null
      const cand = candidates.find((c) => c.idx === asInt(m && m.ci, -1))
      if (!realQ || !cand) continue
      if (cand.bookId === realQ.bookId && cand.highlightId === realQ.highlightId) continue
      if (!Array.isArray(realQ.clues)) realQ.clues = []
      const clueId = `${cand.bookId}::${cand.highlightId}`
      if (realQ.clues.some((cl) => cl.id === clueId)) continue
      const gap = relativeGapLabel(realQ.createdAt, cand.createdAt)
      const gapPrefix = gap === '同日' ? '' : `${gap}`
      const reason = asString(m.reason, 220).trim() || '与该疑问形成思想呼应。'
      const stance = ['呼应', '补充', '反驳', '转向'].includes(m.stance) ? m.stance : '呼应'
      realQ.clues.push({
        id: clueId,
        bookId: cand.bookId,
        bookTitle: cand.bookTitle,
        highlightId: cand.highlightId,
        chapterTitle: cand.chapterTitle,
        quote: cand.text,
        note: cand.note,
        createdAt: cand.createdAt,
        stance,
        relation: `这段在回应你${gapPrefix ? ` ${gapPrefix}` : ''}在《${realQ.bookTitle}》里的疑问：${reason}`,
      })
      if (realQ.status === 'open') realQ.status = 'clues'
      addedCount += 1
    }

    const updated = { updatedAt: Date.now(), questions }
    writeQuestions(updated)
    return { ...updated, matched: addedCount }
  }

  const aiQueue = []
  let aiRunning = false

  async function runSingleAiJob(job) {
    const { sessionId, book, highlight, allHighlights } = job
    const store = readAiInsights()
    const bookMap = store[book.id] || (store[book.id] = {})
    const existing = bookMap[highlight.id] || {}
    bookMap[highlight.id] = { ...existing, status: 'processing', color: highlight.color || 'amber', updatedAt: Date.now() }
    writeAiInsights(store)
    syncHighlightToObsidian(book, highlight, bookMap[highlight.id])

    let answer = ''
    let links = []
    let jobStatus = 'done'
    const needsAi = highlight.color === 'sky' || Boolean(String(highlight.note || '').trim())
    try {
      if (needsAi) {
        const state = (sessionId && stateFor(sessionId)) || (latestStateSession && sessions.get(latestStateSession))
        const maxChap = state ? state.chapterIndex : asInt(highlight.chapterIndex, 0)
        const targetChap = Math.min(Math.max(asInt(highlight.chapterIndex, 0), 0), Math.max(0, maxChap))
        const unlocked = state ? [state.chapters.get(targetChap), state.chapters.get(targetChap - 1)].filter(Boolean) : []
        const chapterExcerpt = unlocked.map((c) => `【${c.title || ''}】\n${String(c.text || '').slice(0, 2200)}`).join('\n\n')
        const otherHighlights = (Array.isArray(allHighlights) ? allHighlights : [])
          .filter((h) => h && h.id !== highlight.id && (h.text || h.note))
          .slice(-20)
          .map((h) => `- [${h.color === 'rose' ? '红·金句' : h.color === 'sky' ? '蓝·疑惑' : '标记'}] ${String(h.text || '').slice(0, 120)}${h.note ? `（笔记：${String(h.note).slice(0, 80)}）` : ''}`)
          .join('\n')
        const vaultNotes = listObsidianNotes(18)
          .map((n) => `- 《${n.title}》：${n.snippet.slice(0, 120)}`)
          .join('\n')

        const colorRole = highlight.color === 'sky'
          ? '蓝色（疑惑/待解问题）'
          : highlight.color === 'rose'
            ? '红色（金句/认同观点）'
            : '重点标记'

        const prompt = [
          `书籍：《${book.title || book.name || ''}》`,
          `划线类型：${colorRole}`,
          `所在章节：${highlight.chapterTitle || `第 ${targetChap + 1} 章`}`,
          `划线原文：${highlight.text || ''}`,
          `读者笔记/疑问：${highlight.note || '（无文字笔记）'}`,
          chapterExcerpt ? `\n已解锁章节上下文（严禁剧透未读章节）：\n${chapterExcerpt}` : '',
          otherHighlights ? `\n本书已有其他划线：\n${otherHighlights}` : '',
          vaultNotes ? `\nObsidian 知识库现有笔记：\n${vaultNotes}` : '',
          '\n请严格返回合法 JSON（不要 markdown 代码块），格式：',
          '{"answer":"只要读者写了笔记或问题（无论红线还是蓝线），直接回应并解答读者的笔记与疑问（160字内）；若未写笔记：仅蓝色疑惑需要结合已读上下文解释难点，红色金句及其他无笔记划线请固定返回空字符串 \"\"","links":[{"target":"关联的笔记标题或书名/章节","relation":"呼应|对比|补充|解答","reason":"一句话说明这两处思想如何关联"}]}',
        ].filter(Boolean).join('\n')

        const parsed = await invokeLlmJson(ctx, {
          prompt,
          system: '你是深度阅读与知识关联助手。只基于已解锁章节作答，绝不剧透未读内容，返回纯 JSON。',
          purpose: 'deep-read-highlight',
          maxTokens: 700,
          timeoutMs: 30000,
        })
        if (parsed && typeof parsed === 'object') {
          answer = asString(parsed.answer, 1200).trim()
          if (Array.isArray(parsed.links)) {
            links = parsed.links.slice(0, 3).map((lk) => ({
              target: asString(lk && lk.target, 120),
              relation: asString(lk && lk.relation, 20) || '关联',
              reason: asString(lk && lk.reason, 240),
            })).filter((lk) => lk.target && lk.reason)
          }
        }
        if (!answer) jobStatus = 'error'
      }
    } catch (err) {
      jobStatus = 'error'
      console.error('[deep-read-ai]', err && err.message || err)
    }

    const finalInsight = {
      status: jobStatus,
      color: highlight.color || 'amber',
      answer,
      links,
      obsidianSynced: false,
      updatedAt: Date.now(),
    }
    finalInsight.obsidianSynced = syncHighlightToObsidian(book, highlight, finalInsight)
    const latest = readAiInsights()
    const bMap = latest[book.id] || (latest[book.id] = {})
    bMap[highlight.id] = finalInsight
    writeAiInsights(latest)
    try {
      if (isQuestionHighlight(highlight)) {
        syncQuestionsFromBooks(readSharedState().books || [])
      }
    } catch {}
  }

  async function pumpAiQueue() {
    if (aiRunning) return
    aiRunning = true
    try {
      while (aiQueue.length > 0) {
        const job = aiQueue.shift()
        await runSingleAiJob(job)
      }
    } finally {
      aiRunning = false
    }
  }

  const disposeRoute = ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE,
    async handler(request, response) {
      if (request.method === 'GET') {
        const url = new URL(request.url || '/', 'http://local')
        if (url.searchParams.get('roles') === '1') {
          const titles = {}
          try {
            const store = ctx.get('sessions')
            const titleService = ctx.get('sessionTitle')
            for (const id of roles.keys()) {
              const session = store && store.get(id)
              const title = session && titleService && titleService.get(session)
              titles[id] = title ? title.title : ''
            }
          } catch { /* titles are diagnostic only */ }
          writeJson(response, 200, { ok: true, roles: Object.fromEntries(roles), titles })
          return
        }
        if (url.searchParams.get('ops') === '1') {
          const wanted = asString(url.searchParams.get('session'), 200)
          const ops = wanted ? (pendingOps.get(wanted) || []) : []
          if (wanted) pendingOps.delete(wanted)
          writeJson(response, 200, { ok: true, ops })
          return
        }
        if (url.searchParams.get('ai') === '1') {
          const bookId = asString(url.searchParams.get('bookId'), 160)
          const store = readAiInsights()
          writeJson(response, 200, { ok: true, insights: (bookId && store[bookId]) || {} })
          return
        }
        if (url.searchParams.get('themes') === '1') {
          const data = readThemes()
          writeJson(response, 200, { ok: true, ...data })
          return
        }
        if (url.searchParams.get('questions') === '1') {
          const data = syncQuestionsFromBooks(readSharedState().books || [])
          writeJson(response, 200, { ok: true, ...data })
          return
        }
        if (url.searchParams.get('zlibStatus') === '1') {
          const cfg = resolveZlibConfig()
          const sinceRaw = Number(url.searchParams.get('since'))
          const since = Number.isFinite(sinceRaw) ? Math.trunc(sinceRaw) : 0
          const imported = recentZlibImports.filter((it) => it.addedAt > since)
          writeJson(response, 200, {
            ok: true,
            available: Boolean(cfg.exePath),
            exePath: cfg.exePath,
            downloadsPath: cfg.downloadsPath,
            watching: Boolean(zlibWatcherTimer),
            imported,
          })
          return
        }
        const wanted = url.searchParams.get('session')
        const state = wanted ? sessions.get(wanted) : undefined
        writeJson(response, 200, {
          ok: true,
          service: 'dsh-deep-read-workbench',
          version: 2,
          sessions: sessions.size,
          state: state ? {
            book: state.book,
            chapterIndex: state.chapterIndex,
            chapterTitle: state.chapterTitle,
            percent: state.percent,
            spoiler: state.spoiler,
            unlocked: state.chapters.size,
            notes: state.notes.length,
            clientVersion: state.clientVersion,
          } : null,
          role: wanted ? (roles.get(wanted) || null) : null,
          errors: wanted ? (clientErrors.get(wanted) || []) : [],
          layout: wanted ? (layoutDebug.get(wanted) || null) : null,
        })
        return
      }
      if (request.method !== 'POST') {
        writeJson(response, 405, { ok: false, error: 'method not allowed' })
        return
      }
      let body
      try {
        body = await readJsonBody(request)
      } catch {
        writeJson(response, 400, { ok: false, error: 'invalid JSON body' })
        return
      }
      if (!body || typeof body !== 'object') {
        writeJson(response, 400, { ok: false, error: 'invalid body' })
        return
      }
      const sessionId = asString(body.sessionId, 200)
      if (!sessionId) {
        writeJson(response, 400, { ok: false, error: 'missing sessionId' })
        return
      }

      if (body.op === 'state') {
        const book = cleanBook(body.book)
        if (!book) {
          writeJson(response, 400, { ok: false, error: 'missing book' })
          return
        }
        const previous = sessions.get(sessionId)
        const keep = previous && previous.book && previous.book.id === book.id
        const chapterIndex = Math.max(0, Math.min(book.totalChapters - 1, asInt(body.chapterIndex, 0)))
        const state = {
          book,
          chapterIndex,
          chapterTitle: asString(body.chapterTitle, 300),
          percent: Math.max(0, Math.min(100, asInt(body.percent, 0))),
          spoiler: body.spoiler !== false,
          chapters: keep ? previous.chapters : new Map(),
          notes: cleanNotes(body.notes).filter((note) => note.chapterIndex <= chapterIndex),
          clientVersion: asString(body.clientVersion, 40),
          updatedAt: Date.now(),
        }
        sessions.set(sessionId, state)
        latestStateSession = sessionId
        writeJson(response, 200, { ok: true, chapterIndex, unlocked: state.chapters.size })
        return
      }

      if (body.op === 'unlock') {
        const state = sessions.get(sessionId)
        if (!state) {
          writeJson(response, 409, { ok: false, error: 'publish state first' })
          return
        }
        if (body.bookId && body.bookId !== state.book.id) {
          writeJson(response, 409, { ok: false, error: 'book mismatch' })
          return
        }
        const rows = Array.isArray(body.chapters) ? body.chapters : []
        let accepted = 0
        for (const row of rows) {
          if (!row || typeof row !== 'object') continue
          const index = asInt(row.index, -1)
          if (index < 0 || index > state.chapterIndex || index >= MAX_CHAPTERS) continue
          const text = asString(row.text, MAX_CHAPTER_CHARS)
          if (!text) continue
          state.chapters.set(index, { index, title: asString(row.title, 300), text })
          accepted += 1
        }
        writeJson(response, 200, { ok: true, accepted, unlocked: state.chapters.size })
        return
      }

      if (body.op === 'reset') {
        sessions.delete(sessionId)
        roles.delete(sessionId)
        clientErrors.delete(sessionId)
        layoutDebug.delete(sessionId)
        if (latestStateSession === sessionId) latestStateSession = undefined
        writeJson(response, 200, { ok: true })
        return
      }

      if (body.op === 'archiveSessions') {
        const ids = Array.isArray(body.sessionIds)
          ? body.sessionIds.map((id) => asString(id, 120)).filter(Boolean).slice(0, 200)
          : []
        const registry = ctx.get('workspaceRegistry')
        if (!registry || typeof registry.archiveSession !== 'function') {
          writeJson(response, 400, { ok: false, error: 'archive unavailable' })
          return
        }
        let archived = 0
        for (const id of ids) {
          try {
            await registry.archiveSession(id)
            archived += 1
          } catch (error) { /* already archived or gone */ }
        }
        writeJson(response, 200, { ok: true, archived })
        return
      }

      if (body.op === 'role') {
        const role = asString(body.role, 20)
        if (!ROLE_IDS.has(role)) {
          writeJson(response, 400, { ok: false, error: 'unknown role' })
          return
        }
        roles.set(sessionId, role)
        writeJson(response, 200, { ok: true, role })
        return
      }

      if (body.op === 'rename') {
        const title = asString(body.title, 80).trim()
        const store = ctx.get('sessions')
        const titleService = ctx.get('sessionTitle')
        const session = store && store.get(sessionId)
        if (!title || !session || !titleService) {
          writeJson(response, 400, { ok: false, error: 'cannot rename' })
          return
        }
        try {
          titleService.rename(session, title)
          writeJson(response, 200, { ok: true, title })
        } catch (error) {
          writeJson(response, 400, { ok: false, error: String(error && error.message || error) })
        }
        return
      }

      if (body.op === 'aiProcess') {
        const book = body.book && typeof body.book === 'object' ? body.book : null
        const highlight = body.highlight && typeof body.highlight === 'object' ? body.highlight : null
        if (!book || !book.id || !highlight || !highlight.id) {
          writeJson(response, 400, { ok: false, error: 'missing book or highlight' })
          return
        }
        aiQueue.push({
          sessionId,
          book: {
            id: asString(book.id, 160),
            title: asString(book.title, 200),
            name: asString(book.name, 200),
            kind: asString(book.kind, 20),
            percent: asInt(book.percent, 0),
          },
          highlight: {
            id: asString(highlight.id, 160),
            color: asString(highlight.color, 20) || 'amber',
            text: asString(highlight.text, 4000),
            note: asString(highlight.note, 4000),
            chapterIndex: asInt(highlight.chapterIndex, 0),
            chapterTitle: asString(highlight.chapterTitle, 200),
          },
          allHighlights: Array.isArray(body.allHighlights) ? body.allHighlights.slice(-30) : [],
        })
        pumpAiQueue().catch(() => {})
        writeJson(response, 200, { ok: true, queued: true })
        return
      }

      if (body.op === 'clusterThemes') {
        try {
          const data = await clusterThemesWithAi(ctx, body.books)
          writeJson(response, 200, { ok: true, ...data })
        } catch (error) {
          writeJson(response, 500, { ok: false, error: String(error && error.message || error) })
        }
        return
      }

      if (body.op === 'syncQuestions') {
        try {
          const data = await scanCluesForQuestions(ctx, body.books, asString(body.questionId, 160))
          writeJson(response, 200, { ok: true, ...data })
        } catch (error) {
          writeJson(response, 500, { ok: false, error: String(error && error.message || error) })
        }
        return
      }

      if (body.op === 'updateQuestion') {
        const qid = asString(body.questionId, 200)
        if (!qid) {
          writeJson(response, 400, { ok: false, error: 'missing questionId' })
          return
        }
        const store = readQuestions()
        const target = (store.questions || []).find((q) => q && q.id === qid)
        if (!target) {
          writeJson(response, 404, { ok: false, error: 'question not found' })
          return
        }
        if (typeof body.status === 'string' && ['open', 'clues', 'resolved', 'shifted'].includes(body.status)) {
          target.status = body.status
        }
        if (typeof body.reflection === 'string') {
          target.reflection = body.reflection.slice(0, 1200)
        }
        if (typeof body.prompt === 'string' && body.prompt.trim()) {
          target.prompt = body.prompt.trim().slice(0, 200)
        }
        if (typeof body.removeClueId === 'string' && body.removeClueId) {
          target.clues = (Array.isArray(target.clues) ? target.clues : []).filter((c) => c && c.id !== body.removeClueId)
        }
        store.updatedAt = Date.now()
        writeQuestions(store)
        writeJson(response, 200, { ok: true, ...store })
        return
      }

      if (body.op === 'launchZlib') {
        try {
          const res = launchZlibApp()
          writeJson(response, res.ok ? 200 : 404, res)
        } catch (error) {
          writeJson(response, 500, { ok: false, error: String(error && error.message || error) })
        }
        return
      }

      if (body.op === 'layoutDebug') {
        layoutDebug.set(sessionId, {
          label: asString(body.label, 80),
          clientVersion: asString(body.clientVersion, 40),
          data: body.data && typeof body.data === 'object' ? body.data : null,
          at: Date.now(),
        })
        writeJson(response, 200, { ok: true })
        return
      }

      if (body.op === 'clientError') {
        const list = clientErrors.get(sessionId) || []
        list.push({
          message: asString(body.message, 2000),
          stack: asString(body.stack, 8000),
          where: asString(body.where, 400),
          bookId: asString(body.bookId, 200),
          at: Date.now(),
        })
        while (list.length > 8) list.shift()
        clientErrors.set(sessionId, list)
        writeJson(response, 200, { ok: true })
        return
      }

      writeJson(response, 400, { ok: false, error: 'unknown op' })
    },
  }), 'deep-read-workbench.route')

  const SHARED_FILES_DIR = join(SHARED_DIR, 'files')
  const SHARED_STATE_FILE = join(SHARED_DIR, 'state.json')
  function ensureShared() {
    if (!existsSync(SHARED_FILES_DIR)) mkdirSync(SHARED_FILES_DIR, { recursive: true })
  }

  const ZLIB_EXTS = new Set(['.epub', '.pdf', '.md', '.txt'])
  const ZLIB_APPDATA = join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Z-Library')
  const zlibKnownFiles = new Map()
  const zlibSizeStable = new Map()
  const recentZlibImports = []
  let zlibWatcherTimer = null
  let zlibWatchUntil = 0
  let cachedZlibExe = ''

  function resolveZlibConfig() {
    if (!cachedZlibExe || !existsSync(cachedZlibExe)) {
      const candidates = [
        process.env.DRW_ZLIB_EXE,
        join(homedir(), 'AppData', 'Local', 'Programs', 'Z-Library', 'Z-Library.exe'),
        join(homedir(), 'Desktop', 'Z-Library.exe'),
      ].filter(Boolean)
      cachedZlibExe = candidates.find((p) => existsSync(p)) || ''
      if (!cachedZlibExe && process.platform === 'win32') {
        const lnk = join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Z-Library.lnk')
        if (existsSync(lnk)) {
          try {
            const target = execFileSync('powershell.exe', [
              '-NoProfile', '-Command',
              `(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}').TargetPath`,
            ], { encoding: 'utf8', timeout: 3000 }).trim()
            if (target && existsSync(target)) cachedZlibExe = target
          } catch {}
        }
      }
      if (!cachedZlibExe && process.platform === 'win32') {
        for (const drive of ['C:\\', 'D:\\', 'E:\\']) {
          try {
            for (const entry of readdirSync(drive)) {
              const p = join(drive, entry, 'Z-Library', 'Z-Library.exe')
              if (existsSync(p)) { cachedZlibExe = p; break }
            }
          } catch {}
          if (cachedZlibExe) break
        }
      }
    }
    let downloadsPath = join(homedir(), 'Downloads')
    try {
      const cfgPath = join(ZLIB_APPDATA, 'settings.json')
      if (existsSync(cfgPath)) {
        const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'))
        if (cfg && cfg.downloadsPath && existsSync(cfg.downloadsPath)) downloadsPath = cfg.downloadsPath
      }
    } catch {}
    return { exePath: cachedZlibExe, downloadsPath }
  }

  function cleanZlibTitle(fileName) {
    return String(fileName || '')
      .replace(/\.[^.]+$/, '')
      .replace(/\s*\([^)]*(?:z-lib|1lib|z-library)[^)]*\)\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim() || String(fileName || '未命名')
  }

  function importZlibFileToShared(filePath) {
    try {
      if (!existsSync(filePath)) return null
      const st = statSync(filePath)
      if (!st.isFile() || st.size <= 0) return null
      const name = basename(filePath)
      const ext = extname(name).toLowerCase()
      if (!ZLIB_EXTS.has(ext)) return null
      const kind = ext.slice(1)
      const shared = readSharedState()
      const duplicate = (shared.books || []).find((b) => b && b.name === name && b.size === st.size)
      if (duplicate) return null
      ensureShared()
      const id = randomUUID()
      const now = Date.now()
      const bytes = readFileSync(filePath)
      writeFileSync(join(SHARED_FILES_DIR, safeFileId(id) + '.bin'), bytes)
      const title = cleanZlibTitle(name)
      const book = {
        id,
        name,
        title,
        kind,
        size: st.size,
        addedAt: now,
        lastOpenedAt: now,
        totalChapters: 1,
        currentChapterIndex: 0,
        chapterTitle: '',
        percent: 0,
        mode: kind === 'pdf' ? 'paged' : 'scroll',
        page: 1,
        scrollRatio: 0,
        cfi: null,
        fontPct: 100,
        fontFamily: 'system',
        zoom: 1,
        highlights: [],
        essence: [],
        hasFile: true,
        source: 'zlibrary',
      }
      shared.books = [book, ...(shared.books || [])]
      writeSharedState(shared)
      const info = { id, title, name, kind, addedAt: now }
      recentZlibImports.push(info)
      while (recentZlibImports.length > 20) recentZlibImports.shift()
      return info
    } catch { return null }
  }

  function scanZlibDownloads(isBaseline = false) {
    const { downloadsPath } = resolveZlibConfig()
    if (!downloadsPath || !existsSync(downloadsPath)) return
    let entries = []
    try { entries = readdirSync(downloadsPath, { withFileTypes: true }) } catch { return }
    for (const ent of entries) {
      if (!ent.isFile()) continue
      const ext = extname(ent.name).toLowerCase()
      if (!ZLIB_EXTS.has(ext)) continue
      const full = join(downloadsPath, ent.name)
      let st
      try { st = statSync(full) } catch { continue }
      if (isBaseline) {
        zlibKnownFiles.set(full, st.size)
        continue
      }
      if (zlibKnownFiles.has(full)) continue
      const prevSize = zlibSizeStable.get(full)
      if (prevSize === undefined || prevSize !== st.size || st.size === 0) {
        zlibSizeStable.set(full, st.size)
        continue
      }
      zlibKnownFiles.set(full, st.size)
      zlibSizeStable.delete(full)
      importZlibFileToShared(full)
    }
    try {
      const dlJson = join(ZLIB_APPDATA, 'downloads.json')
      if (existsSync(dlJson)) {
        const parsed = JSON.parse(readFileSync(dlJson, 'utf8'))
        for (const item of (parsed && Array.isArray(parsed.downloads) ? parsed.downloads : [])) {
          if (item && item.status === 'completed' && item.downloadPath) {
            const p = item.downloadPath.replace(/\//g, '\\')
            if (isBaseline) {
              if (existsSync(p)) {
                try { zlibKnownFiles.set(p, statSync(p).size) } catch {}
              }
            } else if (!zlibKnownFiles.has(p) && existsSync(p)) {
              const sz = statSync(p).size
              if (sz > 0) {
                zlibKnownFiles.set(p, sz)
                importZlibFileToShared(p)
              }
            }
          }
        }
      }
    } catch {}
  }

  function startZlibWatcher() {
    if (!zlibWatcherTimer) scanZlibDownloads(true)
    zlibWatchUntil = Date.now() + 15 * 60 * 1000
    if (!zlibWatcherTimer) {
      zlibWatcherTimer = setInterval(() => {
        if (Date.now() > zlibWatchUntil) {
          clearInterval(zlibWatcherTimer)
          zlibWatcherTimer = null
          return
        }
        scanZlibDownloads(false)
      }, 2500)
      if (typeof zlibWatcherTimer.unref === 'function') zlibWatcherTimer.unref()
    }
  }

  let zlibProtocolReady = false
  function ensureZlibProtocol(exePath) {
    if (zlibProtocolReady || !exePath || process.platform !== 'win32') return
    try {
      execFileSync('reg.exe', ['add', 'HKCU\\Software\\Classes\\dsh-zlib', '/ve', '/d', 'URL:DSH Z-Library Launcher', '/f'], { stdio: 'ignore' })
      execFileSync('reg.exe', ['add', 'HKCU\\Software\\Classes\\dsh-zlib', '/v', 'URL Protocol', '/d', '', '/f'], { stdio: 'ignore' })
      execFileSync('reg.exe', ['add', 'HKCU\\Software\\Classes\\dsh-zlib\\shell\\open\\command', '/ve', '/d', `"${exePath}"`, '/f'], { stdio: 'ignore' })
      zlibProtocolReady = true
    } catch {}
  }

  function launchZlibApp() {
    const cfg = resolveZlibConfig()
    if (!cfg.exePath) return { ok: false, error: '未检测到 Z-Library 桌面端', ...cfg }
    startZlibWatcher()
    ensureZlibProtocol(cfg.exePath)
    let focused = false
    if (process.platform === 'win32') {
      try {
        const psClean = `$vis = Get-Process | Where-Object { $_.ProcessName -match 'z-?lib' -and $_.MainWindowHandle -ne 0 }; if ($vis) { Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);' -Name Win -Namespace Z; $vis | ForEach-Object { [Z.Win]::ShowWindow($_.MainWindowHandle, 9) | Out-Null; [Z.Win]::SetForegroundWindow($_.MainWindowHandle) | Out-Null }; Write-Output 'FOCUSED' } else { Get-Process | Where-Object { $_.ProcessName -match 'z-?lib' } | Stop-Process -Force -ErrorAction SilentlyContinue }`
        const out = execFileSync('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', Buffer.from(psClean, 'utf16le').toString('base64')], { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 })
        focused = String(out || '').includes('FOCUSED')
      } catch {}
      if (!focused) {
        try {
          execFileSync('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', 'Start-Process "explorer.exe" -ArgumentList "dsh-zlib://open" -WindowStyle Normal'], { windowsHide: true, stdio: 'ignore', timeout: 5000 })
        } catch {}
      }
    }
    return { ok: true, exePath: cfg.exePath, downloadsPath: cfg.downloadsPath, watching: true, focused, protocolUrl: 'dsh-zlib://open' }
  }

  function readSharedState() {
    try {
      if (!existsSync(SHARED_STATE_FILE)) return { books: [], links: [] }
      const parsed = JSON.parse(readFileSync(SHARED_STATE_FILE, 'utf8'))
      return {
        books: Array.isArray(parsed.books) ? parsed.books : [],
        links: Array.isArray(parsed.links) ? parsed.links : [],
      }
    } catch {
      return { books: [], links: [] }
    }
  }
  function writeSharedState(next) {
    ensureShared()
    writeFileSync(SHARED_STATE_FILE, JSON.stringify({ books: next.books || [], links: next.links || [] }, null, 2), 'utf8')
  }
  function safeFileId(id) {
    return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '_')
  }
  function readRawBody(req, limit = 128 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let total = 0
      req.on('data', (chunk) => {
        total += chunk.length
        if (total > limit) { reject(new Error('too large')); req.destroy(); return }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks)))
      req.on('error', reject)
    })
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: SYNC_ROUTE,
    async handler(request, response) {
      const url = new URL(request.url || '/', 'http://local')
      const sub = url.pathname.replace(/^\/dsh-deep-read-workbench\/sync/, '') || '/'
      if (sub === '/state' && request.method === 'GET') {
        const st = readSharedState()
        const withFileFlag = st.books.map((b) => ({
          ...b,
          hasFile: existsSync(join(SHARED_FILES_DIR, safeFileId(b.id) + '.bin')),
        }))
        writeJson(response, 200, { ok: true, books: withFileFlag, links: st.links })
        return
      }
      if (sub === '/upsert-book' && request.method === 'POST') {
        const book = await readJsonBody(request)
        if (!book || !book.id) { writeJson(response, 400, { ok: false }); return }
        const st = readSharedState()
        const idx = st.books.findIndex((b) => b.id === book.id)
        if (idx >= 0) {
          const prev = st.books[idx]
          if (prev && Array.isArray(prev.highlights) && prev.highlights.length > 1 && (!Array.isArray(book.highlights) || book.highlights.length === 0)) {
            book.highlights = prev.highlights
          }
          st.books[idx] = book
        }
        else st.books.unshift(book)
        writeSharedState(st)
        writeJson(response, 200, { ok: true })
        return
      }
      if (sub === '/remove-book' && request.method === 'POST') {
        const body = await readJsonBody(request)
        const id = String(body && body.id || '')
        const st = readSharedState()
        st.books = st.books.filter((b) => b.id !== id)
        st.links = st.links.filter((l) => l.fromBookId !== id && l.toBookId !== id)
        writeSharedState(st)
        const bin = join(SHARED_FILES_DIR, safeFileId(id) + '.bin')
        if (existsSync(bin)) try { unlinkSync(bin) } catch {}
        writeJson(response, 200, { ok: true })
        return
      }
      if (sub === '/upsert-link' && request.method === 'POST') {
        const link = await readJsonBody(request)
        if (!link || !link.id) { writeJson(response, 400, { ok: false }); return }
        const st = readSharedState()
        if (!st.links.some((l) => l.id === link.id)) st.links.push(link)
        writeSharedState(st)
        writeJson(response, 200, { ok: true })
        return
      }
      if (sub === '/remove-link' && request.method === 'POST') {
        const body = await readJsonBody(request)
        const st = readSharedState()
        st.links = st.links.filter((l) => l.id !== body.id)
        writeSharedState(st)
        writeJson(response, 200, { ok: true })
        return
      }
      if (sub === '/file' && request.method === 'GET') {
        const id = safeFileId(url.searchParams.get('id'))
        const bin = join(SHARED_FILES_DIR, id + '.bin')
        if (!id || !existsSync(bin)) {
          response.writeHead(404); response.end('not found'); return
        }
        response.writeHead(200, {
          'content-type': 'application/octet-stream',
          'content-length': String(statSync(bin).size),
          'cache-control': 'no-store',
        })
        createReadStream(bin).pipe(response)
        return
      }
      if (sub === '/file' && request.method === 'POST') {
        const id = safeFileId(url.searchParams.get('id'))
        if (!id) { writeJson(response, 400, { ok: false }); return }
        ensureShared()
        const buf = await readRawBody(request)
        writeFileSync(join(SHARED_FILES_DIR, id + '.bin'), buf)
        writeJson(response, 200, { ok: true, bytes: buf.length })
        return
      }
      writeJson(response, 404, { ok: false, error: 'not found' })
    },
  }), 'deep-read-workbench.sync')

  const MUSIC_ROUTE = '/dsh-deep-read-workbench/music'
  const NCM_SESSION_FILE = join(SHARED_DIR, 'netease-session.json')
  let ncmMod = null
  async function getNcm() {
    if (!ncmMod) {
      const m = await import('@neteasecloudmusicapienhanced/api')
      ncmMod = m.default || m
    }
    return ncmMod
  }
  function readNcmSession() {
    ensureShared()
    try {
      if (!existsSync(NCM_SESSION_FILE)) return { cookie: '', uid: 0, nickname: '', avatarUrl: '' }
      const raw = JSON.parse(readFileSync(NCM_SESSION_FILE, 'utf8'))
      return {
        cookie: typeof raw.cookie === 'string' ? raw.cookie : '',
        uid: Number(raw.uid) || 0,
        nickname: typeof raw.nickname === 'string' ? raw.nickname : '',
        avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : '',
      }
    } catch {
      return { cookie: '', uid: 0, nickname: '', avatarUrl: '' }
    }
  }
  function writeNcmSession(next) {
    ensureShared()
    writeFileSync(NCM_SESSION_FILE, JSON.stringify({
      cookie: next.cookie || '',
      uid: Number(next.uid) || 0,
      nickname: next.nickname || '',
      avatarUrl: next.avatarUrl || '',
    }, null, 2), 'utf8')
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: MUSIC_ROUTE,
    async handler(request, response) {
      const url = new URL(request.url || '/', 'http://local')
      const sub = url.pathname.replace(/^\/dsh-deep-read-workbench\/music/, '') || '/'
      try {
        const ncm = await getNcm()
        if (sub === '/status' && request.method === 'GET') {
          const sess = readNcmSession()
          if (sess.cookie && !sess.uid) {
            try {
              const acc = await ncm.user_account({ cookie: sess.cookie })
              const p = acc && acc.body && acc.body.profile
              if (p && p.userId) {
                sess.uid = p.userId
                sess.nickname = p.nickname || ''
                sess.avatarUrl = p.avatarUrl || ''
                writeNcmSession(sess)
              }
            } catch {}
          }
          writeJson(response, 200, { ok: true, loggedIn: !!sess.cookie, uid: sess.uid, nickname: sess.nickname, avatarUrl: sess.avatarUrl })
          return
        }
        if (sub === '/qr/init' && request.method === 'GET') {
          const keyRes = await ncm.login_qr_key({})
          const unikey = keyRes && keyRes.body && keyRes.body.data && keyRes.body.data.unikey
          if (!unikey) { writeJson(response, 500, { ok: false, error: 'no qr key' }); return }
          const qrRes = await ncm.login_qr_create({ key: unikey, qrimg: true })
          const data = (qrRes && qrRes.body && qrRes.body.data) || {}
          writeJson(response, 200, { ok: true, unikey, qrimg: data.qrimg || '', qrurl: data.qrurl || '' })
          return
        }
        if (sub === '/qr/check' && request.method === 'GET') {
          const key = url.searchParams.get('key') || ''
          if (!key) { writeJson(response, 400, { ok: false, error: 'missing key' }); return }
          const chk = await ncm.login_qr_check({ key })
          const body = (chk && chk.body) || {}
          if (body.code === 803 && body.cookie) {
            let uid = 0, nickname = '', avatarUrl = ''
            try {
              const acc = await ncm.user_account({ cookie: body.cookie })
              const p = acc && acc.body && acc.body.profile
              if (p && p.userId) { uid = p.userId; nickname = p.nickname || ''; avatarUrl = p.avatarUrl || '' }
            } catch {}
            writeNcmSession({ cookie: body.cookie, uid, nickname, avatarUrl })
            writeJson(response, 200, { ok: true, code: 803, loggedIn: true, uid, nickname, avatarUrl })
            return
          }
          writeJson(response, 200, { ok: true, code: body.code || 0, message: body.message || '' })
          return
        }
        if (sub === '/logout' && request.method === 'POST') {
          writeNcmSession({ cookie: '', uid: 0, nickname: '', avatarUrl: '' })
          writeJson(response, 200, { ok: true })
          return
        }
        if (sub === '/playlists' && request.method === 'GET') {
          const sess = readNcmSession()
          if (!sess.cookie) { writeJson(response, 401, { ok: false, error: 'not logged in' }); return }
          if (!sess.uid) {
            const acc = await ncm.user_account({ cookie: sess.cookie })
            const p = acc && acc.body && acc.body.profile
            if (p && p.userId) { sess.uid = p.userId; sess.nickname = p.nickname || ''; sess.avatarUrl = p.avatarUrl || ''; writeNcmSession(sess) }
          }
          if (!sess.uid) { writeJson(response, 401, { ok: false, error: 'missing uid' }); return }
          const pl = await ncm.user_playlist({ uid: sess.uid, limit: 100, cookie: sess.cookie })
          const raw = (pl && pl.body && pl.body.playlist) || []
          const playlists = raw.map((item) => ({
            id: item.id,
            name: item.name,
            coverImgUrl: item.coverImgUrl || '',
            trackCount: item.trackCount || 0,
            creatorId: item.userId || 0,
            subscribed: !!item.subscribed,
          }))
          writeJson(response, 200, { ok: true, playlists })
          return
        }
        if (sub === '/tracks' && request.method === 'GET') {
          const sess = readNcmSession()
          const id = url.searchParams.get('id') || ''
          if (!sess.cookie) { writeJson(response, 401, { ok: false, error: 'not logged in' }); return }
          if (!id) { writeJson(response, 400, { ok: false, error: 'missing playlist id' }); return }
          const res = await ncm.playlist_track_all({ id, limit: 200, offset: 0, cookie: sess.cookie })
          const songs = (res && res.body && res.body.songs) || []
          const tracks = songs.map((s) => ({
            id: s.id,
            name: s.name || '',
            artist: Array.isArray(s.ar) ? s.ar.map((a) => a.name).filter(Boolean).join(' / ') : '',
            album: (s.al && s.al.name) || '',
            cover: (s.al && s.al.picUrl) || '',
            duration: s.dt || 0,
          }))
          writeJson(response, 200, { ok: true, tracks })
          return
        }
        if (sub === '/song-url' && request.method === 'GET') {
          const sess = readNcmSession()
          const id = url.searchParams.get('id') || ''
          if (!id) { writeJson(response, 400, { ok: false, error: 'missing song id' }); return }
          const res = await ncm.song_url({ id, br: 320000, cookie: sess.cookie || '' })
          const item = res && res.body && res.body.data && res.body.data[0]
          const songUrl = item && item.url ? String(item.url) : ''
          writeJson(response, 200, { ok: true, url: songUrl, type: (item && item.type) || '', time: (item && item.time) || 0 })
          return
        }
        writeJson(response, 404, { ok: false, error: 'not found' })
      } catch (err) {
        writeJson(response, 500, { ok: false, error: String((err && err.message) || err || 'music error') })
      }
    },
  }), 'deep-read-workbench.music')

  /**
   * One plugin-owned prompt section for every agent. The text provider reads
   * `assemble({ scope })`, where the scope is the agent for a model step; the
   * section is disposed with this plugin instead of accumulating one section
   * per agent on every reload.
   */
  const prompt = ctx.get('systemPrompt')
  if (prompt && typeof prompt.section === 'function') {
    ctx.effect(() => prompt.section({
      name: 'deep-read-workbench:spoiler-v2',
      order: 52,
      text: (context) => {
        const scope = context && context.scope
        const id = scope && scope.id
        return promptText(id ? stateFor(id) : undefined)
      },
    }), 'deep-read-workbench.prompt')
    ctx.effect(() => prompt.section({
      name: 'deep-read-workbench:lane',
      order: 53,
      text: (context) => {
        const scope = context && context.scope
        const id = scope && scope.id
        const role = id && roles.get(id)
        if (!role || !ROLE_PROMPTS[role]) return ''
        if (role === 'tech') return ROLE_PROMPTS[role]
        const parts = [ROLE_PROMPTS[role]]
        try {
          if (existsSync(COMPANION_MEMORY_FILE)) {
            const mem = readFileSync(COMPANION_MEMORY_FILE, 'utf8').trim()
            if (mem) parts.push(mem.slice(0, 6000))
          }
          if (existsSync(COMPANION_TRANSCRIPT_FILE)) {
            parts.push(`Full earlier reading transcript path: ${COMPANION_TRANSCRIPT_FILE}`)
          }
          const qs = readQuestions().questions || []
          const openQs = qs.filter((q) => q && q.status !== 'resolved').slice(0, 8)
          if (openQs.length > 0) {
            parts.push([
              '## 读者当前待解的问题本',
              ...openQs.map((q) => `- [${q.status === 'clues' ? '有线索' : q.status === 'shifted' ? '改变了看法' : '未解决'}] 《${q.bookTitle}》：${q.prompt}`),
            ].join('\n'))
          }
        } catch {}
        return parts.join('\n\n')
      },
    }), 'deep-read-workbench.lane')
  }

  ctx.effect(() => ctx.tools.register({
    name: 'book_context',
    description: [
      'Read the user\'s active deep-reading document. Returns the book metadata, the current reading position, and only the chapters already unlocked at that position.',
      'Use it whenever the user asks about the book they are reading. It never returns chapters beyond the current progress; the spoiler-free lock enforces that server-side.',
      'Optionally pass `chapter` (0-based) to fetch one already-unlocked chapter, or omit it for the most recent unlocked chapters within the token budget.',
    ].join(' '),
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        chapter: { type: 'integer', description: '0-based chapter index to read; must be at or before the current progress.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          book: {
            type: 'object',
            additionalProperties: false,
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              name: { type: 'string' },
              kind: { type: 'string' },
              totalChapters: { type: 'integer' },
            },
          },
          progress: {
            type: 'object',
            additionalProperties: false,
            properties: {
              chapterIndex: { type: 'integer' },
              chapterTitle: { type: 'string' },
              percent: { type: 'integer' },
              spoiler: { type: 'boolean' },
              totalChapters: { type: 'integer' },
            },
          },
          chapters: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                index: { type: 'integer' },
                title: { type: 'string' },
                text: { type: 'string' },
              },
            },
          },
          notes: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string' },
                chapterIndex: { type: 'integer' },
                color: { type: 'string' },
                text: { type: 'string' },
                note: { type: 'string' },
              },
            },
          },
          note: { type: 'string' },
        },
      },
      render(_args, value) {
        if (!value || !value.book) {
          return [{ type: 'text', text: value && value.note ? value.note : 'No active reading document.' }]
        }
        const head = `《${value.book.title || value.book.name}》 ${value.progress.chapterIndex + 1}/${value.book.totalChapters} (${value.progress.percent}%)${value.progress.spoiler ? ' · spoiler-free lock on' : ' · lock off'}`
        const body = value.chapters.map((chapter) => `\n### Chapter ${chapter.index + 1}${chapter.title ? ' · ' + chapter.title : ''}\n${chapter.text}`).join('\n')
        const notes = (value.notes || []).length > 0
          ? '\n\n### Reader notes up to this position\n' + value.notes.map((note) => `- [${note.id || 'no-id'}] (chapter ${note.chapterIndex + 1}${note.color ? ', ' + note.color : ''}) ${note.text ? '“' + note.text.slice(0, 180) + '” — ' : ''}${note.note}`).join('\n')
          : ''
        return [{ type: 'text', text: `${head}\n${value.note}${body}${notes}` }]
      },
    },
    execute(args, exec) {
      const sessionId = exec.agent && exec.agent.id
      const state = sessionId ? stateFor(sessionId) : undefined
      if (!state) {
        return {
          chapters: [],
          note: 'No active reading document is published for this session. Ask the user to open a book in the deep reading workbench first.',
        }
      }
      const wanted = args && typeof args.chapter === 'number' ? Math.max(0, Math.trunc(args.chapter)) : undefined
      const chapters = collectContext(state, wanted)
      const note = state.chapters.size === 0
        ? 'The reader has not published any unlocked chapter text yet. Use the text the user pasted, and ask for the relevant passage.'
        : `Only chapters 0–${state.chapterIndex} are unlocked. Content beyond chapter ${state.chapterIndex} is deliberately unavailable.`
      return {
        book: { ...state.book },
        progress: {
          chapterIndex: state.chapterIndex,
          chapterTitle: state.chapterTitle,
          percent: state.percent,
          spoiler: state.spoiler,
          totalChapters: state.book.totalChapters,
        },
        chapters,
        notes: state.notes,
        note,
      }
    },
  }), 'deep-read-workbench.tool')

  ctx.effect(() => ctx.tools.register({
    name: 'book_annotate',
    description: [
      'Save a highlight or note change into the reader. Use action `update` with a highlight id returned by `book_context` to revise its note or color; use action `add` to create a new thought card when there is no existing highlight to edit.',
      'The change is queued for the open reader lane and appears there within a moment. Never use it in the 技术更新 lane.',
    ].join(' '),
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['add', 'update'] },
        highlightId: { type: 'string', description: 'Existing highlight id from book_context notes; required for update.' },
        quote: { type: 'string', description: 'Passage text for a new thought card; optional for update.' },
        note: { type: 'string', description: 'The note text to save.' },
        color: { type: 'string', enum: ['amber', 'emerald', 'sky', 'rose'] },
        chapter: { type: 'integer', description: '0-based chapter; defaults to the current position and may not exceed it.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean' },
          queued: { type: 'boolean' },
          action: { type: 'string' },
          note: { type: 'string' },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: value && value.note ? value.note : 'No annotation change was queued.' }]
      },
    },
    async execute(args, exec) {
      const sessionId = exec.agent && exec.agent.id
      const state = sessionId ? stateFor(sessionId) : undefined
      if (!state || !state.book) {
        return { ok: false, queued: false, note: 'No active reading document. Open the book in a reading lane first.' }
      }
      const action = args && (args.action === 'update' ? 'update' : args.action === 'add' ? 'add' : '')
      if (!action) return { ok: false, queued: false, note: 'action must be add or update.' }
      const highlightId = asString(args.highlightId, 160)
      if (action === 'update') {
        if (!highlightId) return { ok: false, queued: false, note: 'update needs a highlightId from book_context.' }
        if (!state.notes.some((row) => row.id === highlightId)) {
          return { ok: false, queued: false, note: `Highlight ${highlightId} is not in the unlocked notes; call book_context again for a valid id.` }
        }
      }
      const chapter = args && Number.isInteger(args.chapter) ? Math.trunc(args.chapter) : state.chapterIndex
      if (chapter < 0 || chapter > state.chapterIndex) {
        return { ok: false, queued: false, note: `Chapter ${chapter + 1} is beyond the reader's current position; only chapters up to ${state.chapterIndex + 1} are unlocked.` }
      }
      const color = ['amber', 'emerald', 'sky', 'rose'].includes(args && args.color) ? args.color : 'amber'
      const op = {
        id: `annotate-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        bookId: state.book.id,
        action,
        highlightId,
        text: asString(args && args.quote, 4000),
        note: asString(args && args.note, 4000),
        color,
        chapterIndex: chapter,
        chapterTitle: state.chapterTitle,
        createdAt: Date.now(),
      }
      const queue = pendingOps.get(sessionId) || []
      queue.push(op)
      pendingOps.set(sessionId, queue.slice(-20))
      return {
        ok: true,
        queued: true,
        action,
        note: action === 'update'
          ? 'Queued the highlight update; it will appear in the reader in a moment.'
          : 'Queued a new thought card; it will appear in the reader notes in a moment.',
      }
    },
  }), 'deep-read-workbench.annotate')

  ctx.effect(() => ctx.tools.guard((exec) => {
    const sessionId = exec.agent && exec.agent.id
    const state = sessionId ? stateFor(sessionId) : undefined
    if (!state || !state.book || !state.spoiler) return undefined
    if (!['read', 'grep', 'glob', 'bash', 'pwsh', 'office_convert', 'read_image'].includes(exec.name)) return undefined
    const names = [state.book.name, state.book.title].filter(Boolean)
    let hay = ''
    try { hay = JSON.stringify(exec.arguments ?? '') } catch { hay = String(exec.arguments ?? '') }
    const hit = names.find((name) => name.length > 3 && hay.includes(name))
    if (!hit) return undefined
    return {
      reason: `Spoiler-free lock: “${hit}” is the book currently being read. Direct file access is blocked. Use the book_context tool, which only exposes chapters up to the current progress.`,
      info: { name: 'book_context', code: 'SPOILER_LOCKED' },
    }
  }), 'deep-read-workbench.guard')
}
