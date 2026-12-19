import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as jsx from "react/jsx-runtime";

function load(file, modules) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const entry = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  new Function("exports", "require", entry)(exports, key => modules[key]);
  return exports;
}

function flatten(node) {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (!node?.props) return [];
  return [node, ...flatten(node.props.children)];
}

describe("platform support", () => {
  it("registers the portrait only in the scrolling footer even when a composer track exists", () => {
    const Footer = () => null;
    const entry = load("index.client.tsx", {
      "./client/i18n": { messages: { message: key => key } },
      "./client/companion-sidebar": { CompanionChatFooter: Footer },
      "./client/settings-screen": { CompanionSettingsScreen: () => null },
    });
    const surfaces = new Map();
    const add = name => ({ Component }) => {
      surfaces.set(name, Component);
      return () => surfaces.delete(name);
    };
    const remove = entry.default({
      addChatFooterItem: add("footer"),
      addComposerPillItem: add("track"),
      addSettingsScreen: add("settings"),
    });
    assert.equal(surfaces.has("track"), false);
    assert.equal(surfaces.get("footer"), Footer);
    remove();
    assert.equal(surfaces.size, 0);
  });

  for (const os of ["ios", "android", "web"]) {
    it(os + " shows the right settings and resets only supported preferences", () => {
      const native = os !== "web";
      const values = {
        size: "xl", effect: "snow", insideComposer: true, composerGlow: true,
        character: "whale-girl", animations: false,
      };
      let saved;
      const modules = {
        react: { useMemo: fn => fn() },
        "react/jsx-runtime": jsx,
        "react-native": {
          Platform: { OS: os }, StyleSheet: { create: x => x },
          Image: "Image", Pressable: "Pressable", View: "View", Text: "Text",
        },
        "@getpaseo/plugin/client": {
          useTranslation: () => ({ t: key => key }),
          useSettings: () => ({ status: "ready", values, save: next => { saved = next; } }),
        },
        "@getpaseo/plugin/client/ui": new Proxy({}, { get: (_, key) => key }),
        "../shared/characters": { CHARACTER_IDS: [], resolveCharacterId: x => x },
        "../shared/appearance": load("shared/appearance.ts", {}),
        "../shared/settings": { DEFAULT_COMPANION_SETTINGS: { size: "large", effect: "waves", composerGlow: true } },
        "./assets/index": {},
        "./appearance-preview": { AppearancePreview: "Preview" },
        "./i18n": {},
      };
      const { CompanionSettingsScreen } = load("client/settings-screen.tsx", modules);
      const tree = flatten(CompanionSettingsScreen({ layout: { compact: true }, theme: { colors: {} } }));
      assert.ok(tree.some(n => n.type === "Preview"));
      for (const key of ["settings.appearance.effect", "settings.insideComposer.label"]) {
        assert.equal(tree.some(n => n.props.label === key), !native);
      }
      const reset = native ? "settings.appearance.resetSize" : "settings.appearance.reset";
      tree.find(n => n.type === "Pressable" && n.props.children?.props?.children === reset).props.onPress();
      assert.deepEqual(saved, { ...values, size: "large", effect: native ? "snow" : "waves" });
    });
  }
});
