#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/dist/steam"
app="$out/HexVial.app"
work=$(mktemp -d)
keychain="$work/mac.keychain-db"
trap 'security delete-keychain "$keychain" 2>/dev/null || true' EXIT
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$work/game.iconset"
ditto "$out/hexvial" "$app/Contents/Resources/hexvial"
for arch in arm64 x86_64; do
  xcrun swiftc -O -target "$arch-apple-macosx13.0" platforms/steam/MacHost.swift -o "$work/$arch"
done
xcrun lipo -create "$work/arm64" "$work/x86_64" -output "$app/Contents/MacOS/HexVial"
for n in 16 32 128 256 512; do
  sips -z "$n" "$n" assets/hd/icon-1024.png --out "$work/game.iconset/icon_${n}x${n}.png"
  sips -z "$((n*2))" "$((n*2))" assets/hd/icon-1024.png --out "$work/game.iconset/icon_${n}x${n}@2x.png"
done
iconutil --convert icns "$work/game.iconset" --output "$app/Contents/Resources/game.icns"
python3 - "$app/Contents/Info.plist" <<'PY'
import plistlib,sys
with open(sys.argv[1],'wb') as dest:
    plistlib.dump(dict(CFBundleName='HexVial',CFBundleExecutable='HexVial',CFBundleIdentifier='com.laura.hexvial',
        CFBundlePackageType='APPL',CFBundleVersion='1',CFBundleShortVersionString='1.0.0',CFBundleIconFile='game',
        NSHighResolutionCapable=True,LSMinimumSystemVersion='13.0'),dest)
PY
identity=-
if [[ -n "${MAC_DEVID_P12:-}" ]]; then
  pw=$(openssl rand -hex 20)
  security create-keychain -p "$pw" "$keychain"
  security unlock-keychain -p "$pw" "$keychain"
  python3 -c 'import base64,os,sys; raw=os.environ["MAC_DEVID_P12"].lstrip("\ufeff").strip(); open(sys.argv[1],"wb").write(base64.b64decode(raw))' "$work/identity.p12"
  security import "$work/identity.p12" -k "$keychain" -P "$MAC_DEVID_P12_PASSWORD" -T /usr/bin/codesign
  rm -f "$work/identity.p12"
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pw" "$keychain"
  security list-keychains -d user -s "$keychain" /Library/Keychains/System.keychain
  security default-keychain -d user -s "$keychain"
  identity=$(security find-identity -v -p codesigning "$keychain" | awk '/Developer ID Application/{print $2; exit}')
  test -n "$identity"
fi
codesign --force --options runtime --sign "$identity" "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" "$out/HexVial-mac.zip"
