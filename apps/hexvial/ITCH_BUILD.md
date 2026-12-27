# HexVial 1.2.0 for itch.io

Run from `apps/hexvial` with Node 22+, Python 3 and Pillow with WebP, Google Chrome
and `playwright-core`. The verifier checks local Node dependencies first, then the
sibling `laura-games-1/apps/reellegion` installation. Set `CHROME` or `PYTHON`
to override the macOS Chrome executable or `python3`. The cover uses Georgia
Bold Italic or DejaVu Serif Bold Italic.

```sh
# On the audit Mac if node is absent from PATH
export PATH="/Applications/ChatGPT.app/Contents/Resources/cua_node/bin:$PATH"
set -e
node tests/kernel.test.mjs
node tests/entitlement.test.mjs
python3 tools/check_l10n.py
python3 tools/build_platform.py --target web
python3 tools/build_platform.py --target itch
node tools/verify_itch.mjs
python3 tools/gen_itch_media.py
```

The full release is `dist/itch/hexvial-itch-v1.2.0.zip`. Its root contains
`index.html`, `game.js`, `style.css` and `art/`. Story, Daily and Endless have
no purchase gate. The optional `--demo` writes a separate demo ZIP. The
`--qa` flag writes only `dist/itch/qa/` and never overwrites the release.

The verifier first rejects three deliberately invalid ZIPs, then checks and
extracts the actual release. It builds a fresh QA copy and compares scripts
apart from the read-only snapshot. Chrome loads both under nested URLs and
plays using mouse or touch. A sandboxed iframe checks startup with storage
denied. Review `dist/itch/qa-evidence/itch-verify-report.json` and the PNGs
there. Mobile is Chrome emulation. Generate `dist/itch/store-kit/` only after
the current archive passes. Read `ITCH_STORE_COPY.md` there for page fields,
AI disclosure, embed settings and copy.

## Upload only after approval

Confirm the draft exists at `chrisevan1992.itch.io/hexvial` under the intended
account. Install butler and use `butler login` if needed. Run the following
only for an authorized release. Push the verified ZIP alone.

```sh
butler push dist/itch/hexvial-itch-v1.2.0.zip chrisevan1992/hexvial:html --userversion 1.2.0
butler status chrisevan1992/hexvial
```

Choose HTML and mark the upload playable in the browser. In the draft, check
play, resume, the App Store and privacy links, fullscreen and phone controls
before changing visibility. Keep QA files, screenshots and store copy outside
the playable upload.

References checked 2026-12-27 — [HTML5 uploads](https://itch.io/docs/creators/html5),
[butler push](https://itch.io/docs/butler/pushing.html) and
[creator guidelines](https://itch.io/docs/creators/quality-guidelines).
