import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import { CharacterIdSchema } from "./characters";

export const CompanionSettingsSchema = z.object({
  character: CharacterIdSchema.default("whale-girl"),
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
