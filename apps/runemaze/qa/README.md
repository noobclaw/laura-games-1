# RuneMaze local audit

The release entry point is [web](../dist/web/runemaze/index.html). The [build log](builds.log) records the byte count and production game.js SHA-256 for each target. All seven hashes were checked again after the QA builds were replaced with production output. This workspace had no Git metadata.

| Evidence | Local result |
| --- | --- |
| [Kernel and access rules](red-green.log) | Both initial suites exited 1 before the modules existed. Both implemented suites exited 0. The bot cleared all 12 maps. An undefended run lost. |
| [Chrome release smoke](production.log) | All seven production payloads launched and restarted without the QA hook. The last 120-frame wave sample averaged 59 fps with a 16.7 ms median frame interval. |
| [Chrome E2E](e2e.log) | Tutorial, combat, upgrade, two-by-two build, pause, languages, PNG export, replay, simulated store events and TapTap callbacks passed. |
| [Desktop](desktop/report.json) and [mobile](mobile/report.json) | Both playtest.mjs processes exited 0. Each report includes 13 captures. The plans ran before the final TapTap slider change and the extraction of the default volume control into its own source file. The release and E2E suites ran again after that change. |
| Localization | 136 keys in each of 10 languages. Parity and tested layouts passed. Linguistic review is separate. |

[Desktop captures](desktop-sheet.png) · [Mobile captures](mobile-sheet.png) · [Safe-area title](title.png) · [Tutorial](guide.png) · [Relics](draft.png) · [Railgun mount](colossal.png) · [Combat](wave3.png) · [Two portals](chapter4.png) · [Share export](share.png) · [TapTap sliders](tap.png)

Placement preview over 1,000 seeds averaged 0.023 ms in the standalone rerun. The 99th percentile was 0.169 ms. The maximum was 2.568 ms standalone and 6.309 ms during concurrent browser testing. There is no hard 1 ms guarantee.

The iOS wrapper passed static verification. The launch-image validator passed the Chrome title capture and rejected black, white, gray and solid blue fixtures. Native Xcode compilation, simulator launch, Apple purchase and restore, live ad inventory, platform-host acceptance and TestFlight upload were not exercised on Windows. The [macOS workflow](../../../.github/workflows/runemaze-testflight.yml) contains the simulator and optional upload steps.
