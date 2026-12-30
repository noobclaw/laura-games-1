# RuneMaze Stage 3B

[Production web ZIP](../dist/web/runemaze-web.zip) · [Instructions](../README.md) · [Earlier regression log](red-green.log) · [Package and protected-file checks](package.log)

The web archive contains ES modules. Extract it and serve the directory over local HTTP. The iOS purchase surface is available in the iOS payload and in a web build made with `--ios-trial`. The production web archive is fully unlocked.

## Evidence

| Check | Result and artifact |
| --- | --- |
| Simulation and access | [Kernel](kernel.log) covers all 12 campaign victories, 1,000 independent BFS comparisons, 24 branch effects, four reactions, ten enemy types, four bosses, active casting, trading, energy, traits and entitlement transitions. |
| Localization and packages | [Builds](builds.log) records seven production script digests, ZIP sizes and the static iOS checks. The [catalog check](kernel.log) covers 293 entries in each of ten locales. |
| Audio | [Offline render](audio.log) checks 37 cues for nonzero finite stereo PCM, left and right positioning, fixed panner allocation, effect sends, Solar cooldown and the four chapter arrangements in build and boss phases. |
| Real pointer input | [Browser run](e2e.log) checks 40 language and tab combinations, deck overflow, purchase and restore mocks, ad retry and close behavior, cloud profile restore, ray picking, live trades, calls, spells, and the MVP chart. |
| Input plans | [Mobile](mobile/report.json) and [desktop](desktop/report.json) record 48 actions each. [Mobile sheet](mobile-sheet.png) and [desktop sheet](desktop-sheet.png) contain 14 frames each. |
| Graphics | [Stress run](stress.log) covers simultaneous models, status effects, both lighting paths, GPU counters and repeated chapter changes. [Launch gate](frames.log) tests the initial and returning titles, a popup and four blank frames. |
| Production | [Chrome smoke](production.log) checks all seven release builds without the QA hook. Frame intervals measure animation callbacks on a software adapter. They do not predict device frame rates. |

## Selected captures

[Title](title.png) · [Chapter 1](realm3.png) · [Sky Wisps](flying.png) · [Ice bridges](realm6.png) · [Blightwood](realm9.png) · [Caldera](chapter4.png) · [Boss charge](boss.png)

[Store](store.png) · [Codex](codex.png) · [Pre-buy stats](prebuy.png) · [Branches](inspector.png) · [Live combat](early.png) · [Reactions](elements.png) · [Victory](mvp.png) · [Spells](spells.png) · [Talents](talents.png) · [Share card](share.png)

## Test scope

The log preserves the initial failing entitlement and relic-count tests. During browser testing on a memory-constrained Windows machine, Chrome's Direct3D software backend lost a WebGL context and produced a dark reload capture. The renderer now uses CPU-backed procedural texture canvases, reuses one portrait readback canvas and limits software rendering to device pixel ratio one. The error, geometry, layout and screenshot gates remain in place.

The browser checks cover damage-label overlap, locked previews, localized pricing, cancellation, empty restores, two-finger camera control and the end-of-run totals. The production web ZIP contains 13 files. The archive checks compared each entry with the release directory and verified the seven protected file hashes.

The iOS results cover static packaging and browser bridge mocks. A physical-device pass is still needed for tactile feedback, real StoreKit transactions and device performance. No signed app was generated or uploaded.
