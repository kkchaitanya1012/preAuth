#!/bin/sh
# Usage: submission/build.sh LIVE_URL REPO_URL VIDEO_URL   (a missing link shows as a marked gap)
cd "$(dirname "$0")" || exit 1
python3 make.py "$@" || exit 1
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --no-pdf-header-footer --print-to-pdf="Pre-Auth-submission.pdf" "file://$PWD/.filled.html" 2>/dev/null
rm .filled.html; ls -la Pre-Auth-submission.pdf
