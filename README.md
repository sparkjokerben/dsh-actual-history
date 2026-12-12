# @gooftoken/dsh-actual-history

DeepSeek Harness plugin: switch native conversation views between the
default transcript and the history the model actually sees.

The conversation header gains a per-session toggle. Turn it on and the
native Chat and Trajectory views stop showing messages that a compaction
replaced: what remains is the history the model actually receives. Turn it
off to see the full transcript again. Nothing is written to the session log
and the model context is never changed.

## Usage

Click **Actual history** in the session header. The choice is per session
and persisted in `localStorage`, so it survives reloads and leaves other
sessions untouched. Its tooltip reports how many loaded messages are
currently hidden. A session whose history was never compacted shows no
difference, because the default transcript already matches the model.

When the loaded window holds only the post-compaction tail, turning the mode
on pages local history back to the current surface boundary so the switch is
visible; this reads the session log only, never the model, and the loaded
page stays in the transcript until the mode is turned off.

## How it works

The plugin is client-only and deliberately small: it persists the mode and
tells `@gooftoken/dsh-gooftoken-ui` that this Session should show the
model surface:

```js
ctx.gooftokenUi.history.setActualHistory(sessionId, enabled)
```

The shared service owns the native adaptation: folding `surfaceOp`, claiming
the shadowed messages / tool calls / emptied turn chrome / slash-command
receipts, keeping the prompt-inspection chain, building the native compaction
card at its surface slot, folding old cards, probing foreign exclusive claims,
and filtering the Chat turn rail. A replacement whose span is cut by the
loaded window head is still resolved, so switching works on a paged
transcript without loading the whole history first.

## Limits

- Only the loaded history window is filtered; older messages are not fetched.
- Events claimed exclusively by another UI plugin stay visible.
- Request rows, shadowed prompt nodes and replacement-origin records stay
  visible: the native prompt-inspection chain needs their contexts.
- The compaction card is re-anchored to the surface slot and shows the native
  "context compacted" title; minimal compactions without a checkpoint keep
  the native receipt.
- A checkpoint a later compaction already replaced is folded away together
  with its manual `compact` receipt.
- Applies to both Chat and Trajectory; the toggle only changes the display.

## Install

Install the bundle into a profile from **Plugins > Add plugin**, or with
`plugin_manager`, together with its companion `@gooftoken/dsh-gooftoken-ui`
bundle (the shared UI library). The Web half needs that plugin's history
adapter: without it, the plugin still loads but shows a bottom reminder naming
the missing plugin and the install command instead of the header toggle. The
reminder follows the provider at runtime: disabling it later shows the
reminder, and re-enabling it hides the reminder and restores the toggle
without a page reload. The
Host half is inert; the Web client loads immediately.

## License

MIT
