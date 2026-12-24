#!/bin/bash
# Runs the daily election watch on a Mac, keeps a log, and passes its exit code on. Arguments go to
# scripts/watch-elections.ts. Scheduling and the check-in are not set up here. The intended setup:
#   - once a day, from a checkout of main that is updated first (git pull --ff-only), so it compares
#     with the live list;
#   - a check-in to Spooky after each run with the exit code (0 nothing, 1 for a person, 2 unread);
#   - Spooky alerts on 1, on 2, and when no check-in arrives within 26 hours.
set -uo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 2
dir="${PLAINBALLOT_WATCH_DIR:-$HOME/.plainballot-watch}"
mkdir -p "$dir" || exit 2
command -v pdftotext >/dev/null || { echo "UNREAD [run] pdftotext is not installed" | tee -a "$dir/watch.log"; exit 2; }
{ date -u +"== %Y-%m-%dT%H:%M:%SZ"; node --import tsx scripts/watch-elections.ts "$@"; } 2>&1 | tee -a "$dir/watch.log"
exit "${PIPESTATUS[0]}"
