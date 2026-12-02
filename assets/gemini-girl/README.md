# Gemini girl assets

Reviewed 512px mascot artwork for the `gemini-girl` character option in
DeepWhale Paseo Girl.

## Files

Idle pair (blink animation):

- `gemini-idle-open.png` — open-eye idle frame (`characters/gemini/idle-2.webp`),
  512 × 512 transparent RGBA PNG.
- `gemini-idle-closed.png` — closed-eye idle frame, localized eye-only
  derivative on the same body, position, scale, and silhouette as
  `gemini-idle-open.png`.

State poses (all 512 × 512 transparent RGBA PNG, cropped to non-transparent
bounds, scaled proportionally to fit inside 496 × 496, horizontally centered,
and bottom-aligned at `y = 504` using Lanczos resampling):

- `gemini-state-thinking.png` / `gemini-state-thinking-closed.png` —
  busy/thinking pose (`characters/gemini/thinking.webp`) and its localized
  eye-only closed-eye derivative (blink pair).
- `gemini-state-failure.png` — attention/failure pose (`characters/gemini/oops.webp`).
- `gemini-state-react.png` — click/ambient reaction pose (`characters/gemini/pat.webp`).
- `gemini-state-success.png` — success/cheer pose (`characters/gemini/happy.webp`).

- `LICENSE` — upstream `CC BY-NC-SA 4.0` license text (`characters/LICENSE.md`
  from the pinned upstream commit); applies to all images and derivatives in
  this directory.

## Sources

- Upstream artwork: [lokicorvus/crosspet](https://github.com/lokicorvus/crosspet),
  pinned commit `50691433a7da3a23fdba9a780f7e94378b377f4a`, directory
  `characters/gemini/`.
- `gemini-idle-closed.png` and `gemini-state-thinking-closed.png` are
  localized eye-only closed-eye derivatives of `gemini-idle-open.png` and
  `gemini-state-thinking.png` respectively (identical body, hair, alpha, and
  silhouette); they inherit the upstream **CC BY-NC-SA 4.0** license.
- Enclosed-background cutout cleanup: `gemini-idle-open.png` /
  `gemini-idle-closed.png` had the enclosed white diamond gap between the
  leg-warmers removed, and `gemini-state-thinking.png` /
  `gemini-state-thinking-closed.png` had the enclosed white pockets inside the
  curled tail loop removed and the 1px inner-tail white edge defringed (alpha
  channels remain byte-for-byte identical between open and closed pairs).
- License: **CC BY-NC-SA 4.0** (non-commercial, attribution, share-alike).
- Attribution: `lokicorvus/crosspet` and the community Gemini-girl character
  design.

See [../../THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) for the full
provenance record.
