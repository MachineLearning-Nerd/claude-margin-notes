export type Quote = { text: string; messageId?: string }
export type Tag = 'fix' | 'explain'
export type Note = { id: number; quote: Quote; comment: string; tag?: Tag; isSent?: true }
export type Draft = { fieldKey: string; quote: Quote; editing?: Note }

declare module 'claude-code' {
  interface PluginState {
    'margin-notes': {
      notes: Note[]
      draft: Shaped<Draft | null>
      typed: string
      lastQuoted: Quote | null
    }
  }
}
