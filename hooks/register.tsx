import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Draft, Note, Quote, Tag } from '../types'
import { COLOR, ICON, lookOf } from './look'
import { placeNotes, toPrompt } from './place'

const PANE = 'margin-notes'
const notes = atom({ plugin: 'margin-notes', key: 'notes' } as const, [])
const draft = atom({ plugin: 'margin-notes', key: 'draft' } as const, null, { shape: 'draft-2' })
// The engine keeps reporting a selection after it was used, so without this the
// next `a` typed at the prompt would quote it again.
const lastQuoted = atom({ plugin: 'margin-notes', key: 'lastQuoted' } as const, null)

const SEND_KEY = 'ctrl+x s'

// What is in the comment field right now, for the tag buttons to save. Never read
// while drawing, so that typing doesn't redraw the pane.
const typed = atom({ plugin: 'margin-notes', key: 'typed' } as const, '')

const isSame = (a: Quote | null, b: Quote | null) =>
  a?.text === b?.text && a?.messageId === b?.messageId

const selectedQuote = async ($: EngineInterface): Promise<Quote | null> => {
  const selection = await $.ui.selection()
  const text = selection?.text.trim()
  if (!text) return null
  return selection?.requestId ? { text, messageId: selection.requestId } : { text }
}

const openPane = ($: EngineInterface) =>
  $.ui.open({ id: PANE, title: 'Comments', columns: 48, focus: true })

const focusComment = async ($: EngineInterface) => {
  const open = await read($, draft)
  if (!open) return
  // Clicking a button leaves the keyboard at the prompt; opening with focus moves it.
  await openPane($)
  await $.ui.focus({ requestId: PANE, key: open.fieldKey }).catch(() => undefined)
}

const setNotes = async ($: EngineInterface, change: (all: Note[]) => Note[]) => {
  await update($, notes, change, { lasts: 'transcript' })
  // Messages already on screen don't redraw from the state write alone.
  $.ui.invalidate('ui.render')
}

const saveDraft = async ($: EngineInterface, value: string, tag?: Tag) => {
  const comment = value.trim()
  if (!comment && !tag) return
  // Taken in one step so that a double click can't save the same draft twice.
  const taken: Draft[] = []
  await update($, draft, now => {
    taken.splice(0, 1, ...(now ? [now] : []))
    return null
  })
  const [open] = taken
  if (!open) return
  const { quote, editing } = open
  const content = { comment, ...(tag ? { tag } : {}) }
  await setNotes($, list =>
    // A rewind can remove the comment being edited; it is then saved as new.
    list.some(note => note.id === editing?.id)
      ? list.map(note => (note.id === editing?.id ? { ...note, ...content } : note))
      : [...list, { id: Math.max(0, ...list.map(note => note.id)) + 1, quote, ...content }],
  )
}

// Opening another comment must not throw away a half-typed one.
const keepDraft = async ($: EngineInterface) => {
  const open = await read($, draft)
  if (open) await saveDraft($, await read($, typed), open.editing?.tag)
}

// Claude Code remembers what was typed in a field by its key, even after the
// field is gone, so every opened comment needs a key of its own.
const openDraft = async ($: EngineInterface, quote: Quote, editing?: Note) => {
  await keepDraft($)
  await update($, typed, () => editing?.comment ?? '')
  const fieldKey = `comment:${crypto.randomUUID()}`
  await update($, draft, () => ({ fieldKey, quote, ...(editing ? { editing } : {}) }))
}

const startDraft = async ($: EngineInterface, quote: Quote) => {
  await openDraft($, quote)
  await update($, lastQuoted, () => quote)
}

const sendNotes = async ($: EngineInterface) => {
  await keepDraft($)
  const list = (await read($, notes)).filter(note => !note.isSent)
  if (list.length === 0) return
  const ids = list.map(note => note.id)
  await setNotes($, all => all.map(note => ({ ...note, isSent: true })))
  const { drop } = await $.prompt.submit({ text: toPrompt(list), asUser: true })
  if (drop === undefined) return
  await setNotes($, all =>
    all.map(({ isSent, ...note }) => (isSent && !ids.includes(note.id) ? { ...note, isSent } : note)),
  )
  $.ui.toast('Your comments were not sent, so they are back in the list')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'notes', description: 'Show or hide your comments on this chat' })
    return next(e)
  })

  on('command.run', { command: 'notes' }, async $ => {
    const isShown = (await $.ui.panes()).some(pane => pane.id === PANE && pane.isShown)
    if (isShown) await $.ui.close({ id: PANE })
    else await openPane($)
    return { text: isShown ? 'Comments hidden.' : 'Comments shown.' }
  })

  on('ui.key', { component: 'Prompt', key: 'a' }, async ($, e, next) => {
    if (e.ctrl || e.meta || e.shift) return next(e)
    const quote = await selectedQuote($)
    if (!quote || isSame(quote, await read($, lastQuoted))) return next(e)
    if ((await $.prompt.read()).text !== '') return next(e)

    await startDraft($, quote)
    void focusComment($)
    return {}
  })

  on('ui.key', { component: ['Prompt', 'Pane'], key: SEND_KEY }, async $ => {
    void sendNotes($)
    return {}
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const here = (await read($, notes)).filter(
      ({ quote }) => !quote.messageId || quote.messageId === e.requestId,
    )
    if (here.length === 0) return next(e)
    return next({ ...e, props: { ...e.props, text: placeNotes(e.props.text, here) } })
  })

  on('ui.render', { component: ['ToolResult', 'UserMessage'] }, async ($, e, next) => {
    const here = (await read($, notes)).filter(({ quote }) => quote.messageId === e.requestId)
    if (here.length === 0) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {await next(e)}
        {here.map(note => {
          const { icon, color, name } = lookOf(note)
          return (
            <Box key={`marker:${note.id}`} paddingLeft={2}>
              <Text color={COLOR.text}>
                {note.isSent && <Text color={COLOR.green}>{`${ICON.sent} sent `}</Text>}
                <Text bold color={color}>{`▎ ${icon} ${name} `}</Text>
                {note.comment}
              </Text>
            </Box>
          )
        })}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button } = elements
    const Input = 'Input' in elements ? elements.Input : undefined
    const unsent = (await read($, notes)).filter(note => !note.isSent)
    const current = await read($, draft)

    const annotate = async () => {
      const quote = await selectedQuote($)
      if (!quote) return $.ui.toast('Select some text in the chat first')
      await startDraft($, quote)
      await focusComment($)
    }

    const save = (value: string, tag?: Tag) => saveDraft($, value, tag)

    const edit = async (note: Note) => {
      await openDraft($, note.quote, note)
      await focusComment($)
    }

    const quoteBlock = (text: string, maxLines: number) => (
      <Box paddingLeft={2}>
        <Box position="absolute" top={0} bottom={0} left={0} width={1} overflow="hidden">
          <Text color={COLOR.mauve}>{Array(maxLines).fill('▎').join('\n')}</Text>
        </Box>
        <Text color={COLOR.muted} italic maxLines={maxLines}>{text}</Text>
      </Box>
    )

    const label = (icon: string, text: string, color: string, hoverColor?: string) => (
      <Text color={color} {...(hoverColor ? { hover: { color: hoverColor } } : {})}>
        {`${icon} ${text}`}
      </Text>
    )

    return (
      <Box flexDirection="column" paddingX={1}>
        <Box justifyContent="space-between" marginBottom={1}>
          <Text bold color={COLOR.mauve}>{`${ICON.comment} Comments`}</Text>
          <Text color={COLOR.muted}>{unsent.length === 0 ? '' : `${unsent.length} to send · ${SEND_KEY}`}</Text>
        </Box>

        {current && (
          <Box flexDirection="column" borderStyle="round" borderColor={COLOR.mauve} paddingX={1} marginBottom={1}>
            <Text bold color={COLOR.mauve}>
              {current.editing ? `${ICON.edit} Edit ${lookOf(current.editing).name}` : `${ICON.comment} New comment`}
            </Text>
            <Box marginY={1}>{quoteBlock(current.quote.text, 4)}</Box>
            {Input ? (
              <Box width={Math.max(16, e.props.bodyColumns - 6)}>
                <Input
                  key={current.fieldKey}
                  placeholder="Type your comment"
                  value={current.editing?.comment ?? ''}
                  submitLabel="save"
                  autoFocus
                  onInput={value => void update($, typed, () => value)}
                  onSubmit={value => save(value, current.editing?.tag)}
                />
              </Box>
            ) : (
              <Text dimColor>This screen has no text field.</Text>
            )}
            <Box marginTop={1} gap={1}>
              <Button key="fix" onPress={async () => save(await read($, typed), 'fix')}>
                {label(ICON.fix, 'fix', COLOR.peach)}
              </Button>
              <Button key="explain" onPress={async () => save(await read($, typed), 'explain')}>
                {label(ICON.explain, 'explain', COLOR.blue)}
              </Button>
              <Button key="cancel" plain onPress={() => update($, draft, () => null)}>
                {label(ICON.cancel, 'cancel', COLOR.muted)}
              </Button>
            </Box>
          </Box>
        )}

        {!current && unsent.length === 0 && (
          <Box flexDirection="column" borderStyle="round" borderColor={COLOR.border} paddingX={1} paddingY={1} gap={1}>
            <Text bold>No comments yet</Text>
            <Box flexDirection="column">
              <Text><Text color={COLOR.mauve}>1 </Text>Select text in any message</Text>
              <Text><Text color={COLOR.mauve}>2 </Text>Press <Text bold color={COLOR.mauve}>a</Text> and type your comment</Text>
              <Text><Text color={COLOR.mauve}>3 </Text>Send them all together</Text>
            </Box>
          </Box>
        )}

        {unsent.length > 0 && (
          <Box flexDirection="column" overflowY="scroll">
            {unsent.map(note => note.id !== current?.editing?.id && (
              <Box
                key={`note:${note.id}`}
                flexDirection="column"
                borderStyle="round"
                borderColor={note.tag ? lookOf(note).color : COLOR.border}
                hover={{ borderColor: COLOR.mauve }}
                paddingX={1}
              >
                <Box justifyContent="space-between">
                  <Text bold color={lookOf(note).color}>{`${lookOf(note).icon} ${lookOf(note).name}`}</Text>
                  <Box gap={2}>
                    {note.quote.messageId && (
                      <Button
                        key={`show:${note.id}`}
                        plain
                        onPress={() => $.ui.scroll({ to: { requestId: note.quote.messageId! }, block: 'center' })}
                      >
                        {label(ICON.show, 'show', COLOR.muted)}
                      </Button>
                    )}
                    <Button key={`edit:${note.id}`} plain onPress={() => edit(note)}>
                      {label(ICON.edit, 'edit', COLOR.muted)}
                    </Button>
                    <Box key={`delete-area:${note.id}`}>
                      <Button
                        key={`delete:${note.id}`}
                        plain
                        onPress={() => setNotes($, list => list.filter(one => one.id !== note.id))}
                      >
                        {label(ICON.delete, 'delete', COLOR.muted, COLOR.red)}
                      </Button>
                    </Box>
                  </Box>
                </Box>
                {quoteBlock(note.quote.text, 2)}
                {note.comment !== '' && <Box marginTop={1}><Text color={COLOR.text}>{note.comment}</Text></Box>}
              </Box>
            ))}
          </Box>
        )}

        {!current && (
          <Box marginTop={1} gap={2}>
            {unsent.length > 0 && (
              <Button key="send" hotkey="s" variant="primary" onPress={() => sendNotes($)}>
                {label(ICON.send, `Send ${unsent.length}`, COLOR.green)}
              </Button>
            )}
            <Button key="annotate" hotkey="a" plain onPress={annotate}>
              {label(ICON.add, unsent.length > 0 ? 'add' : 'comment on selection', COLOR.muted)}
            </Button>
            {unsent.length > 0 && (
              <Button
                key="copy"
                hotkey="c"
                plain
                onPress={async press => {
                  const { isCopied } = await $.ui.copy({ text: toPrompt(unsent), surface: press.surface })
                  $.ui.toast(isCopied ? 'Comments copied' : 'Could not copy the comments')
                }}
              >
                {label(ICON.copy, 'copy', COLOR.muted)}
              </Button>
            )}
            {unsent.length > 0 && (
              <Box key="clear-area">
                <Button key="clear" plain onPress={() => setNotes($, list => list.filter(note => note.isSent))}>
                  {label(ICON.clear, 'clear', COLOR.muted, COLOR.red)}
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    )
  })
}
