/// <reference types="node" />
import { randomUUID } from "node:crypto";
import type { PluginHookAgent, PluginTurnOutcome } from "@getpaseo/plugin/server";
import type { CompletionEvent } from "../shared/completions";

export type CompletionEmit = (event: CompletionEvent) => void | Promise<void>;

export interface CompletionTurnAfterPayload {
  agent: Pick<PluginHookAgent, "background"> & { id?: string };
  outcome: PluginTurnOutcome;
}

export interface CompletionBroadcasterOptions {
  now?: () => number;
  generateId?: () => string;
}

interface SubscriberEntry {
  emit: CompletionEmit;
  unsubscribe: () => void;
}

/** Fan-out broadcaster for confirmed foreground agent turn completions. */
export class CompletionBroadcaster {
  private readonly subscribers = new Set<SubscriberEntry>();
  private readonly now: () => number;
  private readonly generateId: () => string;

  constructor(options: CompletionBroadcasterOptions = {}) {
    this.now = options.now ?? Date.now;
    this.generateId = options.generateId ?? randomUUID;
  }

  get subscriberCount(): number {
    return this.subscribers.size;
  }

  /** Emits a minimal completion tick only for normal foreground turn completions. */
  onTurnAfter({ agent, outcome }: CompletionTurnAfterPayload): CompletionEvent | null {
    if (agent.background || outcome.kind !== "completed") {
      return null;
    }
    const event: CompletionEvent = {
      eventId: this.generateId(),
      timestamp: this.now(),
      ...(typeof agent.id === "string" && agent.id.length > 0 ? { agentId: agent.id } : {}),
    };
    for (const entry of [...this.subscribers]) {
      try {
        const result = entry.emit(event);
        if (result && typeof (result as Promise<unknown>).catch === "function") {
          (result as Promise<unknown>).catch(() => {});
        }
      } catch {
        // Isolate subscriber failures so one broken stream does not block others.
      }
    }
    return event;
  }

  /** Synchronously registers a subscriber until its AbortSignal aborts or it unsubscribes. */
  subscribe(emit: CompletionEmit, signal: AbortSignal): () => void {
    if (signal.aborted) {
      return () => {};
    }
    const entry: SubscriberEntry = {
      emit,
      unsubscribe: () => {
        this.subscribers.delete(entry);
        signal.removeEventListener("abort", entry.unsubscribe);
      },
    };
    this.subscribers.add(entry);
    signal.addEventListener("abort", entry.unsubscribe, { once: true });
    return entry.unsubscribe;
  }

  /** Releases all active subscriber registrations and abort listeners. */
  dispose(): void {
    for (const entry of [...this.subscribers]) {
      entry.unsubscribe();
    }
  }
}
