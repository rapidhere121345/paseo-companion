# Paseo Companion

A purely visual sidebar companion plugin for Paseo featuring **Whale Girl**, **Claude Girl**, and **Gemini Girl**. Built with official `@getpaseo/plugin` React Native APIs for Desktop (Electron), Web, iOS, and Android.

## Characters

| ID | English | 简体中文 | Artwork License | Upstream Source |
| --- | --- | --- | --- | --- |
| `whale-girl` | Whale Girl | 鲸鱼娘 | MIT | [Sutera-Diffusus/dsh-whale-musume](https://github.com/Sutera-Diffusus/dsh-whale-musume) |
| `claude-girl` | Claude Girl | Claude 娘 | CC BY-NC-SA 4.0 (non-commercial) | [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet) |
| `gemini-girl` | Gemini Girl | Gemini 娘 | CC BY-NC-SA 4.0 (non-commercial) | [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet) |

## Installation

Install directly from GitHub with Paseo:

```bash
paseo plugin add git:rapidhere121345/paseo-companion
```

Or install a local checkout for development:

```bash
paseo plugin install /path/to/paseo-companion
```

## Behavior & Status Mapping

The companion appears on the right side of the sidebar header (`96pt` on compact/short windows, `120pt` on desktop, automatically clamped to header height):

| Priority | Condition | Pose |
| --- | --- | --- |
| 1 | Foreground agent awaiting permission | Attention |
| 2 | Foreground agent with unread error | Attention |
| 3 | Foreground agent running, initializing, or with active background work | Thinking (blinking) |
| 4 | At least one online host, no active/attention agents | Idle (blinking + gentle breathing) |
| 5 | No online hosts | Idle (static) |

- **Tap interaction**: Tapping the portrait triggers a brief `react` pose (`1100ms`); every 6th accepted tap triggers a `cheer` pose (`1100ms`). Works as a static pose swap even when animations are turned off.
- **Completion cheers**: When enabled, confirmed clean turn completions (`agent.turn.after` with `outcome.kind === "completed"`) on foreground agents trigger a `2000ms` cheer (coalesced up to a `6000ms` cap). Live poses aggregate across all connected hosts; completion cheers come from the host serving the sidebar item.
- **Spontaneous ambient poses**: When idle with animations enabled (and system Reduce Motion disabled), the companion occasionally performs a brief `react` or `cheer` pose.

## Settings

Open **Settings → Plugins → Paseo Companion** (per-device scope):

- **Character**: Choose `Whale Girl`, `Claude Girl`, or `Gemini Girl`.
- **Animations**: Toggle eye blinking, gentle breathing, and idle ambient poses.
- **Celebrate completions**: Toggle cheers on confirmed foreground turn completions from the host serving the sidebar item.

## Data Access

- Reads Paseo's cached host summaries and agent status snapshots (`status`, `background`, `backgroundWork`, `requiresAttention`, `attentionReason`).
- Subscribes to minimal turn-completion signals (`{ eventId, timestamp }`) over the existing Paseo connection.
- Does not read prompts, outputs, timelines, or workspace files, and makes zero third-party network requests.

## Development

```bash
npm run typecheck
npm test
npm run generate:assets
```

## Licensing

- **Plugin source code**: [MIT License](LICENSE)
- **Whale Girl artwork, plugin icon (`assets/icon.png`), and primary header screenshot (`assets/media/sidebar-header.png`)**: MIT License (`Sutera-Diffusus/dsh-whale-musume`, commit `0d45d9d70ee402598e2ad8ce2de9c7c7201bc956`)
- **Claude Girl and Gemini Girl artwork, generated frame modules, and their previews visible in `assets/media/settings-screen.png`**: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (`lokicorvus/crosspet`, commit `50691433a7da3a23fdba9a780f7e94378b377f4a`) — non-commercial use only, attribution and share-alike required.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for complete provenance and license details.
