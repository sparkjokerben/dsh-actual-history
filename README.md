# @gooftoken/dsh-actual-history

DeepSeek Harness plugin: switch native conversation views between the default
transcript and the history the model actually sees.

The conversation header gains a per-session toggle. Turn it on and the native
Chat and Trajectory views stop showing messages that a compaction replaced;
what remains is the history the model actually receives. Turn it off to see the
full transcript again. Nothing is written to the session log and the model
context is never changed.

## Usage

Click **Actual history** in the conversation header, next to the Chat and
Trajectory switch. The choice is per session and persisted in `localStorage`, so
it survives reloads and leaves other sessions untouched. Its tooltip reports how
many loaded messages are currently hidden. A session whose history was never
compacted shows no difference.

When the loaded window holds only the post-compaction tail, turning the mode on
pages local history back to the current surface boundary so the switch is
visible. That reads the session log only and never calls the model.

## Limits

- Only the loaded history window is filtered; older messages are not fetched.
- Events claimed exclusively by another UI plugin stay visible.
- Request rows, shadowed prompt nodes and replacement-origin records stay
  visible: the native prompt-inspection chain needs their contexts.
- The compaction card is re-anchored to the surface slot and shows the native
  "context compacted" title; a compaction never renders its own receipt beside
  the card.
- Applies to both Chat and Trajectory; the toggle only changes the display.

## Install

Install the bundle into a profile from **Plugins > Add plugin**, or with
`plugin_manager`, together with `@gooftoken/dsh-gooftoken-ui`. Without it the
plugin still loads, shows a bottom reminder naming the missing plugin and the
install command, and registers no header toggle. The reminder follows the
provider at runtime, so disabling and re-enabling it needs no page reload.

Apache-2.0 licensed.
