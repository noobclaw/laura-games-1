# HexVial · Alchemist Duel

Run the commands in this directory. The packaged game loads its art, JavaScript and styles locally. The Python build uses Pillow. Browser tests use Python Playwright and Google Chrome. Node runs the rules suite directly.

```sh
node tests/kernel.test.mjs
python tools/check_l10n.py
python tools/build_platform.py --target web
python tools/build_platform.py --target ios
python tools/ios_testflight.py verify
python tools/build_platform.py --target android --trial
python tools/build_platform.py --target steam
python tools/build_platform.py --target taptap_cn
python tests/run_e2e_browser.py
```

Open `dist/web/hexvial/index.html` for local play. The source modules live in `src`. The packager joins a closed set of modules into one script. Keep top-level names unique. After adding a module, include it in the ordered list in `tools/build_platform.py`. Suite B supplied the title and victory art, logo, brass frames and base SVG set. See `assets/ASSETS-LICENSE.csv` and `assets/prompts.md` for the art inventory.

## Distribution

| Target | Local result | Release step |
| --- | --- | --- |
| iPhone | `dist/ios/www` and `platforms/ios` | Generate the project with XcodeGen in that platform directory or use the manual TestFlight workflow. The iPhone gate runs before archive and upload. |
| Android | `dist/android/hexvial` | From `platforms/android`, run `gradle :app:bundleRelease` with JDK 17, Gradle 8.11.1 and SDK 36. Supply a local PKCS12 via ignored `platforms/android/key.properties` with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. CI uses a temporary properties file and sets `-PversionCode`. |
| Desktop | `dist/steam` | Launch with Edge on Windows or the shell launcher on Linux. The optional macOS workflow builds a universal WebKit app and signs it using Developer ID. |
| Demo | `python tools/build_platform.py --target steam --demo` | This replaces the current Steam content with an Act 1 build. Package that depot separately and rebuild without the flag for the full release. |
| TapTap | `dist/taptap_cn/hexvial-taptap-h5-v1.0.0.zip` | Upload the ZIP as built. Validate video callbacks and room operations in the publisher client. |

Google Play uses `com.coinnaut.hexvial` (version 1.2.0). Act 1 is free. Configure `com.coinnaut.hexvial.full_unlock` in Play Console as a non-consumable one-time product with a USD 3.99 buy option. The app displays the localized price from Play. Use a license tester on a Play test track to check purchase, pending approval, cancellation, offline restart and restore after reinstall. Android release builds require `--trial`. iOS uses `com.laura.hexvial` with its own USD 3.99 unlock. Steam is USD 5.99. The iOS rating action resolves the listing using the bundle identifier. Android uses its package name. Steam and TapTap use search pages until provided a published destination via `--rate-url https://...`.

## Verification boundaries

`tests/run_e2e_browser.py` serves the built web content, extracts the H5 archive and uses two real browser pages with an injected TapTap double. The mock sends decisions over a local browser channel. The distributed game uses the host manager. The adapter expects manager methods for room creation, join, matchmaking, send, receive and leave, with a four-digit room identifier for invitations. A disconnect returns players to solo play. There is no self-hosted room service. Keep the live client check separate from browser verification.

The seeded bot comparison uses 500 paired games per act. The random baseline chooses either target uniformly and ignores items. The probability bot reasons about the remaining mix and uses items. Results measure the combined strategy difference.

Simulator verification requires macOS. On a clean install, the native coordinator writes a simulator marker only after the page loads and the JavaScript bridge signals readiness. The workflow checks both that marker and the screenshot. Browser evidence belongs in `qa/evidence`. A browser screenshot cannot substitute for the simulator capture.
