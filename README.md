# claude-margin-notes

**Comment on anything in your Claude Code chat, then send all your comments at once.**

Select text in a reply, a diff or command output, press `a`, and type. Your comment stays next to the text it is about, and Claude gets every comment together with its quote.

![Comments in the chat, and the pane that lists them](docs/overview.png)

## See it work

![Selecting text, commenting, tagging and sending, then Claude's answer](docs/demo.gif)

## Install

Type this in Claude Code:

```
/plugin install margin-notes --marketplace MachineLearning-Nerd/claude-margin-notes
```

Answer `y` to add the marketplace, then pick a scope. From a shell, use `claude plugin install` with the same arguments.

You also need **fullscreen mode**. Run `/tui fullscreen` to turn it on.

## Use it

### 1. Select text and press `a`

Any message works, old or new. Type your comment, then press `Enter` or click a tag.

<img src="docs/compose.png" width="460" alt="Writing a comment, with fix, explain and cancel buttons">

| Tag | What Claude is asked to do |
|---|---|
| 🔧 `fix` | Fix the quoted text. Your comment is optional. |
| 💡 `explain` | Explain the quoted text. Your comment is optional. |
| 💬 no tag | Whatever you wrote. |

It works on diffs and command output too. Those comments appear below the whole block.

<img src="docs/diff.png" width="700" alt="A fix comment below a diff">

### 2. Send them all

Press `ctrl+x s`, or click `Send`. Claude gets one message:

```
My comments on your messages in this session:

1.
> user: any

Fix: Add a User type

2.
> are not deleted

Explain: Could this leak memory?
```

### 3. Check the answers

Sent comments stay in the chat and in the pane with a check mark, newest first. `show` takes you back to the message. `clear sent` removes them from both places.

![Claude's answers beside the list of sent comments](docs/sent.png)

Comments are saved with the conversation, so they come back when you resume it.

## Keys and buttons

| Key | Where | What it does |
|---|---|---|
| `a` | Prompt (empty) or pane | Comment on the selected text |
| `Enter` | Comment field | Save the comment |
| `ctrl+x s` | Prompt or pane | Send all comments |
| `s` | Pane | Send all comments |
| `c` | Pane | Copy all comments |

| Button | What it does |
|---|---|
| `show` | Scroll the chat to the message |
| `edit` | Change a comment before sending it |
| `delete` | Remove one comment |
| `clear` | Remove every comment you haven't sent |
| `clear sent` | Remove every comment you have sent |

`/notes` shows or hides the pane.

## Icons

The default icons need a [Nerd Font](https://www.nerdfonts.com) in your terminal. If they show as empty boxes, run `/config` and set this plugin's **Icons** to `standard`.

<img src="docs/icons.png" width="820" alt="The pane with Nerd Font icons on the left and standard icons on the right">

The colors are [Catppuccin Mocha](https://catppuccin.com). All colors and icons are in [`hooks/look.ts`](hooks/look.ts).

## If something doesn't work

- **`a` just types a letter.** You are not in fullscreen mode, or the prompt already has text. Run `/tui fullscreen`, and check that `CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN` isn't set in your shell.
- **Typing goes to the prompt after you click `edit`.** The prompt had text in it. Click the comment field once.
- **`show` stops at the top of a long reply.** Claude Code can only scroll to whole messages, so scroll down to your comment.
- **No comment shows under a collapsed line** such as `Read 1 file`. It is still in the pane and is still sent.

## Develop

```
git clone https://github.com/MachineLearning-Nerd/claude-margin-notes
claude --plugin-dir ./claude-margin-notes
claude plugin test ./claude-margin-notes
```

Tested with Claude Code 2.1.355 on macOS.

## License

[MIT](LICENSE)
