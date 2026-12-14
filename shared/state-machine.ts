import type { FrameKey } from "./characters";

export type AgentStatusBucket = "permission" | "error" | "busy";
export type CompanionStatus = "permission" | "error" | "busy" | "idle" | "offline";
export type BasePose = "idle" | "busy" | "attention";
export type TemporaryPoseKind = "tap" | "ambient" | "completion";
export type TemporaryPoseKey = "react" | "cheer";

export type TemporaryPose = {
  kind: TemporaryPoseKind;
  pose: TemporaryPoseKey;
};

export type AgentStatusInput = {
  status: string;
  background?: boolean;
  requiresAttention?: boolean;
  attentionReason?: string | null;
  backgroundWork?: { count: number } | null;
};

export type StatusBucketGroup = {
  readonly key: string;
  readonly items?: readonly unknown[];
};

export type StatusBucketsInput =
  | readonly (AgentStatusBucket | StatusBucketGroup)[]
  | ReadonlySet<AgentStatusBucket | string>
  | Readonly<Partial<Record<AgentStatusBucket, number | boolean>>>;

export const TIMING = {
  BLINK_MIN_MS: 2400,
  BLINK_MAX_MS: 5600,
  BLINK_CLOSED_MS: 160,
  TAP_DURATION_MS: 1100,
  TAP_CHEER_EVERY: 6,
  AMBIENT_FIRST_MIN_MS: 20000,
  AMBIENT_FIRST_MAX_MS: 40000,
  AMBIENT_NEXT_MIN_MS: 180000,
  AMBIENT_NEXT_MAX_MS: 420000,
  AMBIENT_DURATION_MS: 2500,
  AMBIENT_MAX_DRIFT_MS: 15000,
  CELEBRATE_MS: 2000,
  CELEBRATE_MAX_MS: 6000,
  SHORT_WINDOW_HEIGHT: 640,
  SIZE_COMPACT: 96,
  SIZE_REGULAR: 120,
  HEADER_MIN_PADDING: 8,
  HEADER_SIBLING_GAP: 2,
  SPACER_DEADBAND_PX: 2,
} as const;

/** Foreground non-closed agents contribute to the companion's aggregate status. */
export function isEligibleForegroundAgent(agent: AgentStatusInput): boolean {
  return agent.background !== true && agent.status !== "closed";
}

/** Classifies a single agent into its highest-priority status bucket, or `null` when idle. */
export function classifyAgentBucket(agent: AgentStatusInput): AgentStatusBucket | null {
  if (!isEligibleForegroundAgent(agent)) {
    return null;
  }
  if (agent.requiresAttention && agent.attentionReason === "permission") {
    return "permission";
  }
  if (agent.requiresAttention && agent.attentionReason === "error") {
    return "error";
  }
  if (
    agent.status === "running" ||
    agent.status === "initializing" ||
    agent.status === "waiting" ||
    (agent.backgroundWork?.count ?? 0) > 0
  ) {
    return "busy";
  }
  return null;
}

function hasActiveBucket(buckets: StatusBucketsInput, target: AgentStatusBucket): boolean {
  if (buckets instanceof Set) {
    return buckets.has(target);
  }
  if (Array.isArray(buckets)) {
    return buckets.some((entry) =>
      typeof entry === "string"
        ? entry === target
        : entry.key === target && (entry.items === undefined || entry.items.length > 0),
    );
  }
  const value = (buckets as Readonly<Partial<Record<AgentStatusBucket, number | boolean>>>)[target];
  return typeof value === "number" ? value > 0 : Boolean(value);
}

/** Resolves the companion status across online hosts using Paseo's bucket precedence. */
export function resolveCompanionStatus({
  onlineHostCount,
  buckets,
}: {
  onlineHostCount: number;
  buckets: StatusBucketsInput;
}): CompanionStatus {
  if (onlineHostCount <= 0) {
    return "offline";
  }
  if (hasActiveBucket(buckets, "permission")) {
    return "permission";
  }
  if (hasActiveBucket(buckets, "error")) {
    return "error";
  }
  if (hasActiveBucket(buckets, "busy")) {
    return "busy";
  }
  return "idle";
}

/** Maps aggregate companion status to the underlying base character pose. */
export function basePoseForStatus(status: CompanionStatus): BasePose {
  if (status === "permission" || status === "error") {
    return "attention";
  }
  if (status === "busy") {
    return "busy";
  }
  return "idle";
}

/** Picks the square portrait size for compact sidebars or short windows. */
export function resolvePortraitSize(compact: boolean, windowHeight: number): number {
  if (compact || (Number.isFinite(windowHeight) && windowHeight > 0 && windowHeight < TIMING.SHORT_WINDOW_HEIGHT)) {
    return TIMING.SIZE_COMPACT;
  }
  return TIMING.SIZE_REGULAR;
}

/** Computes the next temporary pose and tap counter on portrait press. */
export function resolveTapReaction(
  active: TemporaryPose | null,
  acceptedTapCount: number,
): { accepted: boolean; nextCount: number; nextPose: TemporaryPose } {
  if (active && active.kind !== "ambient") {
    return {
      accepted: false,
      nextCount: acceptedTapCount,
      nextPose: active,
    };
  }
  const nextCount = acceptedTapCount + 1;
  const pose: TemporaryPoseKey = nextCount % TIMING.TAP_CHEER_EVERY === 0 ? "cheer" : "react";
  return {
    accepted: true,
    nextCount,
    nextPose: { kind: "tap", pose },
  };
}

/** Computes remaining completion celebration time, coalescing bursts up to a 6s monotonic cap. */
export function resolveCompletionRemainingMs(
  nowMs: number,
  startedAtMs: number | null,
): { remainingMs: number; startedAtMs: number } {
  if (startedAtMs === null) {
    return {
      remainingMs: TIMING.CELEBRATE_MS,
      startedAtMs: nowMs,
    };
  }
  const elapsed = Math.max(0, nowMs - startedAtMs);
  const remainingMs = Math.max(0, Math.min(TIMING.CELEBRATE_MS, TIMING.CELEBRATE_MAX_MS - elapsed));
  return {
    remainingMs,
    startedAtMs,
  };
}

/** Returns true only when an idle spontaneous ambient pose should fire without timer drift. */
export function shouldRunAmbient({
  animations,
  reduceMotion,
  appActive,
  baseStatus,
  temporaryPose,
  driftMs = 0,
}: {
  animations: boolean;
  reduceMotion: boolean;
  appActive: boolean;
  baseStatus: CompanionStatus;
  temporaryPose: TemporaryPose | null;
  driftMs?: number;
}): boolean {
  return (
    animations &&
    !reduceMotion &&
    appActive &&
    baseStatus === "idle" &&
    temporaryPose === null &&
    Number.isFinite(driftMs) &&
    driftMs >= 0 &&
    driftMs <= TIMING.AMBIENT_MAX_DRIFT_MS
  );
}

/**
 * Computes the exact transparent spacer height needed so the sidebar header is at
 * least `minHeaderHeight` tall without oscillating across layout passes.
 */
export function resolveHeaderSpacerHeight(
  currentSpacerHeight: number,
  measuredHeight: number,
  minHeaderHeight: number,
  siblingGap: number = TIMING.HEADER_SIBLING_GAP,
): number {
  if (!Number.isFinite(measuredHeight) || measuredHeight < 0) {
    return currentSpacerHeight;
  }
  const activeGap = currentSpacerHeight > 0 ? siblingGap : 0;
  const naturalHeight = Math.max(0, Math.round(measuredHeight - currentSpacerHeight - activeGap));
  if (naturalHeight >= minHeaderHeight) {
    return 0;
  }
  const target = Math.max(0, Math.round(minHeaderHeight - naturalHeight - siblingGap));
  if (Math.abs(target - currentSpacerHeight) <= TIMING.SPACER_DEADBAND_PX) {
    return currentSpacerHeight;
  }
  return target;
}

/** Returns true only when eye blinking is safe and active for the current pose and frame readiness. */
export function canBlink({
  animations,
  reduceMotion,
  appActive,
  basePose,
  temporaryPose,
  framesLoaded,
  online = true,
}: {
  animations: boolean;
  reduceMotion: boolean;
  appActive: boolean;
  basePose: BasePose;
  temporaryPose: TemporaryPose | null;
  framesLoaded: boolean;
  online?: boolean;
}): boolean {
  return (
    online &&
    animations &&
    !reduceMotion &&
    appActive &&
    temporaryPose === null &&
    framesLoaded &&
    (basePose === "idle" || basePose === "busy")
  );
}

/** Returns the open/closed frame pair keys used for stacked image rendering of a base pose. */
export function resolvePairFrameKeys(basePose: BasePose): { open: FrameKey; closed: FrameKey } {
  if (basePose === "busy") {
    return { open: "busyOpen", closed: "busyClosed" };
  }
  if (basePose === "attention") {
    return { open: "attention", closed: "attention" };
  }
  return { open: "idleOpen", closed: "idleClosed" };
}

/** Resolves the currently visible frame key from base pose, temporary pose, and blink state. */
export function resolveDisplayedFrameKey(
  basePose: BasePose,
  temporaryPose: TemporaryPose | null,
  blinkClosed: boolean,
): FrameKey {
  if (temporaryPose !== null) {
    return temporaryPose.pose;
  }
  const pair = resolvePairFrameKeys(basePose);
  if (basePose === "attention") {
    return pair.open;
  }
  return blinkClosed ? pair.closed : pair.open;
}
