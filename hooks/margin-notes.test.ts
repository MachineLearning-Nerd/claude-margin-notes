import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { placeNotes } from './place'
import { register } from './register'

const PANE = {
  plugin: 'margin-notes',
  surface: 'terminal',
  component: 'Pane',
  requestId: 'margin-notes',
  props: {
    title: 'Comments',
    isFocused: true,
    bodyColumns: 48,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

type Pane = {
  find: (query: { type: 'Input' }) => Promise<{ key?: string } | undefined>
  input: (input: { key: string; text: string; kind?: 'change' | 'submit' }) => Promise<unknown>
}
const fieldKey = async (pane: Pane) => (await pane.find({ type: 'Input' }))?.key ?? 'no field'
const type = async (pane: Pane, text: string, kind: 'change' | 'submit' = 'submit') =>
  pane.input({ key: await fieldKey(pane), text, kind })

const note = (id: number, text: string, comment: string) => ({ id, quote: { text }, comment })

test('a comment is added, edited and sent', async ($, on) => {
  const sent: string[] = []
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))
  on('prompt.submit', ($, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /No comments yet/ })).toBeDefined()
  await ui.press({ key: 'annotate' })
  await type(ui, 'No globals')
  await ui.press({ key: 'edit:1' })
  await type(ui, 'Pass it in')
  await ui.press({ key: 'send' })

  expect(sent).toHaveLength(1)
  expect(sent[0]).toContain('> Use a global cache\n\nPass it in')
  expect(await ui.find({ key: 'send' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: / 1 sent$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Pass it in$/ })).toBeDefined()
  expect(await ui.find({ key: 'show:1' })).toBeDefined()
  expect(await ui.find({ key: 'edit:1' })).toBeUndefined()
})

// Claude Code only draws the pane in a narrow window if it opens before the key is
// answered. The test kit can't press a prompt key, so this calls the hook itself.
test('pressing a opens the pane before the key is answered', async () => {
  type KeyHook = ($: unknown, e: { key: string }, next: () => Promise<unknown>) => Promise<unknown>
  const hooks: Record<string, KeyHook> = {}
  const on = (event: string, matcher: { key?: string }, hook: KeyHook) => {
    if (event === 'ui.key') hooks[matcher.key ?? ''] = hook
  }
  register(on as unknown as On, {})

  let isOpened = false
  const state = new Map<string, { value: unknown; version: number }>()
  const $ = {
    clock: { every: () => ({ cancel: () => undefined }) },
    prompt: { read: async () => ({ text: '', cursor: 0 }) },
    state: {
      get: async ({ key }: { key: string }) => state.get(key) ?? { value: undefined, version: 0 },
      set: async ({ key }: { key: string }, value: unknown) => {
        state.set(key, { value, version: 1 })
        return { isSet: true, version: 1 }
      },
    },
    ui: {
      selection: async () => ({ text: 'Use a global cache', requestId: 'r1' }),
      open: async () => {
        isOpened = true
        return { isPlaced: true }
      },
      focus: async () => ({}),
    },
  }

  expect(await hooks.a?.($, { key: 'a' }, async () => 'passed on')).toEqual({})
  expect(isOpened).toBe(true)
})

test('clearing sent comments keeps the ones still to send', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))
  on('prompt.submit', ($, e) => ({ text: e.text }))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await type(ui, 'already sent')
  await ui.press({ key: 'send' })
  await ui.press({ key: 'annotate' })
  await type(ui, 'still to send')
  await ui.press({ key: 'clear-sent' })

  expect(await ui.find({ type: 'Text', text: /^already sent$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^still to send$/ })).toBeDefined()
  expect(await ui.find({ key: 'clear-sent' })).toBeUndefined()
})

test('standard icons need no Nerd Font', { options: { icons: 'standard' } }, async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await ui.press({ key: 'fix' })

  expect(await ui.find({ type: 'Text', text: /^🔧 fix$/ })).toBeDefined()
  expect(await ui.find({ text: /[\ue000-\uf8ff]/ })).toBeUndefined()
})

test('a comment on a diff shows under it, and stays there as sent', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'const a = 1', requestId: 'tool-1' } }))
  on('prompt.submit', ($, e) => ({ text: e.text }))

  const pane = await $.ui.mount(PANE)
  await pane.press({ key: 'annotate' })
  await type(pane, 'use let')
  const mountResult = (requestId: string) =>
    $.ui.mount({
      plugin: 'margin-notes',
      surface: 'terminal',
      component: 'ToolResult',
      requestId,
      props: { tool_use_id: requestId, tool: 'Bash', output: {}, isErrored: false },
    })

  const before = await mountResult('tool-1')
  expect(await before.find({ type: 'Text', text: /comment use let/ })).toBeDefined()
  expect(await before.find({ type: 'Text', text: /sent/ })).toBeUndefined()
  await before.unmount()
  await pane.press({ key: 'send' })
  const after = await mountResult('tool-1')
  expect(await after.find({ type: 'Text', text: /comment .*sent use let/ })).toBeDefined()
  expect(await pane.find({ key: 'send' })).toBeUndefined()
})

test('editing one comment keeps another that is half typed', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await type(ui, 'first')
  await ui.press({ key: 'annotate' })
  await type(ui, 'half typed', 'change')
  await ui.press({ key: 'edit:1' })
  await type(ui, 'first, edited')

  expect(await ui.find({ type: 'Text', text: /^first, edited$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^half typed$/ })).toBeDefined()
})

// Claude Code keeps a field's typed text under its key, so a reused key would
// open the next comment with the previous one's text.
test('every opened comment gets a fresh field', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))

  const ui = await $.ui.mount(PANE)
  const keys: string[] = []
  await ui.press({ key: 'annotate' })
  keys.push(await fieldKey(ui))
  await ui.press({ key: 'explain' })
  await ui.press({ key: 'edit:1' })
  keys.push(await fieldKey(ui))
  await ui.press({ key: 'cancel' })
  await ui.press({ key: 'edit:1' })
  keys.push(await fieldKey(ui))
  await ui.press({ key: 'cancel' })
  await ui.press({ key: 'annotate' })
  keys.push(await fieldKey(ui))

  expect(new Set(keys).size).toBe(4)
})

test('comments come back when the prompt is refused', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))
  on('prompt.submit', () => ({ drop: 'blocked' }))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await type(ui, 'No globals')
  await ui.press({ key: 'send' })

  expect((await ui.find({ key: 'send' }))?.text).toContain('Send 1')
})

test('a double click on a tag saves one comment', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await Promise.allSettled([ui.press({ key: 'fix' }), ui.press({ key: 'fix' })])

  expect((await ui.find({ key: 'send' }))?.text).toContain('Send 1')
})

test('a comment left open by an older version does not break the pane', async ($, on) => {
  on('state.get', ($, e, next) =>
    e.key === 'draft' ? { value: { value: { quote: { text: 'old' } }, version: 1 } } : next(e),
  )

  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /No comments yet/ })).toBeDefined()
})

test('a tag saves with or without a comment, and an edit keeps it', async ($, on) => {
  const sent: string[] = []
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.selection', () => ({ value: { text: 'Use a global cache', requestId: 'r1' } }))
  on('prompt.submit', ($, e) => {
    sent.push(e.text)
    return { text: e.text }
  })

  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'annotate' })
  await ui.press({ key: 'explain' })
  await ui.press({ key: 'annotate' })
  await type(ui, 'per tenant', 'change')
  await ui.press({ key: 'fix' })
  await ui.press({ key: 'edit:2' })
  await type(ui, 'per customer')
  await ui.press({ key: 'send' })

  expect(sent[0]).toContain('Explain this.')
  expect(sent[0]).toContain('Fix: per customer')
})

test('a comment lands under the paragraph matching most of the quote', () => {
  const text = 'Run it.\n\nFirst.\n\nRun it.\nThen **stop** it.'
  const why = note(1, 'Run it.\nThen stop it.', 'why?')
  expect(placeNotes(text, [why])).toEqual([{ text, notes: [why] }])
})

test('a comment on a table row, a link or a code block with blank lines is placed', () => {
  const table = '| Setup | Mode |\n|---|---|\n| Yours | off |'
  const code = '```ts\nconst a = 1\n\nconst b = 2\n```'
  const link = 'See [the docs](https://x.y).'
  const text = [table, code, link].join('\n\n')
  const [a, b, c] = [note(1, '│ Yours │ off │', 'A'), note(2, 'const b = 2', 'B'), note(3, 'See the docs.', 'C')]
  expect(placeNotes(text, [a, b, c])).toEqual([
    { text: table, notes: [a] },
    { text: code, notes: [b] },
    { text: link, notes: [c] },
  ])
})

test('a quote found nowhere leaves the message alone', () => {
  expect(placeNotes('Hello.', [note(1, 'absent', 'x')])).toEqual([{ text: 'Hello.', notes: [] }])
})
