import type { Note } from '../types'

// Catppuccin Mocha
export const COLOR = {
  mauve: '#cba6f7',
  peach: '#fab387',
  blue: '#89b4fa',
  green: '#a6e3a1',
  red: '#f38ba8',
  text: '#cdd6f4',
  muted: '#a6adc8',
  border: '#585b70',
} as const

// Drawn only by a Nerd Font; other fonts show an empty box.
const NERD_FONT = {
  comment: '\uf075',
  fix: '\uf0ad',
  explain: '\uf0eb',
  show: '\uf06e',
  edit: '\uf040',
  delete: '\uf1f8',
  send: '\uf1d8',
  sent: '\uf00c',
  add: '\uf067',
  copy: '\uf0c5',
  clear: '\uf12d',
  cancel: '\uf00d',
}

export type Icons = typeof NERD_FONT

const STANDARD: Icons = {
  comment: '💬',
  fix: '🔧',
  explain: '💡',
  show: '→',
  edit: '✎',
  delete: '×',
  send: '↑',
  sent: '✓',
  add: '+',
  copy: '≡',
  clear: '×',
  cancel: '×',
}

export const iconsOf = (setting: unknown) => (setting === 'standard' ? STANDARD : NERD_FONT)

const TAG_COLOR = { fix: COLOR.peach, explain: COLOR.blue } as const

export const lookOf = ({ tag }: Pick<Note, 'tag'>, icons: Icons) =>
  tag
    ? { icon: icons[tag], color: TAG_COLOR[tag], name: tag }
    : { icon: icons.comment, color: COLOR.mauve, name: 'comment' }
