import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRequire = createRequire(import.meta.url);
const ts = repoRequire("typescript");

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const moduleCache = new Map();

let characters;
let settings;
let completionsContract;
let stateMachine;
let serverCompletions;
let serverEntry;

function loadTsModule(relPath) {
  const absTsPath = join(ROOT_DIR, relPath);
  if (moduleCache.has(absTsPath)) {
    return moduleCache.get(absTsPath).exports;
  }
  const sourceText = readFileSync(absTsPath, "utf8");
  const result = ts.transpileModule(sourceText, {
    fileName: absTsPath,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      moduleResolution: ts.ModuleResolutionKind.Node10,
      esModuleInterop: true,
      strict: true,
    },
  });
  assert.equal(
    result.diagnostics?.length ?? 0,
    0,
    `Transpile diagnostics for ${relPath}: ${JSON.stringify(result.diagnostics)}`,
  );
  const mod = { exports: {} };
  moduleCache.set(absTsPath, mod);
  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const target = resolve(dirname(absTsPath), specifier);
      const targetRel = relative(ROOT_DIR, target.endsWith(".ts") ? target : `${target}.ts`);
      return loadTsModule(targetRel);
    }
    return repoRequire(specifier);
  };
  const fn = new Function(
    "exports",
    "require",
    "module",
    "__filename",
    "__dirname",
    result.outputText,
  );
  fn(mod.exports, localRequire, mod, absTsPath, dirname(absTsPath));
  return mod.exports;
}

describe("paseo-companion contracts, state machine & completion broadcaster", () => {
  before(() => {
    characters = loadTsModule("shared/characters.ts");
    settings = loadTsModule("shared/settings.ts");
    completionsContract = loadTsModule("shared/completions.ts");
    stateMachine = loadTsModule("shared/state-machine.ts");
    serverCompletions = loadTsModule("server/completions.ts");
    serverEntry = loadTsModule("index.server.ts");
  });

  describe("shared/characters", () => {
    it("exports expected character IDs and frame keys", () => {
      assert.deepEqual(characters.CHARACTER_IDS, ["whale-girl", "claude-girl", "gemini-girl"]);
      assert.deepEqual(characters.FRAME_KEYS, [
        "idleOpen",
        "idleClosed",
        "busyOpen",
        "busyClosed",
        "attention",
        "react",
        "cheer",
      ]);
    });

    it("resolves valid IDs and falls back to whale-girl", () => {
      assert.equal(characters.resolveCharacterId("whale-girl"), "whale-girl");
      assert.equal(characters.resolveCharacterId("claude-girl"), "claude-girl");
      assert.equal(characters.resolveCharacterId("gemini-girl"), "gemini-girl");
      assert.equal(characters.resolveCharacterId("unknown"), "whale-girl");
      assert.equal(characters.resolveCharacterId(undefined), "whale-girl");
      assert.equal(characters.resolveCharacterId(null), "whale-girl");
      assert.equal(characters.resolveCharacterId(42), "whale-girl");
    });
  });

  describe("shared/settings and shared/completions", () => {
    it("provides valid default device-scoped companion settings", () => {
      assert.deepEqual(settings.DEFAULT_COMPANION_SETTINGS, {
        character: "whale-girl",
        animations: true,
        insideComposer: true,
        size: "large",
        effect: "waves",
        composerGlow: true,
        celebrateCompletions: true,
      });
      assert.equal(settings.companionSettings.id, "companion");
      assert.equal(settings.companionSettings.scope, "device");
      assert.equal(settings.companionSettings.version, 1);

      const partial = settings.CompanionSettingsSchema.parse({
        character: "gemini-girl",
        animations: false,
      });
      assert.deepEqual(partial, {
        character: "gemini-girl",
        animations: false,
        insideComposer: true,
        size: "large",
        effect: "waves",
        composerGlow: true,
        celebrateCompletions: true,
      });
      assert.throws(() => settings.CompanionSettingsSchema.parse({ character: "invalid" }));
    });

    it("defines companion.completions subscription contract", () => {
      assert.equal(completionsContract.companionCompletions.name, "companion.completions");
      assert.deepEqual(completionsContract.companionCompletions.input.parse({}), {});
      assert.deepEqual(
        completionsContract.companionCompletions.event.parse({ eventId: "evt-1", timestamp: 1234 }),
        { eventId: "evt-1", timestamp: 1234 },
      );
    });
  });

  describe("shared/state-machine classification & precedence", () => {
    it("excludes background and closed agents", () => {
      assert.equal(
        stateMachine.isEligibleForegroundAgent({
          status: "running",
          background: true,
          requiresAttention: true,
          attentionReason: "permission",
        }),
        false,
      );
      assert.equal(
        stateMachine.isEligibleForegroundAgent({
          status: "closed",
          background: false,
          requiresAttention: true,
          attentionReason: "error",
        }),
        false,
      );
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "running",
          background: true,
          requiresAttention: true,
          attentionReason: "permission",
        }),
        null,
      );
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "closed",
          requiresAttention: true,
          attentionReason: "error",
        }),
        null,
      );
      assert.equal(stateMachine.isEligibleForegroundAgent({ status: "idle" }), true);
    });

    it("classifies permission, unread error, busy, and ignores acknowledged errors or finished", () => {
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "running",
          requiresAttention: true,
          attentionReason: "permission",
        }),
        "permission",
      );
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "error",
          requiresAttention: true,
          attentionReason: "error",
        }),
        "error",
      );
      // Acknowledged raw status === "error" with requiresAttention: false stays idle.
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "error",
          requiresAttention: false,
          attentionReason: null,
        }),
        null,
      );
      // attentionReason === "finished" does not trigger attention or busy.
      assert.equal(
        stateMachine.classifyAgentBucket({
          status: "idle",
          requiresAttention: true,
          attentionReason: "finished",
        }),
        null,
      );
      assert.equal(stateMachine.classifyAgentBucket({ status: "running" }), "busy");
      assert.equal(stateMachine.classifyAgentBucket({ status: "initializing" }), "busy");
      assert.equal(
        stateMachine.classifyAgentBucket({ status: "idle", backgroundWork: { count: 2 } }),
        "busy",
      );
      assert.equal(
        stateMachine.classifyAgentBucket({ status: "idle", backgroundWork: { count: 0 } }),
        null,
      );
    });

    it("resolves companion status with permission > error > busy > idle > offline", () => {
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 0,
          buckets: ["permission", "error", "busy"],
        }),
        "offline",
      );
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 2,
          buckets: ["busy", "error", "permission"],
        }),
        "permission",
      );
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 1,
          buckets: [{ key: "busy", items: ["a"] }, { key: "error", items: ["b"] }],
        }),
        "error",
      );
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 1,
          buckets: [{ key: "permission", items: [] }, { key: "busy", items: ["a"] }],
        }),
        "busy",
      );
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 1,
          buckets: new Set(),
        }),
        "idle",
      );
      assert.equal(
        stateMachine.resolveCompanionStatus({
          onlineHostCount: 1,
          buckets: { permission: 0, error: false, busy: 1 },
        }),
        "busy",
      );
    });

    it("maps companion statuses to base poses", () => {
      assert.equal(stateMachine.basePoseForStatus("permission"), "attention");
      assert.equal(stateMachine.basePoseForStatus("error"), "attention");
      assert.equal(stateMachine.basePoseForStatus("busy"), "busy");
      assert.equal(stateMachine.basePoseForStatus("idle"), "idle");
      assert.equal(stateMachine.basePoseForStatus("offline"), "idle");
    });
  });

  describe("shared/state-machine interactions, timing & sizing", () => {
    it("computes responsive portrait sizes (96 vs 120)", () => {
      assert.equal(stateMachine.resolvePortraitSize(true, 900), 96);
      assert.equal(stateMachine.resolvePortraitSize(false, 639), 96);
      assert.equal(stateMachine.resolvePortraitSize(false, 640), 120);
      assert.equal(stateMachine.resolvePortraitSize(false, 900), 120);
      assert.equal(stateMachine.resolvePortraitSize(false, 0), 120);
      assert.equal(stateMachine.resolvePortraitSize(false, Number.NaN), 120);
    });

    it("handles tap reactions, interrupts ambient, ignores active tap/completion, cheers every 6th tap", () => {
      let count = 0;
      for (let i = 1; i <= 5; i += 1) {
        const res = stateMachine.resolveTapReaction(null, count);
        assert.equal(res.accepted, true);
        assert.equal(res.nextCount, i);
        assert.deepEqual(res.nextPose, { kind: "tap", pose: "react" });
        count = res.nextCount;
      }

      const sixth = stateMachine.resolveTapReaction(null, count);
      assert.equal(sixth.accepted, true);
      assert.equal(sixth.nextCount, 6);
      assert.deepEqual(sixth.nextPose, { kind: "tap", pose: "cheer" });

      // Interrupts ambient and advances tap counter.
      const interrupted = stateMachine.resolveTapReaction({ kind: "ambient", pose: "react" }, 5);
      assert.equal(interrupted.accepted, true);
      assert.equal(interrupted.nextCount, 6);
      assert.deepEqual(interrupted.nextPose, { kind: "tap", pose: "cheer" });

      // Ignored during active tap or completion.
      const activeTap = { kind: "tap", pose: "react" };
      const ignoredTap = stateMachine.resolveTapReaction(activeTap, 3);
      assert.equal(ignoredTap.accepted, false);
      assert.equal(ignoredTap.nextCount, 3);
      assert.equal(ignoredTap.nextPose, activeTap);

      const activeCompletion = { kind: "completion", pose: "cheer" };
      const ignoredCompletion = stateMachine.resolveTapReaction(activeCompletion, 5);
      assert.equal(ignoredCompletion.accepted, false);
      assert.equal(ignoredCompletion.nextCount, 5);
      assert.equal(ignoredCompletion.nextPose, activeCompletion);
    });

    it("coalesces completion celebrations up to a 6s monotonic cap", () => {
      const first = stateMachine.resolveCompletionRemainingMs(1000, null);
      assert.deepEqual(first, { remainingMs: 2000, startedAtMs: 1000 });

      const second = stateMachine.resolveCompletionRemainingMs(2500, first.startedAtMs);
      assert.deepEqual(second, { remainingMs: 2000, startedAtMs: 1000 });

      const nearCap = stateMachine.resolveCompletionRemainingMs(5500, first.startedAtMs);
      assert.deepEqual(nearCap, { remainingMs: 1500, startedAtMs: 1000 });

      const atCap = stateMachine.resolveCompletionRemainingMs(7000, first.startedAtMs);
      assert.deepEqual(atCap, { remainingMs: 0, startedAtMs: 1000 });

      const pastCap = stateMachine.resolveCompletionRemainingMs(9000, first.startedAtMs);
      assert.deepEqual(pastCap, { remainingMs: 0, startedAtMs: 1000 });

      // Clock skew protection.
      const skew = stateMachine.resolveCompletionRemainingMs(900, 1000);
      assert.deepEqual(skew, { remainingMs: 2000, startedAtMs: 1000 });
    });

    it("enforces ambient idle-only and <= 15s drift guard", () => {
      const base = {
        animations: true,
        reduceMotion: false,
        appActive: true,
        baseStatus: "idle",
        temporaryPose: null,
        driftMs: 0,
      };
      assert.equal(stateMachine.shouldRunAmbient(base), true);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, driftMs: 15000 }), true);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, driftMs: 15001 }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, driftMs: -1 }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, driftMs: Number.NaN }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, baseStatus: "busy" }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, baseStatus: "offline" }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, baseStatus: "permission" }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, baseStatus: "error" }), false);
      assert.equal(
        stateMachine.shouldRunAmbient({ ...base, temporaryPose: { kind: "tap", pose: "react" } }),
        false,
      );
      assert.equal(stateMachine.shouldRunAmbient({ ...base, animations: false }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, reduceMotion: true }), false);
      assert.equal(stateMachine.shouldRunAmbient({ ...base, appActive: false }), false);
    });

    it("enforces blink eligibility and resolves frame keys", () => {
      const baseBlink = {
        animations: true,
        reduceMotion: false,
        appActive: true,
        basePose: "idle",
        temporaryPose: null,
        framesLoaded: true,
      };
      assert.equal(stateMachine.canBlink(baseBlink), true);
      assert.equal(stateMachine.canBlink({ ...baseBlink, basePose: "busy" }), true);
      assert.equal(stateMachine.canBlink({ ...baseBlink, basePose: "attention" }), false);
      assert.equal(stateMachine.canBlink({ ...baseBlink, framesLoaded: false }), false);
      assert.equal(
        stateMachine.canBlink({ ...baseBlink, temporaryPose: { kind: "completion", pose: "cheer" } }),
        false,
      );
      assert.equal(stateMachine.canBlink({ ...baseBlink, reduceMotion: true }), false);
      assert.equal(stateMachine.canBlink({ ...baseBlink, animations: false }), false);
      assert.equal(stateMachine.canBlink({ ...baseBlink, appActive: false }), false);
      assert.equal(stateMachine.canBlink({ ...baseBlink, online: false }), false);

      assert.deepEqual(stateMachine.resolvePairFrameKeys("idle"), {
        open: "idleOpen",
        closed: "idleClosed",
      });
      assert.deepEqual(stateMachine.resolvePairFrameKeys("busy"), {
        open: "busyOpen",
        closed: "busyClosed",
      });
      assert.deepEqual(stateMachine.resolvePairFrameKeys("attention"), {
        open: "attention",
        closed: "attention",
      });

      assert.equal(stateMachine.resolveDisplayedFrameKey("idle", null, false), "idleOpen");
      assert.equal(stateMachine.resolveDisplayedFrameKey("idle", null, true), "idleClosed");
      assert.equal(stateMachine.resolveDisplayedFrameKey("busy", null, false), "busyOpen");
      assert.equal(stateMachine.resolveDisplayedFrameKey("busy", null, true), "busyClosed");
      assert.equal(stateMachine.resolveDisplayedFrameKey("attention", null, true), "attention");
      assert.equal(
        stateMachine.resolveDisplayedFrameKey("idle", { kind: "tap", pose: "react" }, true),
        "react",
      );
      assert.equal(
        stateMachine.resolveDisplayedFrameKey("busy", { kind: "completion", pose: "cheer" }, false),
        "cheer",
      );
    });

    it("computes deficit spacer height with 1-step convergence across 0, 1, 2, and multi-row headers", () => {
      const minHeader = 128; // 120 + 8
      const gap = 2;

      // 0 rows: reserves 126px spacer; next layout measures 126 -> stays 126 (within deadband).
      const s0 = stateMachine.resolveHeaderSpacerHeight(0, 0, minHeader, gap);
      assert.equal(s0, 126);
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s0, s0, minHeader, gap), s0);

      // 1 row (32pt): reserves 94px; next layout measures 32 + 2 + 94 = 128 -> fixed point!
      const s1 = stateMachine.resolveHeaderSpacerHeight(0, 32, minHeader, gap);
      assert.equal(s1, 94);
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s1, 32 + gap + s1, minHeader, gap), s1);

      // 2 rows (68pt, user's desktop header): reserves 58px; next layout measures 68 + 2 + 58 = 128 -> fixed point!
      const s2 = stateMachine.resolveHeaderSpacerHeight(0, 68, minHeader, gap);
      assert.equal(s2, 58);
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s2, 68 + gap + s2, minHeader, gap), s2);
      // Subpixel jitter (+/-1px) stays stable with no oscillation:
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s2, 68 + gap + s2 + 1, minHeader, gap), s2);
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s2, 68 + gap + s2 - 1, minHeader, gap), s2);

      // 5+ rows (200pt): collapses spacer cleanly to 0 and stays 0!
      assert.equal(stateMachine.resolveHeaderSpacerHeight(s2, 200 + gap + s2, minHeader, gap), 0);
      assert.equal(stateMachine.resolveHeaderSpacerHeight(0, 200, minHeader, gap), 0);
    });
  });

  describe("server/completions and index.server", () => {
    it("ignores failed, canceled, and background turns", () => {
      const events = [];
      const broadcaster = new serverCompletions.CompletionBroadcaster();
      const controller = new AbortController();
      broadcaster.subscribe((e) => events.push(e), controller.signal);

      assert.equal(
        broadcaster.onTurnAfter({
          agent: { background: false },
          outcome: { kind: "failed", error: { message: "boom" } },
        }),
        null,
      );
      assert.equal(
        broadcaster.onTurnAfter({
          agent: { background: false },
          outcome: { kind: "canceled", reason: "user" },
        }),
        null,
      );
      assert.equal(
        broadcaster.onTurnAfter({
          agent: { background: true },
          outcome: { kind: "completed" },
        }),
        null,
      );
      assert.equal(events.length, 0);
      controller.abort();
    });

    it("emits one unique event per completed foreground turn and cleans up on abort/dispose", () => {
      let seq = 0;
      let tick = 1000;
      const broadcaster = new serverCompletions.CompletionBroadcaster({
        generateId: () => `evt-${++seq}`,
        now: () => ++tick,
      });

      const sub1Events = [];
      const sub2Events = [];
      const c1 = new AbortController();
      const c2 = new AbortController();
      const c3Aborted = new AbortController();
      c3Aborted.abort();

      // Failing subscriber must not break healthy subscribers.
      const cThrow = new AbortController();
      broadcaster.subscribe(() => {
        throw new Error("sync boom");
      }, cThrow.signal);
      broadcaster.subscribe(async () => {
        throw new Error("async boom");
      }, cThrow.signal);

      broadcaster.subscribe((e) => sub1Events.push(e), c1.signal);
      broadcaster.subscribe((e) => sub2Events.push(e), c2.signal);
      broadcaster.subscribe(() => {
        throw new Error("already aborted should never register");
      }, c3Aborted.signal);

      assert.equal(broadcaster.subscriberCount, 4);

      const emitted1 = broadcaster.onTurnAfter({
        agent: { background: false },
        outcome: { kind: "completed" },
      });
      assert.deepEqual(emitted1, { eventId: "evt-1", timestamp: 1001 });
      assert.deepEqual(sub1Events, [{ eventId: "evt-1", timestamp: 1001 }]);
      assert.deepEqual(sub2Events, [{ eventId: "evt-1", timestamp: 1001 }]);

      c1.abort();
      assert.equal(broadcaster.subscriberCount, 3);

      const emitted2 = broadcaster.onTurnAfter({
        agent: { background: false },
        outcome: { kind: "completed" },
      });
      assert.deepEqual(emitted2, { eventId: "evt-2", timestamp: 1002 });
      assert.equal(sub1Events.length, 1);
      assert.equal(sub2Events.length, 2);

      broadcaster.dispose();
      assert.equal(broadcaster.subscriberCount, 0);
      broadcaster.onTurnAfter({
        agent: { background: false },
        outcome: { kind: "completed" },
      });
      assert.equal(sub2Events.length, 2);
    });

    it("wires index.server.ts synchronously for subscription lifetime and cleans up properly", async () => {
      let hookHandler = null;
      let hookUnsubscribed = false;
      let subHandler = null;

      const fakeServer = {
        addHook(name, handler) {
          assert.equal(name, "agent.turn.after");
          hookHandler = handler;
          return () => {
            hookUnsubscribed = true;
          };
        },
        handle(contract, handler) {
          assert.equal(contract.name, "companion.completions");
          subHandler = handler;
        },
      };

      const cleanup = serverEntry.default(fakeServer);
      assert.equal(typeof cleanup, "function");
      assert.ok(hookHandler);
      assert.ok(subHandler);

      const pushed = [];
      const controller = new AbortController();
      const handlerResult = subHandler(
        {},
        {
          paseo: {},
          signal: controller.signal,
          push: async (event) => {
            pushed.push(event);
          },
        },
      );
      // Critical Paseo 0.18.2 contract: handler must return synchronously (undefined, not Promise).
      assert.equal(handlerResult, undefined);

      await hookHandler(
        { agent: { background: false }, turnId: "t1", outcome: { kind: "completed" } },
        { paseo: {}, signal: new AbortController().signal },
      );
      assert.equal(pushed.length, 1);
      assert.equal(typeof pushed[0].eventId, "string");
      assert.equal(typeof pushed[0].timestamp, "number");

      cleanup();
      assert.equal(hookUnsubscribed, true);

      await hookHandler(
        { agent: { background: false }, turnId: "t2", outcome: { kind: "completed" } },
        { paseo: {}, signal: new AbortController().signal },
      );
      assert.equal(pushed.length, 1);
    });
  });
});

describe("composer waves", () => {
  const {resolveGlowState, mountGlow} = loadTsModule("client/composer-glow.ts");
  const cheer = {kind:"completion",pose:"cheer"};
  it("keeps attention and new turns ahead of celebrations", () => {
    assert.equal(resolveGlowState("permission",cheer,"running"), "permission");
    assert.equal(resolveGlowState("idle",cheer,"error"), "error");
    assert.equal(resolveGlowState("busy",cheer,"running"), "running");
    assert.equal(resolveGlowState("idle",cheer,"idle"), "complete");
    assert.equal(resolveGlowState("busy",null,"idle"), "background");
    assert.equal(resolveGlowState("idle",{kind:"tap",pose:"cheer"},"idle"), "idle");
  });
  it("skips native hosts and supports opting out on older settings", () => {
    assert.equal(mountGlow({}, {state:"idle"}, false), undefined);
    assert.equal(settings.CompanionSettingsSchema.parse({composerGlow:false}).composerGlow,false);
  });
});

it("matches CSS round, squircle and elliptical corner profiles", () => {
  const {cornerCurve} = loadTsModule("client/composer-glow.ts");
  for (const [shape,n] of [["round",2],["superellipse(2)",4],["bevel",1]]) {
    const points = cornerCurve(28,14,shape);
    assert.deepEqual(points[0],{x:0,y:14});
    assert.deepEqual(points.at(-1),{x:28,y:0});
    for (const {x,y} of points) {
      assert.ok(Math.abs((1-x/28)**n+(1-y/14)**n-1)<1e-9);
    }
  }
});

describe("appearance preferences", () => {
  const { portraitSize, currentEffect, SIZES } = loadTsModule("shared/appearance.ts");
  it("defaults to Large and Wave on web and respects explicit choices", () => {
    const { EFFECTS } = loadTsModule("shared/appearance.ts");
    assert.deepEqual(EFFECTS, ["off", "waves", "snow"]);
    const defaults = settings.DEFAULT_COMPANION_SETTINGS;
    assert.equal(defaults.size, "large");
    assert.equal(currentEffect(defaults), "waves");
    for (const effect of EFFECTS) {
      assert.equal(currentEffect({ effect, composerGlow: true }), effect);
      assert.equal(currentEffect({ effect, composerGlow: false }), "off");
    }
  });
  it("migrates the retired effect without losing device preferences", () => {
    const old = { effect: "stars", size: "xl", character: "claude-girl", animations: false };
    const parsed = settings.CompanionSettingsSchema.parse(old);
    assert.deepEqual(parsed, { ...settings.DEFAULT_COMPANION_SETTINGS, ...old, effect: "waves" });
    assert.throws(() => settings.CompanionSettingsSchema.parse({ effect: "unknown" }));
  });
  it("keeps the original native footer sizes at Large and supports all four sizes", () => {
    for (const [compact, original] of [[true, 78], [false, 118]]) {
      assert.equal(portraitSize("large", compact, true), original);
      const sizes = SIZES.map(preset => portraitSize(preset, compact, true));
      assert.ok(sizes.slice(1).every((size, i) => size > sizes[i]));
    }
  });
  it("keeps previous web dimensions in medium and grows each default by 15%", () => {
    for (const [compact, previous] of [[false,96],[true,72]]) {
      const sizes = SIZES.map(preset => portraitSize(preset, compact));
      assert.equal(sizes[1],previous);
      assert.equal(sizes[2],Math.round(previous*1.15));
      assert.ok(sizes.slice(1).every((size, i) => size > sizes[i]));
    }
    assert.throws(() => settings.CompanionSettingsSchema.parse({ size: "unknown" }));
  });
});

describe("wave transitions", () => {
  const { waveMotion, colors } = loadTsModule("client/composer-glow.ts");
  it("runs a 3.6s pass and rests only the pulse for another 1.2s", () => {
    const step = waveMotion("running");
    const at = seconds => step("running", seconds, false);
    assert.ok(Math.abs(at(1.8).focus - 0.5) < 1e-6);
    const rest = at(1.8);
    assert.equal(rest.focus, null);
    const end = at(1.19);
    assert.equal(end.focus, null);
    assert.ok(end.phase > rest.phase);
    assert.ok(Math.abs(at(0.02).focus + 0.2) < 0.005);
  });
  it("keeps phase, color and amplitude continuous during rapid status changes", () => {
    const step = waveMotion("idle");
    const start = step("idle", 0.15, false);
    const first = step("running", 0, false);
    assert.equal(first.color, start.color);
    assert.equal(first.height, start.height);
    assert.equal(first.phase, start.phase);
    const mid = step("running", 0.12, false);
    assert.ok(mid.height > start.height && mid.height < waveMotion("running")("running", 0, true).height);
    assert.ok(mid.phase > first.phase);
    const interrupted = step("permission", 0, false);
    assert.equal(interrupted.color, mid.color);
    assert.equal(interrupted.phase, mid.phase);
    assert.equal(interrupted.height, mid.height);
    assert.equal(step("permission", 2, false).color, colors.permission);
  });
  it("uses the target palette immediately without movement under reduced motion", () => {
    const step = waveMotion("idle");
    const frame = step("running", 0.5, true);
    assert.equal(frame.phase, 0);
    assert.equal(frame.color, colors.running);
    assert.equal(step("complete", 1, true).age, 0);
  });
});
