export const SIZES = ["small", "medium", "large", "xl"] as const;
export const EFFECTS = ["off", "waves", "snow"] as const;
export type Size = (typeof SIZES)[number];
export type Effect = (typeof EFFECTS)[number];

export const PASS_SECONDS = 3.6;
export const REST_SECONDS = 1.2;

export function portraitSize(size: Size, compact: boolean, native = false) {
  const sizes = native
    ? compact ? [52, 64, 78, 94] : [76, 96, 118, 138]
    : compact
      ? [56, 72, 83, 98]
      : [76, 96, 110, 132];
  return sizes[SIZES.indexOf(size)];
}

export function currentEffect(
  settings: { composerGlow: boolean; effect: Effect },
) {
  if (!settings.composerGlow) return "off";
  return settings.effect;
}
