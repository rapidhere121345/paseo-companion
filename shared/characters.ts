import { z } from "zod";

export const CHARACTER_IDS = ["whale-girl", "claude-girl", "gemini-girl"] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];
export const CharacterIdSchema = z.enum(CHARACTER_IDS);

export const FRAME_KEYS = [
  "idleOpen",
  "idleClosed",
  "busyOpen",
  "busyClosed",
  "attention",
  "react",
  "cheer",
] as const;
export type FrameKey = (typeof FRAME_KEYS)[number];
export type CharacterFrames = Readonly<Record<FrameKey, string>>;

/** Normalizes an unknown character ID to a supported character, defaulting to `"whale-girl"`. */
export function resolveCharacterId(id: unknown): CharacterId {
  return typeof id === "string" && (CHARACTER_IDS as readonly string[]).includes(id)
    ? (id as CharacterId)
    : "whale-girl";
}
