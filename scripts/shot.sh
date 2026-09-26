#!/usr/bin/env bash
# Capture the running app for visual comparison with design/screens/<Screen>.png
# Usage: scripts/shot.sh <Screen> [ios|android]     e.g. scripts/shot.sh Main ios
set -euo pipefail
SCREEN="${1:?Usage: scripts/shot.sh <Screen> [ios|android]}"
PLATFORM="${2:-ios}"
OUT_DIR=".screenshots"; mkdir -p "$OUT_DIR"
OUT="$OUT_DIR/$SCREEN.$PLATFORM.png"
DESIGN="design/screens/$SCREEN.png"
[ -f "$DESIGN" ] || { echo "No design found at $DESIGN (see design/screens/)"; exit 1; }
if [ "$PLATFORM" = "ios" ]; then
  xcrun simctl io booted screenshot "$OUT" >/dev/null
else
  adb exec-out screencap -p > "$OUT"
fi
echo "DESIGN: $DESIGN"
echo "APP:    $OUT"
