# Third-Party Notices

The plugin source code in `paseo-companion` is licensed under the MIT License
(see `LICENSE`). Character artwork, icons, listing media, and generated client
asset modules follow the upstream license of each respective character set
listed below.

## 1. Whale Girl (`whale-girl`)

- **License**: MIT License (`assets/whale-girl/LICENSE`)
- **Copyright**: Copyright (c) 2026 Sutera-Diffusus
- **Upstream repository**:
  [Sutera-Diffusus/dsh-whale-musume](https://github.com/Sutera-Diffusus/dsh-whale-musume)
  (v2.5.0, commit `0d45d9d70ee402598e2ad8ce2de9c7c7201bc956`), credited by
  upstream to [SuteraWu](https://github.com/SuteraWu)
- **Covered files**:
  - `assets/whale-girl/*` (including localized eye-closed derivatives
    `whale-idle-closed.png` and `dsh-whale-state-thinking-closed.png`)
  - `client/assets/whale-girl.generated.ts` (256x256 optimized client frames)
  - `assets/icon.png` (derived from `assets/whale-girl/whale-idle-open.png`)
  - `assets/media/chat-footer.png` and `assets/media/chat-footer-zh-CN.png` (bilingual showcase images featuring four Whale Girl poses and the live web composer)
  - The Whale Girl preview depicted in `assets/media/settings-screen.png` and `assets/media/settings-screen-zh-CN.png`

## 2. Claude Girl (`claude-girl`)

- **License**: Creative Commons Attribution-NonCommercial-ShareAlike 4.0
  International (**CC BY-NC-SA 4.0**) — see `assets/claude-girl/LICENSE` and
  <https://creativecommons.org/licenses/by-nc-sa/4.0/>
- **Attribution**: [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet)
  (pinned commit `50691433a7da3a23fdba9a780f7e94378b377f4a`, directory
  `characters/claude/`) and the community Claude-girl character design
- **Derivatives & covered files**:
  - `assets/claude-girl/*`: micro-sliver background cutout cleanups on
    `claude-idle-open.png`, `claude-state-thinking.png`,
    `claude-state-failure.png`, `claude-state-react.png`, and
    `claude-state-success.png`; localized eye-only closed-eye derivatives
    `claude-idle-closed.png` and `claude-state-thinking-closed.png` preserving
    byte-identical alpha channels with their open frames
  - `client/assets/claude-girl.generated.ts` (256x256 optimized client frames)
  - The Claude Girl preview depicted in `assets/media/settings-screen.png` and `assets/media/settings-screen-zh-CN.png`
- **Conditions**: Attribution required; **non-commercial use only**; derivatives
  must be shared under CC BY-NC-SA 4.0.

## 3. Gemini Girl (`gemini-girl`)

- **License**: Creative Commons Attribution-NonCommercial-ShareAlike 4.0
  International (**CC BY-NC-SA 4.0**) — see `assets/gemini-girl/LICENSE` and
  <https://creativecommons.org/licenses/by-nc-sa/4.0/>
- **Attribution**: [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet)
  (pinned commit `50691433a7da3a23fdba9a780f7e94378b377f4a`, directory
  `characters/gemini/`) and the community Gemini-girl character design
- **Derivatives & covered files**:
  - `assets/gemini-girl/*`: proportional scaling, horizontal centering, bottom
    alignment, enclosed background cutout cleanups, and localized eye-only
    closed-eye derivatives (`gemini-idle-closed.png` and
    `gemini-state-thinking-closed.png`) preserving byte-identical alpha
    channels with their open frames
  - `client/assets/gemini-girl.generated.ts` (256x256 optimized client frames)
  - The Gemini Girl preview depicted in `assets/media/settings-screen.png` and `assets/media/settings-screen-zh-CN.png`
- **Conditions**: Attribution required; **non-commercial use only**; derivatives
  must be shared under CC BY-NC-SA 4.0.

## 4. Trademarks & Non-Endorsement

"Claude", "Gemini", and "Paseo" are trademarks of their respective owners. This
project and its character artwork are unofficial community creations and are not
affiliated with, sponsored by, or endorsed by Anthropic, Google, DeepSeek, or
Paseo.
