// The stored page format (Tiptap/ProseMirror JSON) and its read-only renderer.
// Content comes from any signed-in user, so nothing here trusts its shape.
import { Fragment, type ReactNode } from 'react'

export interface DocNode {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: DocNode[]
}

const children = (node: DocNode): DocNode[] => (Array.isArray(node.content) ? node.content.filter(Boolean) : [])
const textOf = (node: DocNode): string => (typeof node.text === 'string' ? node.text : '')

/** Plain text, one line per block. */
export function toText(node: DocNode): string {
  if (node.type === 'text') return textOf(node)
  if (node.type === 'paragraph' || node.type === 'heading') return children(node).map(toText).join('')
  return children(node).map(toText).filter(Boolean).join('\n')
}

export const sectionId = (index: number) => `s-${index}`

/** Top-level headings, for the table of contents. */
export function headings(doc: DocNode) {
  return children(doc).flatMap((node, index) =>
    node.type === 'heading' ? [{ id: sectionId(index), text: toText(node), sub: node.attrs?.level === 3 }] : [],
  )
}

export function safeHref(href: unknown): string | undefined {
  return typeof href === 'string' && /^(https?:|mailto:|\/(?![/\\])|#)/i.test(href) ? href : undefined
}

function renderText(node: DocNode, key: number) {
  let out: ReactNode = textOf(node)
  for (const mark of Array.isArray(node.marks) ? node.marks : []) {
    if (mark?.type === 'bold') out = <strong>{out}</strong>
    else if (mark?.type === 'italic') out = <em>{out}</em>
    else if (mark?.type === 'underline') out = <u>{out}</u>
    else if (mark?.type === 'superscript') out = <sup>{out}</sup>
    else if (mark?.type === 'subscript') out = <sub>{out}</sub>
    else if (mark?.type === 'link') {
      const href = safeHref(mark.attrs?.href)
      if (href) out = <a href={href} rel="noopener noreferrer nofollow ugc">{out}</a>
    }
  }
  return <Fragment key={key}>{out}</Fragment>
}

function renderNode(node: DocNode, key: number, id?: string): ReactNode {
  if (node.type === 'text') return renderText(node, key)
  const inner = children(node).map((child, index) => renderNode(child, index))
  switch (node.type) {
    case 'paragraph':
      return <p key={key}>{inner.length ? inner : <br />}</p>
    case 'heading': {
      const Tag = node.attrs?.level === 3 ? 'h3' : 'h2'
      return <Tag key={key} id={id}>{inner}</Tag>
    }
    case 'bulletList':
      return <ul key={key}>{inner}</ul>
    case 'orderedList':
      return <ol key={key} start={typeof node.attrs?.start === 'number' ? node.attrs.start : 1}>{inner}</ol>
    case 'listItem':
      return <li key={key}>{inner}</li>
    case 'blockquote':
      return <blockquote key={key}>{inner}</blockquote>
    case 'horizontalRule':
      return <hr key={key} />
    case 'hardBreak':
      return <br key={key} />
    default:
      return <Fragment key={key}>{inner}</Fragment>
  }
}

export function DocView({ doc }: { doc: DocNode }) {
  return <div className="doc">{children(doc).map((node, index) => renderNode(node, index, sectionId(index)))}</div>
}
