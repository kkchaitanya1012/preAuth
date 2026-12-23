#!/bin/sh
# Usage: submission/build.sh LIVE_URL REPO_URL VIDEO_URL   (leave one out and the PDF shows a marked gap)
cd "$(dirname "$0")" || exit 1
python3 - "$@" <<'P'
import sys,html
s=open('explainer.html').read(); a=sys.argv[1:]+['']*3
for k,v in zip(('LIVE','REPO','VIDEO'),a):
    v=html.escape(v); s=s.replace('{{%s}}'%k, f'<a href="{v}">{v}</a>' if v else '<span class="todo">LINK TO ADD</span>')
open('.filled.html','w').write(s)
P
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --no-pdf-header-footer --print-to-pdf="Pre-Auth-submission.pdf" "file://$PWD/.filled.html" 2>/dev/null
rm .filled.html; ls -la Pre-Auth-submission.pdf
