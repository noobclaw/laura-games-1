#!/bin/bash
set -euo pipefail
umask 077
work=$(mktemp -d)
chain="$work/build.keychain-db"
previous=$(security default-keychain -d user | sed 's/^[[:space:]]*"//;s/"$//')
cleanup() {
  security default-keychain -d user -s "$previous" || true
  security list-keychains -d user -s "$previous" || true
  security delete-keychain "$chain" || true
  rm -rf "$work"
}
trap cleanup EXIT
for name in ASC_API_KEY_ID ASC_API_ISSUER_ID APPLE_TEAM_ID IOS_CERT_PASSWORD; do
  value=$(python3 -c 'import os, sys; print(os.environ[sys.argv[1]].lstrip("\ufeff").strip())' "$name")
  printf -v "$name" '%s' "$value"
done
unset value
export ASC_KEY_PATH="$work/AuthKey_${ASC_API_KEY_ID}.p8"
export CERT_PATH="$work/dev.p12"
python3 - <<'PY'
import os,base64,plistlib,pathlib
key=os.environ['ASC_API_KEY_P8'].lstrip('\ufeff').strip()
cert=os.environ['IOS_DEV_CERT_P12'].lstrip('\ufeff').strip()
pathlib.Path(os.environ['ASC_KEY_PATH']).write_bytes(key.replace('\\n','\n').encode() if key.startswith('-----BEGIN') else base64.b64decode(key))
pathlib.Path(os.environ['CERT_PATH']).write_bytes(base64.b64decode(cert))
pathlib.Path('build/ExportOptions.plist').write_bytes(plistlib.dumps(dict(method='app-store-connect',
  destination='export', teamID=os.environ['APPLE_TEAM_ID'], signingStyle='automatic',
  manageAppVersionAndBuildNumber=False, uploadSymbols=True)))
PY
unset ASC_API_KEY_P8 IOS_DEV_CERT_P12
password=$(openssl rand -hex 24)
security create-keychain -p "$password" "$chain"
security set-keychain-settings -lut 21600 "$chain"
security unlock-keychain -p "$password" "$chain"
security import "$CERT_PATH" -P "$IOS_CERT_PASSWORD" -k "$chain" -T /usr/bin/codesign -T /usr/bin/security
unset IOS_CERT_PASSWORD
security list-keychains -d user -s "$chain" "$previous"
security default-keychain -d user -s "$chain"
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$chain" >/dev/null
auth=(-allowProvisioningUpdates -authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_API_KEY_ID" -authenticationKeyIssuerID "$ASC_API_ISSUER_ID")
BUILD_NUM=$((GITHUB_RUN_NUMBER * 100 + GITHUB_RUN_ATTEMPT))
xcodebuild -project ios/ReelLegion.xcodeproj -scheme ReelLegion -configuration Release -destination 'generic/platform=iOS' \
  -archivePath build/ReelLegion.xcarchive DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CURRENT_PROJECT_VERSION="$BUILD_NUM" \
  CODE_SIGN_STYLE=Automatic "${auth[@]}" archive
xcodebuild -exportArchive -archivePath build/ReelLegion.xcarchive -exportPath build/export \
  -exportOptionsPlist build/ExportOptions.plist "${auth[@]}"
python3 tools/ios_testflight.py verify --codesign build/export/*.ipa
