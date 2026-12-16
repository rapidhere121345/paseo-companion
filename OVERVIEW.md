Paseo Companion adds a purely visual chat companion and desktop pet to the bottom of every interactive Paseo conversation. Choose between Whale Girl, Claude Girl, and Gemini Girl, and watch the character stay anchored above the composer while reacting live to the current conversation's agent status through poses, eye blinking, tap interactions, and completion cheers.

## How it works

The companion mounts as a per-conversation chat footer item across Desktop, Web, iOS, and Android, reflecting the active conversation's agent state by priority:

1. Agent requesting permission (`requiresAttention` with `attentionReason: "permission"`): attention pose.
2. Unread agent error (`requiresAttention` with `attentionReason: "error"`): attention pose.
3. Working, waiting, initializing, or running active background tasks: thinking pose with eye blinking.
4. Idle while connected: idle pose with eye blinking.
5. No active agent snapshot and no online hosts: static idle pose.

The portrait stays stationary without vertical bobbing so it does not distract while reading replies. Tapping the portrait plays a brief reaction pose, and every sixth accepted tap plays a cheer pose even when animations are turned off.

When a foreground turn finishes cleanly, the companion plays a brief cheer pose if the event matches the active conversation and the app is in the foreground (suppressed while showing permission or error attention). Cancelled or failed turns do not trigger a cheer.

## Setup

Requires Paseo 0.21.0 or newer (daemon and app). Works across Desktop, Web, iOS, and Android.

No accounts, API keys, or external tools are required. After enabling the plugin, open Settings -> Plugins -> Paseo Companion to pick a character and configure visual options.

## Settings, data access, and limits

Settings are stored per device:

- Character: choose Whale Girl, Claude Girl, or Gemini Girl (default: Whale Girl).
- Animations: toggle eye blinking while the companion is active (default: on).
- Celebrate completions: toggle a two-second cheer when the current conversation's foreground turn finishes cleanly (default: on).

Data access:

- The client reads Paseo's cached host list and the active conversation's agent status fields (`status`, `background`, `backgroundWork`, `requiresAttention`, `attentionReason`).
- When completion cheers are enabled, the host broadcasts minimal foreground turn-completion signals (`eventId`, `timestamp`, and `agentId`) over the existing Paseo connection, and the client filters them to the active conversation's `agentId`.
- The plugin does not read prompts, conversation outputs, timelines, or workspace files, and makes no external network requests.

Limits:

- Completion cheers trigger only when the host serving the current conversation has the plugin enabled and emits an `agentId` matching the active conversation.
- Eye blinking pauses automatically when system Reduce Motion is active or the app moves to the background; tap reactions remain available as static pose swaps.
- Bundled artwork includes MIT-licensed Whale Girl assets and CC BY-NC-SA 4.0-licensed Claude Girl and Gemini Girl assets, which are restricted to non-commercial use. See `README.md` for source repositories, installation commands, and development instructions.
