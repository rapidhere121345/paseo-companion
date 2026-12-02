import type { PluginServerContext } from "@getpaseo/plugin/server";
import { CompletionBroadcaster } from "./server/completions";
import { companionCompletions } from "./shared/completions";

export default function contribute(server: PluginServerContext) {
  const broadcaster = new CompletionBroadcaster();
  const unhook = server.addHook("agent.turn.after", async (payload) => {
    broadcaster.onTurnAfter(payload);
  });

  server.handle(companionCompletions, (_input, ctx) => {
    broadcaster.subscribe(ctx.push, ctx.signal);
  });

  return () => {
    unhook();
    broadcaster.dispose();
  };
}
