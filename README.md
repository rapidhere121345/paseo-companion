# Paseo Companion

A purely visual **chat companion and desktop pet** plugin for [Paseo](https://paseo.sh) (`>= 0.21.0`) featuring **Whale Girl**, **Claude Girl**, and **Gemini Girl**. Built with official `@getpaseo/plugin` React Native APIs for Desktop (Electron), Web, iOS, and Android.

![Paseo Companion chat footer preview](assets/media/chat-footer.png)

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

## Behavior & Per-Conversation Status Mapping

The companion mounts in the **chat footer** (`addChatFooterItem`) anchored above the bottom-right corner of the composer (`78pt` on compact/mobile screens, `118pt` on wide/desktop screens). It tracks **each conversation's live agent status** independently and stays stationary without distracting vertical bobbing:

| Priority | Condition (Current Conversation) | Pose |
| --- | --- | --- |
| 1 | Permission request (`requiresAttention` / `attentionReason: "permission"`) | Attention |
| 2 | Unread agent error (`requiresAttention` / `attentionReason: "error"`) | Attention |
| 3 | Running, waiting, initializing, or active background work | Thinking (blinking) |
| 4 | Idle while connected | Idle (blinking) |
| 5 | No active agent snapshot and no online hosts | Idle (static) |

- **Tap interaction**: Tapping the portrait triggers a brief `react` pose (`1100ms`); every 6th accepted tap triggers a `cheer` pose (`1100ms`). Works as a static pose swap even when animations are turned off.
- **Per-conversation completion cheers**: When enabled, confirmed clean foreground turn completions (`agent.turn.after` with `outcome.kind === "completed"`) are broadcast by the host (`{ eventId, timestamp, agentId }`) and filtered client-side to the active conversation's `agentId`, triggering a `2000ms` cheer (coalesced up to a `6000ms` cap, suppressed while inactive or showing permission/error attention).

## Settings

![Paseo Companion settings screen](assets/media/settings-screen.png)

Open **Settings → Plugins → Paseo Companion** (per-device scope):

- **Character**: Choose `Whale Girl`, `Claude Girl`, or `Gemini Girl`.
- **Animations**: Toggle eye blinking animations while active.
- **Celebrate completions**: Toggle cheers on confirmed clean foreground turn completions for the current conversation.

## Data Access

- Reads Paseo's cached host online status and the active conversation's agent status snapshot (`status`, `background`, `backgroundWork`, `requiresAttention`, `attentionReason`).
- Subscribes to minimal turn-completion signals (`{ eventId, timestamp, agentId }`) over the existing Paseo connection.
- Does not read prompts, outputs, timelines, or workspace files, and makes zero third-party network requests.

## Development

```bash
npm run typecheck
npm test
npm run generate:assets
```

## Licensing

- **Plugin source code**: [MIT License](LICENSE)
- **Whale Girl artwork, plugin icon (`assets/icon.png`), and chat footer screenshots (`assets/media/chat-footer.png`, `assets/media/chat-footer-zh-CN.png`)**: MIT License (`Sutera-Diffusus/dsh-whale-musume`, commit `0d45d9d70ee402598e2ad8ce2de9c7c7201bc956`)
- **Claude Girl and Gemini Girl artwork, generated frame modules, and their previews visible in `assets/media/settings-screen.png` and `assets/media/settings-screen-zh-CN.png`**: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (`lokicorvus/crosspet`, commit `50691433a7da3a23fdba9a780f7e94378b377f4a`) — non-commercial use only, attribution and share-alike required.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for complete provenance and license details.
