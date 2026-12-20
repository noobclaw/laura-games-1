# HexVial AUDIT-FIX-1 verification

All commands below ran from `apps/hexvial` on the updated Windows workspace. Each command exited with status 0. The three protected files at the repository root matched the supplied baseline hashes.

## Build output

```text
> python tools/build_platform.py --target steam --demo
PASS hygiene, 0 forbidden strings or free-text fields
steam PASS 17334337 bytes STEAM_DEMO=True

> python tools/build_platform.py --target web
PASS hygiene, 0 forbidden strings or free-text fields
web PASS 17334338 bytes STEAM_DEMO=False

> python tools/build_platform.py --target ios
PASS iOS static verification: local ATS, root + target paths, dark WKWebView, retry, ready, privacy, icon, 10 locales, no ad or purchase SDK
PASS hygiene, 0 forbidden strings or free-text fields
ios PASS 17020903 bytes STEAM_DEMO=False

> python tools/build_platform.py --target android
PASS hygiene, 0 forbidden strings or free-text fields
android PASS 17334350 bytes STEAM_DEMO=False

> python tools/build_platform.py --target steam
PASS hygiene, 0 forbidden strings or free-text fields
steam PASS 17334338 bytes STEAM_DEMO=False

> python tools/build_platform.py --target taptap_cn
PASS hygiene, 0 forbidden strings or free-text fields
taptap_cn PASS 1761108 bytes STEAM_DEMO=False
PASS hexvial-taptap-h5-v1.0.0.zip 1684815 bytes <= 10485760 , single ASCII folder hexvial/
```

Byte counts refer to web payloads. The full Steam directory including launchers is 17,334,790 bytes. The full game replaced the demo in that directory. Each generated game.js passed node --check. The TapTap ZIP SHA-256 is `22fa9ead148f9b8df07968eb53b8713b161886abc192d95922f870ce5e98e29c`.

## Test output

```text
> node tests/kernel.test.mjs
PASS 1,000 seeds, replay and undo
PASS 10 items, 4 resolution paths, duplicate / illegal input, overflow
PASS 4 bosses and passives
PASS 24 distinct relic effects
PASS Catalyst expiry, clock feedback, story/daily finales and demo
PASS daily, progression, demo, save recovery, check-in, review cooldown
Act 1 500 seeds per strategy, random 12.6%, probability 91%
Act 2 500 seeds per strategy, random 4.2%, probability 66.6%
Act 3 500 seeds per strategy, random 3%, probability 51%
Act 4 500 seeds per strategy, random 0.2%, probability 37.4%
PASS balance gates

> python tools/check_l10n.py
PASS 10 languages, 117 keys each, 100% coverage, 0 missing

> python tools/ios_testflight.py verify
PASS iOS static verification: local ATS, root + target paths, dark WKWebView, retry, ready, privacy, icon, 10 locales, no ad or purchase SDK

> python tests/run_e2e_browser.py
Chrome 159.0.8154.112
Chrome rAF 59.55 fps
PASS tutorial, peek, drink, duplicate guard, force, victory, relic, card, settings and 10 languages
PASS offline desktop PNG export 1080x1350
PASS rewarded singleton, 2004 retry, completed grant, mirrored save, early close denied
PASS missing SDK fallback to solo
PASS two clients, login despite denied profile, create/keypad join, emote, turns, sync, throttle, disconnect, matchmaking
PASS chalice, 10 defeat headings, dense tray, bell clearance, stake and TapTap reroll
console/page errors: 0 []
PASS browser E2E
```

## Additional checks and boundaries

The 55 FPS gate samples an active portrait turn in headless Chrome. The test uses a seeded opening rack and UI controls to reach a victory. It loads saved fixtures for the seven-gem, eight-item layout, ten defeat headings, stake panel and Chinese relic selection. See [evidence](evidence/).

Both TapTap clients used the unpacked ZIP and a simulated manager with an eight-digit invitation and an alphanumeric matchmaking room ID. The random bot ignores items while the probability bot uses them. 

All HD builds retained the original victory PNG. On web, Steam and Android the share image was an 800 × 1729 WebP of 235,032 bytes. An additional Chrome run loaded these three payloads directly from disk, forced a final win through the UI from an Act 4 fixture, verified one ready message and one review message through a mock native bridge, checked the painted chalice, and exported the canvas.

```text
PASS file:// web final win, single ready and review, chalice light=99.33 gold=14.83%, PNG export
PASS file:// steam final win, single ready and review, chalice light=99.32 gold=14.86%, PNG export
PASS file:// android final win, single ready and review, chalice light=99.43 gold=14.91%, PNG export
```

Native compilation, simulator launch, signing, live TapTap services and physical-device performance were outside this local run.
