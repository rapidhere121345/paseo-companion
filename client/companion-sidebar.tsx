import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type AppStateStatus,
  type ImageSourcePropType,
} from "react-native";
import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import {
  useAgent,
  useAgents,
  useHosts,
  useSettings,
  useSubscription,
  useTranslation,
  type GroupKey,
  type PluginSidebarItemProps,
} from "@getpaseo/plugin/client";
import { resolveCharacterId, type CharacterId, type FrameKey } from "../shared/characters";
import { companionCompletions, type CompletionEvent } from "../shared/completions";
import {
  companionSettings,
  DEFAULT_COMPANION_SETTINGS,
  type CompanionSettings,
} from "../shared/settings";
import {
  TIMING,
  basePoseForStatus,
  canBlink,
  classifyAgentBucket,
  isEligibleForegroundAgent,
  resolveCompanionStatus,
  resolveCompletionRemainingMs,
  resolveHeaderSpacerHeight,
  resolvePairFrameKeys,
  resolvePortraitSize,
  resolveTapReaction,
  shouldRunAmbient,
  type CompanionStatus,
  type TemporaryPose,
} from "../shared/state-machine";
import { getCharacterAssets } from "./assets/index";
import { messages } from "./i18n";

const ALL_FRAME_KEYS: readonly FrameKey[] = [
  "idleOpen",
  "idleClosed",
  "busyOpen",
  "busyClosed",
  "attention",
  "react",
  "cheer",
];

const EMPTY_SUBSCRIPTION_INPUT = {} as const;
const MAX_SEEN_EVENT_IDS = 256;
const BREATH_HALF_CYCLE_MS = 1700;

const STATUS_A11Y_KEYS: Record<
  CompanionStatus,
  | "accessibility.status.permission"
  | "accessibility.status.error"
  | "accessibility.status.busy"
  | "accessibility.status.idle"
  | "accessibility.status.offline"
> = {
  permission: "accessibility.status.permission",
  error: "accessibility.status.error",
  busy: "accessibility.status.busy",
  idle: "accessibility.status.idle",
  offline: "accessibility.status.offline",
};

function nowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  if (perf && typeof perf.now === "function") {
    return perf.now();
  }
  return Date.now();
}

function randomBetween(minMs: number, maxMs: number): number {
  if (maxMs <= minMs) {
    return minMs;
  }
  return minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
}

function groupAgentByBucket(agent: PluginAgentSnapshot): readonly GroupKey[] {
  const bucket = classifyAgentBucket(agent);
  return bucket ? [bucket] : [];
}

function CompletionSubscriptionBridge({
  onEvent,
}: {
  onEvent: (event: CompletionEvent) => void;
}) {
  useSubscription(companionCompletions, EMPTY_SUBSCRIPTION_INPUT, onEvent);
  return null;
}

const PortraitLayer = memo(function PortraitLayer({
  characterId,
  frameKey,
  source,
  size,
  visible,
  onFrameLoaded,
}: {
  characterId: CharacterId;
  frameKey: FrameKey;
  source: ImageSourcePropType;
  size: number;
  visible: boolean;
  onFrameLoaded: (characterId: CharacterId, frameKey: FrameKey) => void;
}) {
  const handleLoad = useCallback(() => {
    onFrameLoaded(characterId, frameKey);
  }, [characterId, frameKey, onFrameLoaded]);

  return (
    <Image
      source={source}
      resizeMode="contain"
      fadeDuration={0}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLoad={handleLoad}
      style={[
        styles.frameImage,
        {
          width: size,
          height: size,
          opacity: visible ? 1 : 0,
        },
      ]}
    />
  );
});

export function CompanionSidebar({ host, layout }: PluginSidebarItemProps) {
  const { t } = useTranslation(messages);
  const { height: windowHeight } = useWindowDimensions();
  const settingsState = useSettings(companionSettings);

  const settings: CompanionSettings =
    settingsState.status === "ready" ? settingsState.values : DEFAULT_COMPANION_SETTINGS;
  const celebrateEnabled =
    settingsState.status === "ready" && settingsState.values.celebrateCompletions;
  const characterId = resolveCharacterId(settings.character);
  const assets = getCharacterAssets(characterId);
  const [artHeight, setArtHeight] = useState<number | null>(null);
  const [spacerHeight, setSpacerHeight] = useState<number>(0);
  const preferredSize = resolvePortraitSize(layout.compact, windowHeight);
  const minHeaderHeight = preferredSize + TIMING.HEADER_MIN_PADDING;
  // Reserve room for the mobile top-right sidebar close button when compact.
  const topInset = layout.compact ? 40 : 4;
  const effectiveHeight = artHeight ?? minHeaderHeight;
  const compactNeedsCloseClearance =
    layout.compact && effectiveHeight < preferredSize + topInset + 4;
  const size = Math.max(48, Math.min(preferredSize, Math.max(48, effectiveHeight - 8)));
  const topOffset = compactNeedsCloseClearance
    ? Math.max(4, Math.round((effectiveHeight - size) / 2))
    : Math.max(topInset, Math.round(topInset + (effectiveHeight - topInset - size) / 2));
  const rightOffset = compactNeedsCloseClearance ? 44 : 10;

  const hosts = useHosts();
  const onlineHostIds = useMemo(
    () => hosts.filter((item) => item.status === "online").map((item) => item.serverId),
    [hosts],
  );

  const agentsQuery = useMemo(
    () => ({
      hosts: onlineHostIds,
      where: isEligibleForegroundAgent,
      groupBy: groupAgentByBucket,
    }),
    [onlineHostIds],
  );
  const buckets = useAgents(agentsQuery);

  const baseStatus = resolveCompanionStatus({
    onlineHostCount: onlineHostIds.length,
    buckets,
  });
  const basePose = basePoseForStatus(baseStatus);

  // Conservative default (true) until AccessibilityInfo resolves, preventing initial motion flash.
  const [reduceMotion, setReduceMotion] = useState<boolean>(true);
  const [appActive, setAppActive] = useState<boolean>(
    () => AppState.currentState === "active",
  );
  const [temporaryPose, setTemporaryPose] = useState<TemporaryPose | null>(null);
  const [blinkClosed, setBlinkClosed] = useState<boolean>(false);
  const [ambientCycle, setAmbientCycle] = useState<number>(0);

  const [loadedCharacter, setLoadedCharacter] = useState<{
    id: CharacterId;
    frames: Partial<Record<FrameKey, boolean>>;
  }>(() => ({ id: characterId, frames: {} }));

  const tempTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acceptedTapCountRef = useRef<number>(0);
  const completionStartedAtRef = useRef<number | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const hasRunAmbientInIdleRef = useRef<boolean>(false);
  const ambientNextPoseRef = useRef<"react" | "cheer">("react");

  const breathProgress = useRef(new Animated.Value(0)).current;

  const clearTempTimer = useCallback(() => {
    if (tempTimerRef.current !== null) {
      clearTimeout(tempTimerRef.current);
      tempTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) {
          setReduceMotion(Boolean(enabled));
        }
      })
      .catch(() => {
        // Keep reduceMotion=true if platform query fails.
      });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        setReduceMotion(Boolean(enabled));
      },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      setAppActive(nextState === "active");
    });
    return () => {
      subscription.remove();
    };
  }, []);

  // Clear completion cheer when switching hosts, disabling celebration, or backgrounding.
  useEffect(() => {
    completionStartedAtRef.current = null;
    setTemporaryPose((current) => {
      if (current?.kind === "completion") {
        clearTempTimer();
        return null;
      }
      return current;
    });
  }, [host.id, celebrateEnabled, appActive, clearTempTimer]);

  // Clear active ambient pose immediately if animations pause or status leaves idle.
  useEffect(() => {
    if (!settings.animations || reduceMotion || !appActive || baseStatus !== "idle") {
      hasRunAmbientInIdleRef.current = false;
      setTemporaryPose((current) => {
        if (current?.kind === "ambient") {
          clearTempTimer();
          return null;
        }
        return current;
      });
    }
  }, [settings.animations, reduceMotion, appActive, baseStatus, clearTempTimer]);

  // Cleanup temporary pose timer on unmount.
  useEffect(() => clearTempTimer, [clearTempTimer]);

  const handleCompletionEvent = useCallback(
    (event: CompletionEvent) => {
      if (!celebrateEnabled || !appActive || AppState.currentState !== "active") {
        return;
      }
      if (seenEventIdsRef.current.has(event.eventId)) {
        return;
      }
      seenEventIdsRef.current.add(event.eventId);
      if (seenEventIdsRef.current.size > MAX_SEEN_EVENT_IDS) {
        const oldest = seenEventIdsRef.current.values().next().value;
        if (oldest !== undefined) {
          seenEventIdsRef.current.delete(oldest);
        }
      }

      const { remainingMs, startedAtMs } = resolveCompletionRemainingMs(
        nowMs(),
        completionStartedAtRef.current,
      );
      if (remainingMs <= 0) {
        return;
      }

      completionStartedAtRef.current = startedAtMs;
      clearTempTimer();
      setTemporaryPose({ kind: "completion", pose: "cheer" });
      tempTimerRef.current = setTimeout(() => {
        tempTimerRef.current = null;
        completionStartedAtRef.current = null;
        setTemporaryPose((current) => (current?.kind === "completion" ? null : current));
      }, remainingMs);
    },
    [celebrateEnabled, appActive, clearTempTimer],
  );

  const handlePress = useCallback(() => {
    const decision = resolveTapReaction(temporaryPose, acceptedTapCountRef.current);
    if (!decision.accepted) {
      return;
    }
    acceptedTapCountRef.current = decision.nextCount;
    completionStartedAtRef.current = null;
    clearTempTimer();
    setTemporaryPose(decision.nextPose);
    tempTimerRef.current = setTimeout(() => {
      tempTimerRef.current = null;
      setTemporaryPose((current) => (current?.kind === "tap" ? null : current));
    }, TIMING.TAP_DURATION_MS);
  }, [temporaryPose, clearTempTimer]);

  // Spontaneous ambient poses: strictly idle only, with drift guard.
  useEffect(() => {
    const eligible = shouldRunAmbient({
      animations: settings.animations,
      reduceMotion,
      appActive,
      baseStatus,
      temporaryPose,
      driftMs: 0,
    });
    if (!eligible) {
      return;
    }

    const delayMs = hasRunAmbientInIdleRef.current
      ? randomBetween(TIMING.AMBIENT_NEXT_MIN_MS, TIMING.AMBIENT_NEXT_MAX_MS)
      : randomBetween(TIMING.AMBIENT_FIRST_MIN_MS, TIMING.AMBIENT_FIRST_MAX_MS);
    const scheduledAtMs = nowMs();

    const timer = setTimeout(() => {
      const driftMs = Math.max(0, nowMs() - scheduledAtMs - delayMs);
      const shouldFire = shouldRunAmbient({
        animations: settings.animations,
        reduceMotion,
        appActive,
        baseStatus,
        temporaryPose,
        driftMs,
      });
      hasRunAmbientInIdleRef.current = true;
      if (!shouldFire) {
        // Drift exceeded 15s (e.g. device sleep): skip without catch-up and reschedule.
        setAmbientCycle((count) => count + 1);
        return;
      }

      const pose = ambientNextPoseRef.current;
      ambientNextPoseRef.current = pose === "react" ? "cheer" : "react";
      clearTempTimer();
      setTemporaryPose({ kind: "ambient", pose });
      tempTimerRef.current = setTimeout(() => {
        tempTimerRef.current = null;
        setTemporaryPose((current) => (current?.kind === "ambient" ? null : current));
      }, TIMING.AMBIENT_DURATION_MS);
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [settings.animations, reduceMotion, appActive, baseStatus, temporaryPose, ambientCycle, clearTempTimer]);

  const handleFrameLoaded = useCallback((forCharacter: CharacterId, frame: FrameKey) => {
    setLoadedCharacter((prev) => {
      if (prev.id !== forCharacter) {
        return { id: forCharacter, frames: { [frame]: true } };
      }
      if (prev.frames[frame]) {
        return prev;
      }
      return { id: forCharacter, frames: { ...prev.frames, [frame]: true } };
    });
  }, []);

  const currentLoadedFrames = useMemo(
    () => (loadedCharacter.id === characterId ? loadedCharacter.frames : {}),
    [loadedCharacter, characterId],
  );

  const pairKeys = resolvePairFrameKeys(basePose);
  const pairLoaded = Boolean(
    currentLoadedFrames[pairKeys.open] && currentLoadedFrames[pairKeys.closed],
  );

  const blinkAllowed = canBlink({
    animations: settings.animations,
    reduceMotion,
    appActive,
    basePose,
    temporaryPose,
    framesLoaded: pairLoaded,
    online: baseStatus !== "offline",
  });

  useEffect(() => {
    if (!blinkAllowed) {
      setBlinkClosed(false);
      return;
    }

    let cancelled = false;
    let waitTimer: ReturnType<typeof setTimeout> | null = null;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const waitMs = randomBetween(TIMING.BLINK_MIN_MS, TIMING.BLINK_MAX_MS);
      waitTimer = setTimeout(() => {
        if (cancelled) {
          return;
        }
        setBlinkClosed(true);
        closeTimer = setTimeout(() => {
          if (cancelled) {
            return;
          }
          setBlinkClosed(false);
          scheduleBlink();
        }, TIMING.BLINK_CLOSED_MS);
      }, waitMs);
    };

    scheduleBlink();

    return () => {
      cancelled = true;
      if (waitTimer !== null) {
        clearTimeout(waitTimer);
      }
      if (closeTimer !== null) {
        clearTimeout(closeTimer);
      }
      setBlinkClosed(false);
    };
  }, [blinkAllowed]);

  const shouldBreathe =
    baseStatus === "idle" &&
    settings.animations &&
    !reduceMotion &&
    appActive &&
    temporaryPose === null;

  useEffect(() => {
    if (!shouldBreathe) {
      breathProgress.setValue(0);
      return;
    }
    const useNativeDriver = Platform.OS !== "web";
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathProgress, {
          toValue: 1,
          duration: BREATH_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
        Animated.timing(breathProgress, {
          toValue: 0,
          duration: BREATH_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      breathProgress.setValue(0);
    };
  }, [shouldBreathe, breathProgress]);

  const breathTranslateY = useMemo(
    () =>
      breathProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -2.5],
      }),
    [breathProgress],
  );

  const breathScale = useMemo(
    () =>
      breathProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.015],
      }),
    [breathProgress],
  );

  const frameSources = useMemo(() => {
    const sources = {} as Record<FrameKey, ImageSourcePropType>;
    for (const key of ALL_FRAME_KEYS) {
      sources[key] = { uri: assets[key] };
    }
    return sources;
  }, [assets]);

  const activeFrameKey: FrameKey = temporaryPose
    ? temporaryPose.pose
    : blinkClosed && basePose !== "attention"
      ? pairKeys.closed
      : pairKeys.open;

  const characterName = t(`characters.${characterId}.name`);
  const statusText = t(STATUS_A11Y_KEYS[baseStatus]);
  const accessibilityLabel = `${t("accessibility.portraitLabel", { character: characterName })} (${statusText})`;
  const accessibilityValue = { text: statusText };

  const isCompact = Boolean(layout.compact);
  if (isNativeMobileCompact) {
    return null;
  }

  return (
    <>
      {spacerHeight > 0 ? (
        <View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={{ height: spacerHeight, flexShrink: 0 }}
        />
      ) : null}
      <View
        pointerEvents="box-none"
        onLayout={(event) => {
          const nextHeight = event.nativeEvent.layout.height;
          setArtHeight((prev) => (prev === nextHeight ? prev : nextHeight));
          setSpacerHeight((current) =>
            resolveHeaderSpacerHeight(current, nextHeight, minHeaderHeight),
          );
        }}
        style={styles.headerOverlay}
      >
        {artHeight === null || artHeight >= 48 ? (
          <View
            pointerEvents="box-none"
            style={[
              styles.portraitAnchor,
              {
                right: rightOffset,
                top: topOffset,
              },
            ]}
          >
            {celebrateEnabled ? (
              <CompletionSubscriptionBridge onEvent={handleCompletionEvent} />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={accessibilityLabel}
              accessibilityValue={accessibilityValue}
              onPress={handlePress}
              style={({ pressed }) => [
                styles.portraitButton,
                {
                  width: size,
                  height: size,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              <View
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={[styles.portraitFrame, { width: size, height: size }]}
              >
                <Animated.View
                  accessible={false}
                  importantForAccessibility="no-hide-descendants"
                  style={[
                    styles.breathingContainer,
                    {
                      width: size,
                      height: size,
                      transform: [{ translateY: breathTranslateY }, { scale: breathScale }],
                    },
                  ]}
                >
                  {ALL_FRAME_KEYS.map((frameKey) => (
                    <PortraitLayer
                      key={frameKey}
                      characterId={characterId}
                      frameKey={frameKey}
                      source={frameSources[frameKey]}
                      size={size}
                      visible={frameKey === activeFrameKey}
                      onFrameLoaded={handleFrameLoaded}
                    />
                  ))}
                </Animated.View>
              </View>
            </Pressable>
          </View>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  headerOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    overflow: "hidden",
  },
  portraitAnchor: {
    position: "absolute",
  },
  portraitButton: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    overflow: "visible",
  },
  portraitFrame: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  breathingContainer: {
    position: "relative",
  },
  frameImage: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  chatFooterAnchor: {
    height: 28,
    overflow: "visible",
    position: "relative",
  },
  chatFooterPortrait: {
    position: "absolute",
    right: 10,
    top: -10,
    zIndex: 2,
  },
});

const CHAT_FOOTER_PORTRAIT_COMPACT_SIZE = 78;
const CHAT_FOOTER_PORTRAIT_WIDE_SIZE = 88;

export interface CompanionChatFooterProps {
  agentId: string;
  layout: { compact: boolean; platform: string };
}

export function CompanionChatFooter({ agentId, layout }: CompanionChatFooterProps) {
  const { t } = useTranslation(messages);
  const settingsState = useSettings(companionSettings);
  const settings: CompanionSettings =
    settingsState.status === "ready" ? settingsState.values : DEFAULT_COMPANION_SETTINGS;
  const characterId = resolveCharacterId(settings.character);
  const celebrateEnabled =
    settingsState.status === "ready" && settingsState.values.celebrateCompletions;

  const isCompact = Boolean(layout.compact);

  const agent = useAgent(agentId);
  const hosts = useHosts();
  const onlineHostCount = useMemo(
    () => hosts.filter((h) => h.status === "online").length,
    [hosts],
  );

  const baseStatus = useMemo(() => {
    if (!agent) {
      return resolveCompanionStatus({ onlineHostCount, buckets: [] });
    }
    const bucket = classifyAgentBucket(agent);
    return resolveCompanionStatus({
      onlineHostCount: Math.max(1, onlineHostCount),
      buckets: bucket ? [{ key: bucket, items: [{ key: agent.id }] }] : [],
    });
  }, [agent, onlineHostCount]);
  const basePose = basePoseForStatus(baseStatus);

  const [reduceMotion, setReduceMotion] = useState<boolean>(true);
  const [appActive, setAppActive] = useState<boolean>(
    () => AppState.currentState === "active",
  );
  const [temporaryPose, setTemporaryPose] = useState<TemporaryPose | null>(null);
  const [blinkClosed, setBlinkClosed] = useState<boolean>(false);

  const [loadedCharacter, setLoadedCharacter] = useState<{
    id: CharacterId;
    frames: Partial<Record<FrameKey, boolean>>;
  }>(() => ({ id: characterId, frames: {} }));

  const tempTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acceptedTapCountRef = useRef<number>(0);
  const completionStartedAtRef = useRef<number | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const breathProgress = useRef(new Animated.Value(0)).current;

  const clearTempTimer = useCallback(() => {
    if (tempTimerRef.current !== null) {
      clearTimeout(tempTimerRef.current);
      tempTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      setAppActive(nextState === "active");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    setLoadedCharacter((prev) => (prev.id === characterId ? prev : { id: characterId, frames: {} }));
    clearTempTimer();
    completionStartedAtRef.current = null;
    acceptedTapCountRef.current = 0;
    setTemporaryPose(null);
    setBlinkClosed(false);
  }, [characterId, agentId, clearTempTimer]);

  const handleFrameLoaded = useCallback((loadedId: CharacterId, frameKey: FrameKey) => {
    setLoadedCharacter((prev) => {
      if (prev.id !== loadedId) return { id: loadedId, frames: { [frameKey]: true } };
      if (prev.frames[frameKey]) return prev;
      return { id: prev.id, frames: { ...prev.frames, [frameKey]: true } };
    });
  }, []);

  const assets = useMemo(() => getCharacterAssets(characterId), [characterId]);
  const loadedFrames = loadedCharacter.id === characterId ? loadedCharacter.frames : {};
  const pairKeys = resolvePairFrameKeys(basePose);
  const pairLoaded = Boolean(loadedFrames[pairKeys.open] && loadedFrames[pairKeys.closed]);

  const blinkEligible = canBlink({
      animations: settings.animations,
      reduceMotion,
      appActive,
      basePose,
      temporaryPose,
      framesLoaded: pairLoaded,
      online: baseStatus !== "offline",
    });

  useEffect(() => {
    if (!blinkEligible) {
      setBlinkClosed(false);
      return;
    }
    let cancelled = false;
    let waitTimer: ReturnType<typeof setTimeout> | null = null;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleBlink = () => {
      const delay = randomBetween(TIMING.BLINK_MIN_MS, TIMING.BLINK_MAX_MS);
      waitTimer = setTimeout(() => {
        if (cancelled) return;
        setBlinkClosed(true);
        closeTimer = setTimeout(() => {
          if (cancelled) return;
          setBlinkClosed(false);
          scheduleBlink();
        }, TIMING.BLINK_CLOSED_MS);
      }, delay);
    };
    scheduleBlink();
    return () => {
      cancelled = true;
      if (waitTimer !== null) clearTimeout(waitTimer);
      if (closeTimer !== null) clearTimeout(closeTimer);
      setBlinkClosed(false);
    };
  }, [blinkEligible]);

  const shouldBreathe =
    settings.animations &&
    !reduceMotion &&
    appActive &&
    baseStatus !== "offline";

  useEffect(() => {
    if (!shouldBreathe) {
      breathProgress.stopAnimation();
      breathProgress.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathProgress, {
          toValue: 1,
          duration: BREATH_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breathProgress, {
          toValue: 0,
          duration: BREATH_HALF_CYCLE_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      breathProgress.setValue(0);
    };
  }, [shouldBreathe, breathProgress]);

  useEffect(() => () => clearTempTimer(), [clearTempTimer]);

  const handleCompletionEvent = useCallback(
    (event: CompletionEvent) => {
      if (!celebrateEnabled || !appActive || AppState.currentState !== "active") return;
      if (event.agentId && event.agentId !== agentId) return;
      if (seenEventIdsRef.current.has(event.eventId)) return;
      seenEventIdsRef.current.add(event.eventId);
      if (seenEventIdsRef.current.size > MAX_SEEN_EVENT_IDS) {
        const oldest = seenEventIdsRef.current.values().next().value;
        if (oldest !== undefined) seenEventIdsRef.current.delete(oldest);
      }
      if (baseStatus === "permission" || baseStatus === "error") return;
      const { remainingMs, startedAtMs } = resolveCompletionRemainingMs(
        nowMs(),
        completionStartedAtRef.current,
      );
      if (remainingMs <= 0) return;
      completionStartedAtRef.current = startedAtMs;
      clearTempTimer();
      setTemporaryPose({ kind: "completion", pose: "cheer" });
      tempTimerRef.current = setTimeout(() => {
        tempTimerRef.current = null;
        completionStartedAtRef.current = null;
        setTemporaryPose((current) => (current?.kind === "completion" ? null : current));
      }, remainingMs);
    },
    [agentId, appActive, baseStatus, celebrateEnabled, clearTempTimer],
  );

  const handlePress = useCallback(() => {
    const decision = resolveTapReaction(temporaryPose, acceptedTapCountRef.current);
    if (!decision.accepted) return;
    acceptedTapCountRef.current = decision.nextCount;
    completionStartedAtRef.current = null;
    clearTempTimer();
    setTemporaryPose(decision.nextPose);
    tempTimerRef.current = setTimeout(() => {
      tempTimerRef.current = null;
      setTemporaryPose((current) => (current?.kind === "tap" ? null : current));
    }, TIMING.TAP_DURATION_MS);
  }, [temporaryPose, clearTempTimer]);

  const breathTranslateY = useMemo(
    () => breathProgress.interpolate({ inputRange: [0, 1], outputRange: [0, -2.5] }),
    [breathProgress],
  );
  const breathScale = useMemo(
    () => breathProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] }),
    [breathProgress],
  );

  const frameSources = useMemo(() => {
    const sources = {} as Record<FrameKey, ImageSourcePropType>;
    for (const key of ALL_FRAME_KEYS) {
      sources[key] = { uri: assets[key] };
    }
    return sources;
  }, [assets]);

  const size = isCompact ? CHAT_FOOTER_PORTRAIT_COMPACT_SIZE : CHAT_FOOTER_PORTRAIT_WIDE_SIZE;
  const anchorHeight = isCompact ? 28 : 32;
  const portraitTop = isCompact ? -10 : -12;
  const portraitRight = isCompact ? 10 : 16;
  const activeFrameKey: FrameKey = temporaryPose
    ? temporaryPose.pose
    : blinkClosed && basePose !== "attention"
      ? pairKeys.closed
      : pairKeys.open;

  const characterName = t(`characters.${characterId}.name`);
  const statusText = t(STATUS_A11Y_KEYS[baseStatus]);
  const accessibilityLabel = `${t("accessibility.portraitLabel", { character: characterName })} (${statusText})`;

  return (
    <View
      testID="companion-chat-footer"
      pointerEvents="box-none"
      style={[styles.chatFooterAnchor, { height: anchorHeight }]}
    >
      {celebrateEnabled ? <CompletionSubscriptionBridge onEvent={handleCompletionEvent} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ text: statusText }}
        onPress={handlePress}
        style={({ pressed }) => [
          styles.portraitButton,
          styles.chatFooterPortrait,
          { width: size, height: size, top: portraitTop, right: portraitRight, opacity: pressed ? 0.92 : 1 },
        ]}
      >
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.portraitFrame, { width: size, height: size }]}
        >
          <Animated.View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.breathingContainer,
              {
                width: size,
                height: size,
                transform: [{ translateY: breathTranslateY }, { scale: breathScale }],
              },
            ]}
          >
            {ALL_FRAME_KEYS.map((frameKey) => (
              <PortraitLayer
                key={frameKey}
                characterId={characterId}
                frameKey={frameKey}
                source={frameSources[frameKey]}
                size={size}
                visible={frameKey === activeFrameKey}
                onFrameLoaded={handleFrameLoaded}
              />
            ))}
          </Animated.View>
        </View>
      </Pressable>
    </View>
  );
}
