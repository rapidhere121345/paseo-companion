import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Image,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import {
  useTranslation,
  type PluginSurfaceProps,
} from "@getpaseo/plugin/client";
import { currentEffect, portraitSize } from "../shared/appearance";
import type { CompanionSettings } from "../shared/settings";
import { CHARACTER_ASSETS } from "./assets/index";
import { type GlowSignal, colors, mountPreview } from "./composer-glow";
import { messages } from "./i18n";

const frames = {
  idle: "idleOpen",
  running: "busyOpen",
  permission: "attention",
  complete: "cheer",
} as const;
const states = ["idle", "running", "permission", "complete"] as const;
export function AppearancePreview({
  values,
  theme,
  compact,
}: {
  compact: boolean;
  values: CompanionSettings;
  theme: PluginSurfaceProps["theme"];
}) {
  const { t } = useTranslation(messages);
  const [state, setState] = useState<(typeof states)[number]>("running");
  const [reduce, setReduce] = useState(true);
  const [width, setWidth] = useState(0);
  const anchor = useRef<View>(null);
  const native = Platform.OS === "ios" || Platform.OS === "android";
  const style = currentEffect(values);
  const motion = values.animations && !reduce;
  const size = portraitSize(
    values.size,
    native ? compact : width < 510,
    native,
  );
  const docked = !native && values.insideComposer;
  const palette = theme.colors;
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (active) setReduce(v);
      })
      .catch(() => {});
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  const glow = useRef<GlowSignal>({ state: state });
  useEffect(() => {
    glow.current.state = state;
    glow.current.refresh?.();
  }, [state]);
  useEffect(() => {
    if (!native && style !== "off")
      return mountPreview(anchor.current, glow.current, !motion, style);
  }, [native, motion, style]);
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    setBlink(false);
    if (!motion || (state !== "idle" && state !== "running")) return;
    let end: ReturnType<typeof setTimeout> | undefined;
    const timer = setInterval(() => {
      setBlink(true);
      end = setTimeout(() => setBlink(false), 160);
    }, 3200);
    return () => {
      clearInterval(timer);
      clearTimeout(end);
    };
  }, [state, motion]);
  const frame =
    blink && state === "idle"
      ? "idleClosed"
      : blink && state === "running"
        ? "busyClosed"
        : frames[state];
  const portrait = (
    <Image
      source={{ uri: CHARACTER_ASSETS[values.character][frame] }}
      resizeMode="contain"
      fadeDuration={0}
      accessible={false}
      style={[
        { width: size, height: size },
        native
          ? { alignSelf: "flex-end", marginRight: compact ? 10 : 16, marginBottom: 6 }
          : { position: "absolute", right: 12, top: (docked ? 58 : -6) - size, zIndex: 2 },
      ]}
    />
  );
  return (
    <View testID="companion-preview" style={{ padding: 14, gap: 10 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text
          style={{ color: palette.foreground, fontSize: 14, fontWeight: "600" }}
        >
          {t("settings.appearance.preview")}
        </Text>
        <Text style={{ color: palette.foregroundMuted, fontSize: 12 }}>
          {size} {native ? "pt" : "px"}
        </Text>
      </View>
      <View style={{ paddingTop: native ? 0 : docked ? Math.max(18, size - 60) : size + 6 }}>
        {native && portrait}
        <View
          ref={anchor}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{
            height: 96,
            position: "relative",
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 18,
            backgroundColor: palette.surface2,
            padding: 15,
            justifyContent: "space-between",
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              color: palette.foregroundMuted,
              marginRight: docked ? size : 0,
            }}
          >
            {t("settings.appearance.prompt")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={{ color: palette.foregroundMuted, fontSize: 20 }}>
              ＋
            </Text>
            <Text style={{ color: palette.foregroundMuted, fontSize: 20 }}>
              ↑
            </Text>
          </View>
          {!native && portrait}
        </View>
      </View>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}
      >
        {states.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: state === id }}
            onPress={() => setState(id)}
            style={{
              flexGrow: 1,
              minHeight: 38,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 6,
              borderRadius: 12,
              backgroundColor: state === id ? palette.surface2 : "transparent",
              flexDirection: "row",
              gap: 5,
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: colors[id],
              }}
            />
            <Text
              style={{
                fontSize: 12,
                color:
                  state === id ? palette.foreground : palette.foregroundMuted,
              }}
            >
              {t(`settings.appearance.${id}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
