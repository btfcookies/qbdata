// Turns saved NAQT "You Gotta Know" pages into SQL for read-only guides.
//
//   naqt/<category>/*.html  ->  naqt/import.sql
//
// NAQT's notice on each article allows distribution only unchanged, with that notice, and forbids feeding the
// article to AI tools. So the text is converted mechanically, checked to be identical, and never printed.
// `--outline` prints a page's element tree (tags, classes, text lengths; no text) for debugging the conversion.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'parse5'
import { CATEGORIES } from '../src/taxonomy.ts'

const ROOT = 'naqt'
const OUTPUT = join(ROOT, 'import.sql')
const LEVEL = 'high-school'
const INDEX_URL = 'https://www.naqt.com/you-gotta-know/'

// Page furniture, not article text.
const SKIP = new Set(['script', 'style', 'noscript', 'template', 'nav', 'aside', 'footer', 'form', 'button', 'svg'])
// Parts of an article the guide format cannot hold. Dropping one would change the article.
const UNSUPPORTED = new Set(['table', 'img', 'picture', 'figure', 'video', 'audio', 'iframe', 'object', 'math', 'pre'])
const BLOCK = new Set([
  'address', 'article', 'blockquote', 'body', 'center', 'dd', 'details', 'div', 'dl', 'dt', 'h1', 'h2', 'h3', 'h4',
  'h5', 'h6', 'header', 'hr', 'li', 'main', 'ol', 'p', 'section', 'summary', 'ul',
])
const MARKS = { b: 'bold', strong: 'bold', i: 'italic', em: 'italic', cite: 'italic', u: 'underline', sup: 'superscript', sub: 'subscript' }

const childNodes = (node) => node.childNodes ?? []
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value
const isSkipped = (node) => SKIP.has(node.tagName) || /\bbreadcrumb/i.test(attr(node, 'class') ?? '')
const collapse = (text) => text.replace(/[\t\n\f\r ]+/g, ' ')

const rawText = (node) => (node.nodeName === '#text' ? node.value : childNodes(node).map(rawText).join(''))

/** Article text of a node: what the converted guide has to contain. */
function sourceText(node) {
  if (node.nodeName === '#text') return node.value
  if (node.nodeName === '#comment' || isSkipped(node)) return ''
  return childNodes(node).map(sourceText).join('')
}

const docText = (node) => node.text ?? (node.content ?? []).map(docText).join('')

function* elements(node) {
  for (const child of childNodes(node)) {
    if (!child.tagName) continue
    yield child
    yield* elements(child)
  }
}

const ancestors = (node) => {
  const chain = []
  for (let at = node; at; at = at.parentNode) chain.push(at)
  return chain
}

/** The article: everything after the title, within the element that also holds the appropriate-use notice. */
function locate(document) {
  const all = [...elements(document)]
  const heading = all.find((el) => el.tagName === 'h1' && collapse(rawText(el)).trim().startsWith('You Gotta Know'))
  if (!heading) throw new Error('no "You Gotta Know" heading; is this an article page?')

  const holdsNotice = (el) => /appropriate-use\s+paragraph/.test(rawText(el))
  const notice = all.find((el) => !SKIP.has(el.tagName) && holdsNotice(el) && !childNodes(el).some((c) => c.tagName && holdsNotice(c)))
  if (!notice) throw new Error('no appropriate-use notice; NAQT only permits copies that keep it')

  const above = new Set(ancestors(heading))
  const container = ancestors(notice).find((node) => above.has(node))
  const body = []
  for (let at = heading; at !== container; at = at.parentNode) {
    const siblings = at.parentNode.childNodes
    body.push(...siblings.slice(siblings.indexOf(at) + 1))
  }
  if (!body.some((node) => ancestors(notice).includes(node))) throw new Error('the notice is above the title')
  return { title: collapse(rawText(heading)).trim(), body }
}

/** Collapses whitespace across text runs and trims the ends of a block, as a browser would. */
function tidy(runs) {
  const out = []
  let spaceAllowed = false
  for (const run of runs) {
    if (run.type === 'hardBreak') {
      trimEnd(out)
      out.push(run)
      spaceAllowed = false
      continue
    }
    let text = collapse(run.text)
    if (!spaceAllowed) text = text.replace(/^ /, '')
    if (!text) continue
    out.push({ ...run, text })
    spaceAllowed = !text.endsWith(' ')
  }
  trimEnd(out)
  return out
}

function trimEnd(runs) {
  const last = runs.at(-1)
  if (last?.type !== 'text') return
  last.text = last.text.replace(/ $/, '')
  if (!last.text) runs.pop()
}

function href(value, base) {
  try {
    const url = new URL(value, base)
    return /^(https?|mailto):$/.test(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

function toBlocks(nodes, base) {
  const blocks = []
  let runs = []
  const flush = (type = 'paragraph', attrs) => {
    const content = tidy(runs)
    runs = []
    if (content.length) blocks.push({ type, ...(attrs && { attrs }), content })
  }

  const visit = (node, marks) => {
    if (node.nodeName === '#text') {
      runs.push({ type: 'text', text: node.value, ...(marks.length && { marks }) })
      return
    }
    const tag = node.tagName
    if (!tag || isSkipped(node)) return
    if (UNSUPPORTED.has(tag)) throw new Error(`contains <${tag}>, which guides cannot show`)
    if (tag === 'br') {
      runs.push({ type: 'hardBreak' })
      return
    }
    if (!BLOCK.has(tag)) {
      let inner = marks
      const link = tag === 'a' && attr(node, 'href') && href(attr(node, 'href'), base)
      if (link) inner = [...marks, { type: 'link', attrs: { href: link } }]
      else if (MARKS[tag] && !marks.some((mark) => mark.type === MARKS[tag])) inner = [...marks, { type: MARKS[tag] }]
      for (const child of childNodes(node)) visit(child, inner)
      return
    }

    flush()
    if (tag === 'ul' || tag === 'ol') {
      const items = childNodes(node).filter((child) => child.tagName || rawText(child).trim())
      if (items.some((child) => child.tagName !== 'li')) throw new Error(`<${tag}> holds something other than list items`)
      const start = Number(attr(node, 'start') ?? 1)
      blocks.push({
        type: tag === 'ul' ? 'bulletList' : 'orderedList',
        ...(start !== 1 && { attrs: { start } }),
        content: items.map((item) => ({ type: 'listItem', content: toBlocks(childNodes(item), base) })),
      })
    } else if (tag === 'blockquote') {
      blocks.push({ type: 'blockquote', content: toBlocks(childNodes(node), base) })
    } else if (tag === 'hr') {
      blocks.push({ type: 'horizontalRule' })
    } else {
      for (const child of childNodes(node)) visit(child, marks)
      if (/^h[1-6]$/.test(tag)) flush('heading', { level: tag < 'h3' ? 2 : 3 })
      else flush()
    }
  }

  for (const node of nodes) visit(node, [])
  flush()
  return blocks
}

/** The page's own address, so the credit can link to it. */
function sourceUrl(document, html) {
  const all = [...elements(document)]
  const canonical = all.find((el) => el.tagName === 'link' && attr(el, 'rel') === 'canonical')
  const og = all.find((el) => el.tagName === 'meta' && attr(el, 'property') === 'og:url')
  const saved = html.match(/<!-- saved from url=\(\d+\)(\S+) -->/)
  for (const candidate of [canonical && attr(canonical, 'href'), og && attr(og, 'content'), saved?.[1]]) {
    const url = candidate && href(candidate, INDEX_URL)
    if (url && /^https:\/\/(www\.)?naqt\.com\/you-gotta-know\/./.test(url)) return url
  }
  return INDEX_URL
}

export function convert(html) {
  const document = parse(html)
  const { title, body } = locate(document)
  const url = sourceUrl(document, html)
  const content = { type: 'doc', content: toBlocks(body, url) }

  const squash = (text) => text.replace(/[\t\n\f\r ]+/g, '')
  if (squash(docText(content)) !== squash(body.map(sourceText).join(''))) {
    throw new Error('converted text differs from the page')
  }
  if (title.length > 150) throw new Error('title is longer than 150 characters')
  return { title, url, content }
}

export function outline(html) {
  const lines = []
  const walk = (node, depth) => {
    for (const child of childNodes(node)) {
      if (!child.tagName) continue
      const own = childNodes(child).reduce((n, c) => n + (c.nodeName === '#text' ? c.value.trim().length : 0), 0)
      const classes = (attr(child, 'class') ?? '').trim().replace(/\s+/g, '.')
      lines.push(`${'  '.repeat(depth)}${child.tagName}${classes && `.${classes}`}${own ? ` (${own})` : ''}`)
      walk(child, depth + 1)
    }
  }
  walk(parse(html), 0)
  return lines.join('\n')
}

const literal = (value) => `'${value.replaceAll("'", "''")}'`

export function toSql(guides) {
  const statements = guides.map(({ title, category, url, content }) => {
    const json = literal(JSON.stringify(content))
    return `do $naqt$
declare
  v_slug text;
begin
  if not exists (select 1 from public.guides where title = ${literal(title)} and source_url is not null) then
    v_slug := public.create_guide(${literal(title)}, '${LEVEL}', '${category}',
      ${json}::jsonb, 'Imported from NAQT You Gotta Know', null);
    update public.guides set source_url = ${literal(url)} where slug = v_slug;
  end if;
end $naqt$;`
  })
  return `-- Generated by scripts/import-naqt.js. Articles © National Academic Quiz Tournaments, LLC.
begin;

${statements.join('\n\n')}

commit;
`
}

function pages() {
  const entries = readdirSync(ROOT, { recursive: true }).filter((path) => /\.html?$/i.test(path))
  return entries.sort().map((path) => {
    const [category, file, ...rest] = path.split('/')
    if (!file || rest.length || !Object.hasOwn(CATEGORIES, category)) {
      throw new Error(`${ROOT}/${path}: put pages in ${ROOT}/<category>/, one of: ${Object.keys(CATEGORIES).join(', ')}`)
    }
    return { category, path: join(ROOT, path) }
  })
}

function main() {
  const [flag, file] = process.argv.slice(2)
  if (flag === '--outline') return console.log(outline(readFileSync(file, 'utf8')))

  const found = pages()
  if (!found.length) throw new Error(`No .html files in ${ROOT}/<category>/.`)
  const guides = []
  let failed = 0
  for (const { category, path } of found) {
    try {
      guides.push({ category, ...convert(readFileSync(path, 'utf8')) })
      const { title, url } = guides.at(-1)
      console.log(`ok    ${path}: ${title}${url === INDEX_URL ? ' (no page address found; credit links to the index)' : ''}`)
    } catch (error) {
      failed++
      console.error(`FAIL  ${path}: ${error.message}`)
    }
  }
  if (failed) throw new Error(`${failed} of ${found.length} pages failed; nothing written.`)
  writeFileSync(OUTPUT, toSql(guides))
  console.log(`\nWrote ${OUTPUT} with ${guides.length} guides.`)
}

if (import.meta.main) {
  try {
    main()
  } catch (error) {
    console.error(error.code === 'ENOENT' ? `No ${error.path} here.` : error.message)
    process.exitCode = 1
  }
}
