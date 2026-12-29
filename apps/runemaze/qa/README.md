# RuneMaze Stage 2 verification

[Web bundle](../dist/web/runemaze-web.zip) · [Title](title.png) · [Boss](boss.png) · [Live share card](share.png) · [Mobile](mobile-sheet.png) · [Desktop](desktop-sheet.png)

Serve the extracted web directory over HTTP to play. The game loads the Three.js r174 modules locally. Each platform contains 13 files. The size column counts the uncompressed payload, excluding archives.

| Target | Bytes | ZIP bytes |
| --- | ---: | ---: |
| web | 910,094 | [249,918](../dist/web/runemaze-web.zip) |
| ios | 913,221 | — |
| poki | 864,224 | — |
| taptap_cn | 867,026 | [235,862](../dist/taptap_cn/runemaze-taptap-h5-v1.0.0.zip) |
| xhs | 864,605 | [234,845](../dist/xhs/runemaze-xhs-v1.0.0.zip) |
| 233 | 864,605 | [234,845](../dist/233/runemaze-233-v1.0.0.zip) |
| android | 910,098 | — |

## Local checks

The complete console output is in [red-green.log](red-green.log). The Stage 2 regression reproduced the boss leak leaving zero HP. The fixed result left eight. The campaign bot cleared all 12 stages. The localization check covered 167 keys in each of ten languages.

- [Build checks and SHA-256 hashes](builds.log) cover all seven release outputs. I compared the rebuilt web and TapTap files with these hashes after the browser suites.
- [Production Chrome smoke](production.log) used Microsoft Basic Render Driver. Chrome wave 1, 120 frames, median interval 31.00 ms, average 31.2 fps. The sample measures animation callbacks. Software WebGL paces scene rendering separately.
- [Browser tests](e2e.log) cover real touch and mouse controls, bottom-right 2×2 placement on both viewports, all 40 language and deck combinations, build and draft restoration, boss charge, store and ad mocks, and PNG export.
- [Renderer stress test](stress.log) covered all tower types together and three cycles through all four realms. Disabling the optional adapter identification extension exercised the full lighting path on the same software renderer. The highest sampled main pass was 86 draw calls. The full lighting path stabilized at 53 geometries and 30 textures. These counters cannot rule out every possible leak.
- [Playtest plans](plans.log) and [mobile](mobile/report.json) and [desktop](desktop/report.json) reports use the published controls and read-only QA state.
- The simulator screenshot check accepted [the Chrome trial title](title.png) and rejected four blank fixtures and a simulated popup. The protected native source, configuration files, and both icons were checked against pre-migration hashes.

This Windows workspace had no Git metadata. Hosted GitHub Actions status, Xcode simulator launch, live StoreKit transactions, platform ad inventory, and physical-device performance remain unverified. No upload was performed.

## File inventory

### Sources, build tools and workflows

```text
../../.github/workflows/runemaze-ci.yml
README.md
vendor/three.core.min.js
vendor/THREE-LICENSE.txt
src/audio/sound.js
src/core/engine.js
src/game.css
src/i18n/translations.js
src/main.js
src/platform/qa.js
src/platform/sliders.js
src/platform/tap.js
src/render3d/biomes3d.js
src/render3d/enemies3d.js
src/render3d/scene3d.js
src/render3d/textures3d.js
src/render3d/towers3d.js
src/render3d/vfx3d.js
src/render3d/walls3d.js
src/visual_proof.html
tests/kernel.test.mjs
tests/launch_frames.py
tests/playtest_plans.py
tests/release_smoke.py
tests/run_e2e_browser.py
tests/scene_stress.py
tools/build_platform.py
tools/check_l10n.py
tools/check_sim_launch.py
tools/ios_testflight.py
tools/render_visual_proof.py
tools/verify_builds.py
```

The migration removed the temporary `visual-v2/` tree and the obsolete `src/render/art.js` and `src/render/vfx.js` files. The pre-existing vendored Three.js renderer was retained.

### Runtime files per platform

```text
game.css
game.js
index.html
render3d/biomes3d.js
render3d/enemies3d.js
render3d/scene3d.js
render3d/textures3d.js
render3d/towers3d.js
render3d/vfx3d.js
render3d/walls3d.js
vendor/THREE-LICENSE.txt
vendor/three.core.min.js
vendor/three.module.min.js
```

### Test evidence

```text
qa/README.md
qa/boss.png
qa/builds.log
qa/chapter4.png
qa/colossal.png
qa/combat.png
qa/continue.png
qa/desktop-sheet.html
qa/desktop-sheet.png
qa/desktop.png
qa/desktop/01-title.png
qa/desktop/02-guide.png
qa/desktop/03-invalid.png
qa/desktop/04-block.png
qa/desktop/05-solar.png
qa/desktop/06-skip.png
qa/desktop/07-inspect.png
qa/desktop/08-upgrade.png
qa/desktop/09-wave.png
qa/desktop/10-reload.png
qa/desktop/11-campaign.png
qa/desktop/12-restart.png
qa/desktop/13-hold.png
qa/desktop/14-hint.png
qa/desktop/plan.json
qa/desktop/report.json
qa/difficulty.png
qa/draft.png
qa/drag.png
qa/e2e.log
qa/edge1280.png
qa/edge390.png
qa/guide.png
qa/hint.png
qa/inspector.png
qa/mobile-sheet.html
qa/mobile-sheet.png
qa/mobile/01-title.png
qa/mobile/02-guide.png
qa/mobile/03-invalid.png
qa/mobile/04-block.png
qa/mobile/05-solar.png
qa/mobile/06-skip.png
qa/mobile/07-inspect.png
qa/mobile/08-upgrade.png
qa/mobile/09-wave.png
qa/mobile/10-reload.png
qa/mobile/11-campaign.png
qa/mobile/12-restart.png
qa/mobile/13-hold.png
qa/mobile/14-hint.png
qa/mobile/plan.json
qa/mobile/report.json
qa/plans.log
qa/playtest-desktop.json
qa/playtest-mobile.json
qa/production.log
qa/realm12.png
qa/realm3.png
qa/realm6.png
qa/realm9.png
qa/red-green.log
qa/share.png
qa/stress.log
qa/talents.png
qa/tap.png
qa/title.png
qa/wave3.png
```
