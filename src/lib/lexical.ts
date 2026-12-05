import type { LexicalNode, RichTextValue } from './types'

/** Plain text of a rich text value: used for descriptions and word counts. */
export const toPlainText = (value: RichTextValue): string => {
  const walk = (node: LexicalNode): string => {
    if (node.type === 'text') return node.text ?? ''
    if (node.type === 'linebreak') return ' '
    const inner = (node.children ?? []).map(walk).join('')
    return ['paragraph', 'heading', 'listitem', 'quote', 'tablecell'].includes(node.type) ? `${inner} ` : inner
  }
  return value?.root ? walk(value.root).replace(/\s+/g, ' ').trim() : ''
}

export const truncate = (text: string, max = 160): string => {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,.;:–-]+$/, '')}…`
}
