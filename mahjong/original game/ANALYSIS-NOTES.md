# Mahjong XAPK analysis — notes & manual steps

Target: `mahjong/mahjong+13+tiles-real+mahjong_6.1.3_APKPure.xapk`
Package: `com.poesysoul.mahjong13tiles_anzhuo` (v6.1.3, versionCode 35, minSdk 24, targetSdk 36)

## What is already done

- XAPK unpacked to `mahjong/extracted/` (base APK + arm64_v8a + en/zh/mdpi splits + manifest.json).
- REA CLI 7.2.0 works via Node 22 (`~/.nvm/versions/node/v22.24.0/bin`).
- `inspect-apk-signature` succeeded: v2 + v3 signed, cert `CN=Android, O=Google Inc.` (debug-style cert),
  sha256 `7d040428bb2f9e874ef350e3db707e5edf6a31f018696f5b4b99d82d85ba3c12`, no v1, no rotation.
- Native lib identified: `lib/arm64-v8a/libMyGame.so` (15.6 MB, stripped ELF aarch64) — Cocos2d-x C++ game.
- Exported game data tables found in the .so (mahjong scoring/fan tables).

## Blockers (need manual setup)

### 1. Android DEX/class/method inspection (REA `inspect-android-package`, `search-android-classes`, ...)

REA's Android provider needs a caller-supplied headless JADX MCP JAR and Java 17+.

- Current Java: max 16 (`/Library/Java/JavaVirtualMachines/adoptopenjdk-16.jdk`), plus Java 8.
- `REA_JADX_MCP_JAR` is not set.

Manual steps:

1. Install a full JDK 17+ (e.g. `brew install --cask temurin@17` or `temurin@21`).
2. Download the JAR:
   `https://github.com/1013503897/jadx-headless-mcp/releases/download/v0.8.0/jadx-headless-mcp-0.8.0-all.jar`
3. Verify SHA-256: `4b9a01c23845c123c217840182d2b5f2c26a7ca20dec3d08810b310fc80a2372`
4. Export `REA_JADX_MCP_JAR=/absolute/path/to/jadx-headless-mcp-0.8.0-all.jar`
   and `JAVA_HOME` pointing at the JDK 17+.
5. Re-run: `rea inspect-android-package mahjong/extracted/com.poesysoul.mahjong13tiles_anzhuo.apk --detail summary --evidence_output mahjong/rea-evidence/android-package.json`

### 2. Native decompilation (optional)

Ghidra / Hopper / IDA / Kuna are not configured. Static ELF parsing + `nm`/`strings` is being used instead.

## What is being done without those

- ELF section/symbol parsing of `libMyGame.so` (exported tables, JNI exports, engine strings).
- DEX string/class-name extraction with local Python (no JADX).
- Asset inventory (tiles, sounds, fonts, data files).
