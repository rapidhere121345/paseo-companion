# Paseo Companion

English · [简体中文](README.zh-CN.md)

Paseo Companion is a **desktop pet and agent status indicator** for [Paseo](https://paseo.sh). Choose Whale Girl, Claude Girl, or Gemini Girl to see when your coding agent is working, needs approval, or has finished a turn. Each chat follows its own agent.

![Whale Girl showing four agent states above the live Wave effect in the Paseo web composer](assets/media/chat-footer.png)

## Platform support

| Feature | Desktop and web, including mobile browsers | Native iOS and Android apps |
| --- | --- | --- |
| Placement | Inside the editor or at the end of the chat | Lower right of the chat, scrolling with messages |
| Default size | Large, 110 px on desktop and 83 px in narrow web editors | Large, 78 pt on phones |
| Editor effects | Wave (default), Snow, Off | None |
| Three characters, four sizes, live preview | Yes | Yes |
| Status poses, blinking, tap reactions, completion cheers | Yes | Yes |

On desktop and web, the plugin locates the editor in the current chat. If the layout is unsupported, the portrait stays at the end of the chat. The editor may shrink the portrait to make room for attachments.

## Characters

| ID | English | 简体中文 | Artwork License | Upstream Source |
| --- | --- | --- | --- | --- |
| `whale-girl` | Whale Girl | 鲸鱼娘 | MIT | [Sutera-Diffusus/dsh-whale-musume](https://github.com/Sutera-Diffusus/dsh-whale-musume) |
| `claude-girl` | Claude Girl | Claude 娘 | CC BY-NC-SA 4.0 (non-commercial) | [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet) |
| `gemini-girl` | Gemini Girl | Gemini 娘 | CC BY-NC-SA 4.0 (non-commercial) | [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet) |

## Installation

Use Paseo 0.21.0 or later on both host and client. Install from GitHub on the host running your agent. No extra accounts, API keys, or external tools are required.

```bash
paseo plugin add git:rapidhere121345/paseo-companion
```

Or install a local checkout for development:

```bash
paseo plugin install /path/to/paseo-companion
```

## How does the pet show agent status?

The companion tracks each conversation independently and stays in place between expressions.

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

![Paseo Companion settings with three characters, live preview, portrait sizes and editor effects](assets/media/settings-screen.png)

Open **Settings → Plugins → Paseo Companion** (per-device scope):

- **Character**: Choose `Whale Girl`, `Claude Girl`, or `Gemini Girl`.
- **Live preview** shows how the portrait looks on your platform. Select Idle, Running, Approval, or Done to try a pose without sending a message.
- **Companion size** offers Small, Medium, Large, and XL. Large is the default (110 px on desktop, 83 px in narrow web editors, 78 pt on native phones). The web editor can shrink the portrait to make room for attachments.
- **Effects** and **Compact layout** are available on desktop and web. Turn off compact layout to move the portrait to the chat footer. Reset appearance restores Large and Wave. On native apps, reset changes only the size.
- **Animations** controls blinking and any editor effects. The system’s reduced motion setting pauses both.
- **Celebrate completions**: Toggle cheers on confirmed clean foreground turn completions for the current conversation.

## What data does the plugin use?

- Reads Paseo's cached host online status and the active conversation's agent status snapshot (`status`, `background`, `backgroundWork`, `requiresAttention`, `attentionReason`).
- Subscribes to minimal turn-completion signals (`{ eventId, timestamp, agentId }`) over the existing Paseo connection.
- Measures the desktop or web editor and listens for input events without reading the text.
- Does not read prompts, replies, tool output, or workspace files. Makes no requests to external services or models.

## Development

```bash
npm run typecheck
npm test
npm run generate:assets
```

## Licensing

- **Plugin source code**: [MIT License](LICENSE)
- **Whale Girl artwork, plugin icon (`assets/icon.png`), and Whale Girl showcase images (`assets/media/chat-footer.png`, `assets/media/chat-footer-zh-CN.png`)**: MIT License (`Sutera-Diffusus/dsh-whale-musume`, commit `0d45d9d70ee402598e2ad8ce2de9c7c7201bc956`)
- **Claude Girl and Gemini Girl artwork, generated frame modules, and their previews visible in `assets/media/settings-screen.png` and `assets/media/settings-screen-zh-CN.png`**: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (`lokicorvus/crosspet`, commit `50691433a7da3a23fdba9a780f7e94378b377f4a`) — non-commercial use only, attribution and share-alike required.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for complete provenance and license details.
