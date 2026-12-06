# Deep reading workbench

A deep-reading and thinking workbench for the DeepSeek Harness right sidebar, built on the reading model of the community `dsh-side-reader` plugin.

## What it does

- **Read** PDF, EPUB, Markdown, TXT, XLSX and CSV in the right sidebar.
- **Two reading modes** for PDF and EPUB: paged and smooth scroll; the choice and position are remembered per book.
- **Remembered progress**: `currentChapterIndex`, chapter title, page, scroll ratio, EPUB CFI and percentage for every book.
- **Four-colour highlights and notes** on PDF and EPUB: inspiration amber, resonance green, concept blue, challenge rose. Highlights render back onto the page when the book is reopened, and clicking one reopens its thought.
- **Selection toolbar**: pick a colour, write a thought, or send the passage plus your thought and progress to the main chat.
- **Spoiler-free companion lock** (on by default): the browser publishes only chapters up to the current reading position, and the host exposes those through a `book_context` tool. Later chapters never reach the host, and a guard blocks direct file reads of the book while the lock is on.
- **Shelf and cards**: every imported book as a card with progress, highlight count and a per-book filter for all highlights and thoughts.
- **Reader skins and a reader-left layout**: four reader skins (follow the app, paper, sepia, ink) and a one-click layout that puts the reader on the left and the chat on the right while the reader is open.
- **Immersive reading**: a maximize control hides the app columns, the reader tab strip and the reader toolbar, and requests browser fullscreen, leaving only the page; Esc or the top-right pill returns.
- **Four-lane reading workspace**: the sidebar-foot **Reading workspace** entry opens 开卷 / 标记 / Note / 技术更新 as four independent Sessions, each with its own chat history and a lane-specific system prompt; the first three share the active reading progress, and the tech lane maintains this plugin.
- **Cross-book thought links**: when a note is saved, other books' highlights are searched locally for thematic resonance and suggested as links; links are persisted and jump straight to the other passage.

## Install

Install this directory as a bundle from **Plugins → Add plugin** (or `install_bundle`). After installation, open **Deep read** from the right sidebar guide.

A longer Chinese guide lives in `docs/DETAIL.md`; the Plugin Manager detail page uses this README.

## Privacy

Book files and reading state stay in the browser (IndexedDB `deepread`). The host receives only the book title, your current position and the plain text of chapters you have already reached, in memory, so the spoiler lock can gate the model context.

## Licence

MIT. This package is a fork of `dsh-side-reader` by zhaokaiqiang and keeps its third-party notices (PDF.js, EPUB.js, JSZip, SheetJS, marked/DOMPurify/highlight.js, Lucide).
