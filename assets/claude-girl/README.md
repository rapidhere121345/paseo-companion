# Claude girl assets

Reviewed 512px mascot artwork for the `claude-girl` character option in
DeepWhale Paseo Girl.

## Files

Idle pair (blink animation):

- `claude-idle-open.png` — open-eye idle frame (`characters/claude/idle.webp`,
  micro-sliver cutout cleaned), 512 × 512 transparent RGBA PNG.
- `claude-idle-closed.png` — closed-eye idle frame (eye-only composite from
  `characters/claude/idle-blink.webp`), same body, position, scale, and
  byte-identical alpha channel as `claude-idle-open.png`.

State poses (all 512 × 512 transparent RGBA PNG):

- `claude-state-thinking.png` / `claude-state-thinking-closed.png` —
  busy/thinking pose (`characters/claude/thinking.webp`, micro-sliver cleaned)
  and its eye-only blink derivative aligned from `claude-idle-closed.png`
  (byte-identical alpha channel with `claude-state-thinking.png`).
- `claude-state-failure.png` — attention/failure pose
  (`characters/claude/oops.webp`, micro-sliver cutout cleaned).
- `claude-state-react.png` — click/ambient reaction pose
  (`characters/claude/pat-2.webp`, micro-sliver cutout cleaned).
- `claude-state-success.png` — success/cheer pose
  (`characters/claude/happy-2.webp`, micro-sliver cutout cleaned).

- `LICENSE` — upstream `CC BY-NC-SA 4.0` license text (`characters/LICENSE.md`
  from the pinned upstream commit); applies to all images and derivatives in
  this directory.

## Sources

- Upstream artwork: [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet),
  pinned commit `50691433a7da3a23fdba9a780f7e94378b377f4a`, directory
  `characters/claude/`.
- Cutout & blink derivatives: `idle.webp`, `thinking.webp`, `oops.webp`,
  `pat-2.webp`, and `happy-2.webp` had micro-sliver background cutouts cleaned;
  `claude-idle-closed.png` (eye-only composite from `idle-blink.webp`) and
  `claude-state-thinking-closed.png` (eye-only alignment from
  `claude-idle-closed.png`) preserve byte-identical alpha channels with their
  corresponding open frames and inherit the upstream **CC BY-NC-SA 4.0**
  license.
- License: **CC BY-NC-SA 4.0** (non-commercial, attribution, share-alike).
- Attribution: `lokicorvus/crosspet` and the community Classic Claude-girl
  character design.

See [../../THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) for the full
provenance record.
