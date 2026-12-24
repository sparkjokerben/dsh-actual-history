# Actual model history

A client-only plugin: the conversation header gains a per-session toggle that
switches the native Chat and Trajectory views between the default transcript and
the history the model actually sees.

- **Off (default)**: the full DSH transcript, showing every visible message in
  the session log.
- **On**: only the history the model currently sees; messages replaced by a
  compaction or another surface replacement no longer appear.

The toggle only affects the display of the current session. Its state is kept
per session in browser `localStorage` (key `dsh.actual-history.<sessionId>`, `1`
for on, absent for off) and survives reloads. It writes no session log, does not
change the model context, and leaves exports and audit data untouched.

## Where

**Actual history** in the conversation header toolbar, in the same area as the
Chat and Trajectory switch. Its tooltip reports how many loaded messages the
shared service currently hides.

## Limits

- **Loaded window only**: older messages are not requested; once scrolled in,
  the shared service recalculates.
- **Events claimed exclusively by another plugin** stay visible; this plugin
  does not compete for them.
- **Request rows and old prompts**: request headers, replaced historical system
  prompt nodes and replacement records stay visible; the native
  prompt-inspection chain relies on their context.
- **Compaction cards**: manual and automatic compactions are re-anchored to the
  surface slot by the shared service, titled "context compacted"; the
  compaction's own receipt is not shown, only the card.
- **Both views**: Chat and Trajectory apply the same filtering; the toggle is
  display-only.
- **Shared UI plugin required**: history adaptation comes from
  `@gooftoken/dsh-gooftoken-ui`. Without it the plugin registers no toggle and
  shows a bottom reminder with the install command. Disabling the provider at
  runtime shows the reminder at once; re-enabling restores the toggle without a
  page reload.
