import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const CHARACTER_FILES = {
  "whale-girl": {
    file: "client/assets/whale-girl.generated.ts",
    constName: "WHALE_GIRL_FRAMES",
    licenseToken: "MIT",
  },
  "claude-girl": {
    file: "client/assets/claude-girl.generated.ts",
    constName: "CLAUDE_GIRL_FRAMES",
    licenseToken: "CC BY-NC-SA 4.0",
  },
  "gemini-girl": {
    file: "client/assets/gemini-girl.generated.ts",
    constName: "GEMINI_GIRL_FRAMES",
    licenseToken: "CC BY-NC-SA 4.0",
  },
};

const EXPECTED_FRAMES = [
  "idleOpen",
  "idleClosed",
  "busyOpen",
  "busyClosed",
  "attention",
  "react",
  "cheer",
];

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DATA_URI_PREFIX = "data:image/png;base64,";

function parseGeneratedFrames(tsSource, constName) {
  const exportHeader = `export const ${constName} = {`;
  assert.ok(tsSource.includes(exportHeader), `Missing export ${constName}`);

  const frames = {};
  const entryRegex = /^\s*([a-zA-Z0-9_]+):\s*"([^"]+)",?\s*$/gm;
  let match;
  while ((match = entryRegex.exec(tsSource)) !== null) {
    frames[match[1]] = match[2];
  }
  return frames;
}

test("MANIFEST.json and generated asset modules match PNG bytes, SHA-256, and dimensions", () => {
  const manifestPath = path.join(REPO_ROOT, "assets", "MANIFEST.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  assert.equal(manifest.targetSize, 256);
  assert.ok(manifest.generatorVersion, "Missing generatorVersion");
  assert.ok(manifest.pillowVersion, "Missing pillowVersion");

  let observedRawTotal = 0;
  let observedB64Total = 0;

  for (const [charId, spec] of Object.entries(CHARACTER_FILES)) {
    const charManifest = manifest.characters[charId];
    assert.ok(charManifest, `Missing character ${charId} in MANIFEST.json`);

    const tsPath = path.join(REPO_ROOT, spec.file);
    const tsSource = fs.readFileSync(tsPath, "utf8");

    assert.ok(
      tsSource.includes(spec.licenseToken),
      `${spec.file} must include license header (${spec.licenseToken})`
    );
    assert.ok(
      !/(?:\bimport\b|\bfunction\b|=>|\beval\b)/.test(tsSource),
      `${spec.file} must contain pure string constants with zero executable logic`
    );

    const parsedFrames = parseGeneratedFrames(tsSource, spec.constName);
    assert.deepEqual(
      Object.keys(parsedFrames).sort(),
      [...EXPECTED_FRAMES].sort(),
      `Unexpected frame keys in ${spec.file}`
    );

    let charRawTotal = 0;
    let charB64Total = 0;

    for (const frameKey of EXPECTED_FRAMES) {
      const dataUri = parsedFrames[frameKey];
      assert.ok(
        dataUri.startsWith(DATA_URI_PREFIX),
        `${charId}.${frameKey} must start with ${DATA_URI_PREFIX}`
      );

      const b64Payload = dataUri.slice(DATA_URI_PREFIX.length);
      const pngBytes = Buffer.from(b64Payload, "base64");

      assert.equal(
        pngBytes.subarray(0, 8).compare(PNG_MAGIC),
        0,
        `${charId}.${frameKey} must have valid PNG magic bytes`
      );

      // Parse PNG IHDR width & height (bytes 16..24, big-endian uint32)
      assert.equal(pngBytes.subarray(12, 16).toString("ascii"), "IHDR");
      const width = pngBytes.readUInt32BE(16);
      const height = pngBytes.readUInt32BE(20);
      assert.equal(width, 256, `${charId}.${frameKey} width must be 256`);
      assert.equal(height, 256, `${charId}.${frameKey} height must be 256`);

      const sha256 = crypto.createHash("sha256").update(pngBytes).digest("hex");
      const frameMeta = charManifest.frames[frameKey];
      assert.ok(frameMeta, `Missing ${charId}.frames.${frameKey} in MANIFEST.json`);
      assert.equal(frameMeta.width, 256);
      assert.equal(frameMeta.height, 256);
      assert.equal(frameMeta.bytes, pngBytes.length);
      assert.equal(frameMeta.base64Bytes, b64Payload.length);
      assert.equal(frameMeta.sha256, sha256);
      assert.ok(
        fs.existsSync(path.join(REPO_ROOT, frameMeta.source)),
        `Source file missing: ${frameMeta.source}`
      );

      charRawTotal += pngBytes.length;
      charB64Total += b64Payload.length;
    }

    assert.equal(charManifest.totalRawBytes, charRawTotal);
    assert.equal(charManifest.totalBase64Bytes, charB64Total);
    observedRawTotal += charRawTotal;
    observedB64Total += charB64Total;
  }

  assert.equal(manifest.totalRawBytes, observedRawTotal);
  assert.equal(manifest.totalBase64Bytes, observedB64Total);
});

test("client/assets/index.ts exports CHARACTER_ASSETS and getCharacterAssets", () => {
  const indexPath = path.join(REPO_ROOT, "client/assets/index.ts");
  const source = fs.readFileSync(indexPath, "utf8");
  assert.match(
    source,
    /import type \{ CharacterFrames, CharacterId \} from "\.\.\/\.\.\/shared\/characters";/
  );
  assert.match(
    source,
    /export const CHARACTER_ASSETS: Readonly<Record<CharacterId, CharacterFrames>>/
  );
  assert.match(
    source,
    /export function getCharacterAssets\(id: CharacterId\): CharacterFrames/
  );
});

test("blink-pair alpha equality, non-eye pixel parity, and non-empty dimensions via Pillow", () => {
  const pyCheck = `
import base64, hashlib, io, json, re
from pathlib import Path
from PIL import Image

root = Path(${JSON.stringify(REPO_ROOT)})
manifest = json.loads((root / "assets" / "MANIFEST.json").read_text("utf-8"))

files = {
    "whale-girl": root / "client/assets/whale-girl.generated.ts",
    "claude-girl": root / "client/assets/claude-girl.generated.ts",
    "gemini-girl": root / "client/assets/gemini-girl.generated.ts",
}

pattern = re.compile(r'^\\s*([a-zA-Z0-9_]+):\\s*"data:image/png;base64,([^"]+)",?\\s*$', re.M)

for cid, path in files.items():
    decoded = {}
    for key, b64 in pattern.findall(path.read_text("utf-8")):
        raw = base64.b64decode(b64)
        with Image.open(io.BytesIO(raw)) as im:
            assert im.size == (256, 256), f"{cid}.{key} size {im.size}"
            rgba = im.convert("RGBA")
        alpha = rgba.getchannel("A").tobytes()
        alpha_sha = hashlib.sha256(alpha).hexdigest()
        assert alpha_sha == manifest["characters"][cid]["frames"][key]["alphaSha256"], (
            f"{cid}.{key} alphaSha256 mismatch"
        )
        # Ensure non-empty artwork (at least some opaque pixels)
        assert any(a > 0 for a in alpha), f"{cid}.{key} is completely transparent"
        decoded[key] = (rgba, alpha)

    for open_k, closed_k in [("idleOpen", "idleClosed"), ("busyOpen", "busyClosed")]:
        o_rgba, o_alpha = decoded[open_k]
        c_rgba, c_alpha = decoded[closed_k]
        assert o_alpha == c_alpha, f"{cid} {open_k}/{closed_k} alpha channels differ"
        # Also verify decoded open/closed match 256px LANCZOS source parity everywhere source is identical
        src_o = Image.open(root / manifest["characters"][cid]["frames"][open_k]["source"]).convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
        src_c = Image.open(root / manifest["characters"][cid]["frames"][closed_k]["source"]).convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
        so, sc = src_o.tobytes(), src_c.tobytes()
        do, dc = o_rgba.tobytes(), c_rgba.tobytes()
        shimmer = sum(1 for i in range(0, len(so), 4) if so[i:i+4] == sc[i:i+4] and do[i:i+4] != dc[i:i+4])
        assert shimmer == 0, f"{cid} {open_k}/{closed_k} has {shimmer} non-eye shimmer pixels"
`;

  execFileSync("python3", ["-c", pyCheck], { encoding: "utf8" });
});
