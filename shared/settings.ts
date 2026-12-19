import { SIZES, EFFECTS } from "./appearance";
import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import { CharacterIdSchema } from "./characters";

export const CompanionSettingsSchema = z.object({
  character: CharacterIdSchema.default("whale-girl"),
  insideComposer: z.boolean().default(true),
  size: z.enum(SIZES).default("large"),
  effect: z.preprocess(
    (value) => value === "stars" ? "waves" : value,
    z.enum(EFFECTS).default("waves"),
  ),
  // Older device preferences may have explicitly disabled all decoration.
  composerGlow: z.boolean().default(true),
  animations: z.boolean().default(true),
  celebrateCompletions: z.boolean().default(true),
});

export type CompanionSettings = z.infer<typeof CompanionSettingsSchema>;

export const DEFAULT_COMPANION_SETTINGS: CompanionSettings = CompanionSettingsSchema.parse({});

export const companionSettings = defineSettings({
  id: "companion",
  scope: "device",
  version: 1,
  schema: CompanionSettingsSchema,
});
