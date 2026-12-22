# claude-margin-notes

**Comment on anything in your Claude Code chat, then send all your comments at once.**

Select text in a reply, a diff or command output, press `a`, and type. Your comment stays next to the text it is about, and Claude gets every comment together with its quote.

![Selecting text, commenting on it, tagging it and sending](docs/demo.gif)

## Install

Type this in Claude Code:

```
/plugin install margin-notes --marketplace MachineLearning-Nerd/claude-margin-notes
```

Answer `y` to add the marketplace, then pick a scope. From a shell, use `claude plugin install` with the same arguments.

You need:

- **Fullscreen mode.** Run `/tui fullscreen` to turn it on. Selecting text doesn't reach the plugin without it.
- **A [Nerd Font](https://www.nerdfonts.com) in your terminal**, for the icons. Without one they show as empty boxes, but everything still works.

## Use it

1. **Select** text in any message, old or new.
2. **Press `a`** while the prompt is empty, and type your comment.
3. **Save it.** Press `Enter` for a plain comment, or click a tag.
4. **Send** them all with `ctrl+x s`, or click `Send`.

<img src="docs/compose.png" width="520" alt="Writing a comment, with fix, explain and cancel buttons">

| Tag | What Claude is asked to do |
|---|---|
| 🔧 `fix` | Fix the quoted text. Your comment is optional. |
| 💡 `explain` | Explain the quoted text. Your comment is optional. |
| 💬 no tag | Whatever you wrote. |

### See every comment in one place

Comments show in the chat and in the pane. `show` scrolls to the message, `edit` reopens the comment, and `delete` removes it.

![Three comments in the chat and in the pane beside it](docs/overview.png)

### Comment on diffs and command output

These comments appear below the whole block.

<img src="docs/diff.png" width="760" alt="A comment below a diff">

### What Claude receives

```
My comments on your messages in this session:

1.
> I used any

Fix: Add a User type instead

2.
> separate cleanup step

Explain: What if they never come back?
```

Sent comments stay in the chat with a check mark. Comments are saved with the conversation, so they come back when you resume it.

## Keys

| Key | Where | What it does |
|---|---|---|
| `a` | Prompt (empty) or pane | Comment on the selected text |
| `Enter` | Comment field | Save the comment |
| `ctrl+x s` | Prompt or pane | Send all comments |
| `s` | Pane | Send all comments |
| `c` | Pane | Copy all comments |

`/notes` shows or hides the pane.

## If something doesn't work

- **`a` just types a letter.** You are not in fullscreen mode, or the prompt already has text. Run `/tui fullscreen`, and check that `CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN` isn't set in your shell.
- **Typing goes to the prompt after you click `edit`.** The prompt had text in it. Click the comment field once.
- **No comment shows under a collapsed line** such as `Read 1 file`. It is still in the pane and is still sent.

## Change the look

The colors are [Catppuccin Mocha](https://catppuccin.com). All colors and icons are in [`hooks/look.ts`](hooks/look.ts).

## Develop

```
git clone https://github.com/MachineLearning-Nerd/claude-margin-notes
claude --plugin-dir ./claude-margin-notes
claude plugin test ./claude-margin-notes
```

Tested with Claude Code 2.1.355 on macOS.

## License

[MIT](LICENSE)
