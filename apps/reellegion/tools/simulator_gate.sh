#!/bin/bash
set -euo pipefail
xcrun --find simctl >/dev/null
mkdir -p build
python3 tools/prepare_ios.py
brew list xcodegen >/dev/null 2>&1 || brew install xcodegen
(cd ios && xcodegen generate)
read -r udid state < <(python3 tools/check_sim_launch.py --device)
if [[ "$state" != Booted ]]; then xcrun simctl boot "$udid"; fi
xcrun simctl bootstatus "$udid" -b
xcodebuild -project ios/ReelLegion.xcodeproj -scheme ReelLegion -configuration Release \
  -sdk iphonesimulator -destination "platform=iOS Simulator,id=$udid" \
  -derivedDataPath build/DerivedData CODE_SIGNING_ALLOWED=NO build
app=build/DerivedData/Build/Products/Release-iphonesimulator/ReelLegion.app
bundle=com.laura.reellegion
python3 tools/ios_testflight.py verify "$app"
xcrun simctl install "$udid" "$app"
cache="$(xcrun simctl get_app_container "$udid" "$bundle" data)/Library/Caches"
rm -f "$cache/reellegion-ready" "$cache/reellegion-viewport"
capture() {
  xcrun simctl io "$udid" screenshot build/sim-launch.png
  if [[ -f "$cache/reellegion-diag.log" ]]; then tail -40 "$cache/reellegion-diag.log"; fi
}
trap capture EXIT
pid=$(xcrun simctl launch --terminate-running-process "$udid" "$bundle" | awk '{print $NF}')
[[ "$pid" =~ ^[0-9]+$ ]]
for i in {1..110}; do
  if [[ -f "$cache/reellegion-ready" && "$(cat "$cache/reellegion-ready")" == "$pid" ]]; then
    sleep 2
    capture
    trap - EXIT
    python3 tools/check_sim_launch.py build/sim-launch.png --viewport "$(cat "$cache/reellegion-viewport")"
    python3 tools/ios_testflight.py verify-project
    exit 0
  fi
  sleep 1
done
echo "No matching JS ready marker for process $pid" >&2
exit 1
