import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

export const companionCompletions = defineSubscription({
  name: "companion.completions",
  input: z.object({}),
  event: z.object({
    eventId: z.string(),
    timestamp: z.number(),
  }),
});

export type CompletionEvent = z.infer<typeof companionCompletions.event>;
