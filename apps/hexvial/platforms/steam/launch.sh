#!/bin/sh
cd "$(dirname "$0")" || exit 1
page="file://$PWD/hexvial/index.html"
if [ "$(uname)" = Darwin ]; then exec open "$page"; fi
for host in chromium chromium-browser google-chrome; do
  if command -v "$host" >/dev/null; then exec "$host" --app="$page" --start-maximized; fi
done
exec xdg-open "$page"
