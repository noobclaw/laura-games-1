#!/usr/bin/env bash
set -euo pipefail
umask 077
for key in COINNAUT_ANDROID_KEYSTORE_BASE64 COINNAUT_ANDROID_KEYSTORE_PASSWORD \
           COINNAUT_ANDROID_KEY_ALIAS COINNAUT_ANDROID_KEY_PASSWORD; do
  if [[ -z "${!key:-}" ]]; then
    echo "::error::Missing required signing secret $key"
    exit 1
  fi
done
[[ "$COINNAUT_ANDROID_KEY_ALIAS" == coinnaut ]] || { echo "::error::Expected alias coinnaut"; exit 1; }

dir="$RUNNER_TEMP/coinnaut-signing"
mkdir "$dir"
trap 'rm -f "$dir/source.p12"' EXIT
printf '%s' "$COINNAUT_ANDROID_KEYSTORE_BASE64" | tr -d '[:space:]' | base64 --decode > "$dir/source.p12"
# Rewrap just the release entry so the temporary Java properties need no secret escaping.
pass=$(openssl rand -hex 32)
export pass
echo "::add-mask::$pass"
keytool -importkeystore -noprompt -srcstoretype PKCS12 -srckeystore "$dir/source.p12" \
  -srcalias "$COINNAUT_ANDROID_KEY_ALIAS" -srcstorepass:env COINNAUT_ANDROID_KEYSTORE_PASSWORD \
  -srckeypass:env COINNAUT_ANDROID_KEY_PASSWORD -destkeystore "$dir/release.p12" \
  -deststoretype PKCS12 -deststorepass:env pass -destkeypass:env pass -destalias coinnaut
keytool -list -v -keystore "$dir/release.p12" -storepass:env pass -alias coinnaut | grep 'PrivateKeyEntry' >/dev/null
printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=coinnaut\nkeyPassword=%s\n' \
  "$dir/release.p12" "$pass" "$pass" > "$dir/key.properties"
echo "COINNAUT_KEY_PROPERTIES=$dir/key.properties" >> "$GITHUB_ENV"
