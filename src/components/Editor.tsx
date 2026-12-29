import { type Editor as TiptapEditor, EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import type { DocNode } from '../doc'
import { safeHref } from '../doc'

const extensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    strike: false,
    link: { openOnClick: false, defaultProtocol: 'https' },
  }),
]

function setLink(editor: TiptapEditor) {
  const current = editor.getAttributes('link').href as string | undefined
  const input = window.prompt('Link URL (empty to remove)', current ?? 'https://')
  if (input === null) return
  const chain = editor.chain().focus().extendMarkRange('link')
  const url = input.trim()
  if (!url || url === 'https://') {
    chain.unsetLink().run()
    return
  }
  const href = safeHref(url) ?? safeHref(`https://${url}`)!
  // With nothing selected there is no text to link, so insert the address itself.
  if (editor.state.selection.empty && !current) {
    chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href } }] }).run()
  } else {
    chain.setLink({ href }).run()
  }
}

function Toolbar({ editor }: { editor: TiptapEditor }) {
  const active = useEditorState({
    editor,
    selector: () => ({
      style: editor.isActive('heading', { level: 2 }) ? '2' : editor.isActive('heading', { level: 3 }) ? '3' : '0',
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      link: editor.isActive('link'),
      bullet: editor.isActive('bulletList'),
      ordered: editor.isActive('orderedList'),
      quote: editor.isActive('blockquote'),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  })

  const chain = () => editor.chain().focus()
  const button = (icon: string, label: string, run: () => void, pressed?: boolean, disabled?: boolean) => (
    <button
      type="button"
      className={`btn btn-sm btn-outline-primary${pressed ? ' active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      // Keeps the text selection while clicking.
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
    >
      <i className={`bi bi-${icon}`} />
    </button>
  )

  return (
    <div className="toolbar d-flex flex-wrap gap-1 p-2" role="toolbar" aria-label="Formatting">
      {button('arrow-counterclockwise', 'Undo', () => chain().undo().run(), undefined, !active.canUndo)}
      {button('arrow-clockwise', 'Redo', () => chain().redo().run(), undefined, !active.canRedo)}
      <select
        className="form-select form-select-sm w-auto"
        aria-label="Text style"
        value={active.style}
        onChange={(event) => {
          const level = Number(event.target.value)
          if (level === 0) chain().setParagraph().run()
          else chain().setHeading({ level: level as 2 | 3 }).run()
        }}
      >
        <option value="0">Normal text</option>
        <option value="2">Heading</option>
        <option value="3">Subheading</option>
      </select>
      {button('type-bold', 'Bold', () => chain().toggleBold().run(), active.bold)}
      {button('type-italic', 'Italic', () => chain().toggleItalic().run(), active.italic)}
      {button('type-underline', 'Underline', () => chain().toggleUnderline().run(), active.underline)}
      {button('link-45deg', 'Link', () => setLink(editor), active.link)}
      {button('list-ul', 'Bulleted list', () => chain().toggleBulletList().run(), active.bullet)}
      {button('list-ol', 'Numbered list', () => chain().toggleOrderedList().run(), active.ordered)}
      {button('quote', 'Quote', () => chain().toggleBlockquote().run(), active.quote)}
    </div>
  )
}

export function Editor({ initial, onChange }: { initial: DocNode; onChange: (content: DocNode) => void }) {
  const editor = useEditor({
    extensions,
    content: initial,
    editorProps: { attributes: { class: 'doc', 'aria-label': 'Guide text', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as DocNode),
  })

  return (
    <div className="sheet">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}
