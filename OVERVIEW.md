Paseo Companion adds a visual character portrait to the Paseo sidebar header. You can choose between Whale Girl, Claude Girl, and Gemini Girl, and the character reflects live agent activity through poses, blinking, gentle breathing, and tap reactions.

## How it works

The companion tracks foreground agents across your connected hosts and updates its pose by priority:

1. Waiting for permission: attention pose.
2. Unread agent error: attention pose.
3. Working or active background tasks: thinking pose with blinking.
4. Idle with at least one online host: idle pose with blinking and gentle breathing.
5. No online hosts: static idle pose.

Tapping the portrait plays a brief reaction pose, and every sixth tap plays a cheer pose. While idle with animations enabled, the companion occasionally performs a brief ambient pose.

Pose aggregation covers all connected online hosts. Live turn completion cheers come from the host serving the sidebar item when a foreground agent finishes a turn cleanly, and do not trigger on cancelled or failed turns.

## Setup

Requires Paseo 0.18.2 or newer. Works across Desktop, Web, iOS, and Android.

No accounts, API tokens, or external tools are required. After enabling the plugin, open Settings -> Plugins -> Paseo Companion to choose a character and configure visual options.

## Settings, data access, and limits

Settings are stored per device:

- Character: select Whale Girl, Claude Girl, or Gemini Girl (default: Whale Girl).
- Animations: toggle eye blinking, gentle breathing, and idle ambient poses (default: on).
- Celebrate completions: toggle a two-second cheer when a foreground turn completes cleanly on the host serving the sidebar item (default: on).

Data access:

- The client reads Paseo's cached host summaries and foreground agent status fields (`status`, `background`, `backgroundWork`, `requiresAttention`, `attentionReason`).
- When completion cheers are enabled, the host serving the sidebar item sends minimal completion signals (`eventId` and `timestamp`) over the existing Paseo connection.
- The plugin does not read prompts, conversation outputs, timelines, or workspace files, and makes no external network requests.

Limits:

- Completion cheers come only from the host serving the sidebar item, whereas live poses reflect all connected hosts.
- Animations pause automatically when system Reduce Motion is active or the app is in the background.
- Bundled artwork includes MIT-licensed Whale Girl assets and CC BY-NC-SA 4.0-licensed Claude Girl and Gemini Girl assets, which are restricted to non-commercial use. See `README.md` for source repository details and development commands.
