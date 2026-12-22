import type { Note } from '../types'

// A selection is what the terminal drew and a message is markdown, so both are
// reduced to bare words before comparing.
const plain = (text: string) =>
  text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*•●⏺]\s+/gm, '')
    .replace(/[*_`#>|│]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

const splitBlocks = (markdown: string) => {
  const blocks: string[][] = [[]]
  let inFence = false
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    if (line.trim() === '' && !inFence) blocks.push([])
    else blocks[blocks.length - 1]!.push(line)
  }
  return blocks.map(lines => lines.join('\n')).filter(Boolean)
}

const bestBlock = (blocks: string[], quote: string) => {
  const quoted = quote.split('\n').map(plain).filter(Boolean)
  const scores = blocks.map(block => {
    const words = plain(block)
    return quoted.filter(line => words.includes(line)).length
  })
  const best = Math.max(0, ...scores)
  return best === 0 ? -1 : scores.indexOf(best)
}

// Cuts a message after every block that has comments: each part is markdown and
// the comments drawn below it.
export const placeNotes = (markdown: string, notes: Note[]) => {
  const blocks = splitBlocks(markdown)
  const placed = notes.map(note => ({ note, at: bestBlock(blocks, note.quote.text) }))
  const parts: { text: string; notes: Note[] }[] = []
  let start = 0
  blocks.forEach((_, i) => {
    const here = placed.filter(({ at }) => at === i).map(({ note }) => note)
    if (here.length === 0 && i < blocks.length - 1) return
    parts.push({ text: blocks.slice(start, i + 1).join('\n\n'), notes: here })
    start = i + 1
  })
  return parts
}

const request = ({ tag, comment }: Note) => {
  if (!tag) return comment
  const verb = tag === 'fix' ? 'Fix' : 'Explain'
  return comment ? `${verb}: ${comment}` : `${verb} this.`
}

export const toPrompt = (notes: Note[]) =>
  [
    'My comments on your messages in this session:',
    ...notes.map((note, i) => {
      const quoted = note.quote.text.split('\n').map(line => `> ${line}`).join('\n')
      return `${i + 1}.\n${quoted}\n\n${request(note)}`
    }),
  ].join('\n\n')
