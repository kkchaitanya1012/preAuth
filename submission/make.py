"""Fills explainer.html with the agent map and the links. Called by build.sh."""
import html, sys

YOU, MODEL, CODE = 0, 1, 2
X = [14, 62, 110]
COLOR = {YOU: "#eceff1", MODEL: "#4da3ff", CODE: "#7f8995"}
STOPS = [
    (YOU, "Type an app name", "Only the name. No action, no audience, no form."),
    (MODEL, "App finder", "<b>Why:</b> names are ambiguous. Offers up to three matches. <b>Limit:</b> it can only pick domains that search really returned."),
    (YOU, "Confirm the app", "Asked even with one match. Researching the wrong company wastes a run and misleads the reader."),
    (MODEL, "Researcher", "<b>Why an agent:</b> every provider hides its rules somewhere different, so the path cannot be scripted. It searches, opens pages, reads GitHub issues, and follows gaps. <b>Limit:</b> it returns claims with quotes. It never writes the guide or decides what is true."),
    (CODE, "Verifier", "<b>Why code:</b> a model would be marking its own work. Opens each source again, looks for the exact quote, and checks that the page belongs to the provider."),
    (MODEL, "Writer", "<b>Why separate:</b> it sees only the claims and their labels, never the raw pages, so it cannot add something it half read. A stronger model, because wording matters here."),
    (CODE, "Rules", "Hands logins, payments, legal terms and submissions back to a person. Turns any verdict without confirmed support into Unknown."),
    (YOU, "Pick actions, share the plan", "Your choice goes to the Writer and Rules again. No new research unless every chosen action was Unknown."),
]
ROWS = [62, 80, 70, 116, 84, 98, 72, 62]

def agent_map():
    y, ys = 0, []
    for h in ROWS:
        ys.append(y + 16); y += h
    s = [f'<svg class="rails" width="126" height="{y}" viewBox="0 0 126 {y}" fill="none">']
    s += [f'<path d="M{x} 0V{y}" stroke="#2f353c" stroke-width="1"/>' for x in X]
    for i in range(1, len(STOPS)):
        a, b = X[STOPS[i-1][0]], X[STOPS[i][0]]; ya, yb = ys[i-1], ys[i]; c = COLOR[STOPS[i][0]]
        m = yb - 26; d = 8 if b > a else -8
        p = f"M{a} {ya}V{m-8}L{a+d} {m}H{b-d}L{b} {m+8}V{yb}"
        s.append(f'<path d="{p}" stroke="#14171a" stroke-width="9"/><path d="{p}" stroke="{c}" stroke-width="4" stroke-linejoin="round"/>')
    for (lane, *_), yy in zip(STOPS, ys):
        s.append(f'<circle cx="{X[lane]}" cy="{yy}" r="7" fill="#14171a" stroke="{COLOR[lane]}" stroke-width="4"/>')
    s.append("</svg>")
    rows = "".join(f'<li style="height:{h}px" class="l{lane}"><h3>{t}</h3><p>{d}</p></li>' for (lane, t, d), h in zip(STOPS, ROWS))
    return "".join(s) + f"<ol>{rows}</ol>"

page = open("explainer.html").read().replace("{{MAP}}", agent_map())
links = sys.argv[1:] + [""] * 3
for key, v in zip(("LIVE", "REPO", "VIDEO"), links):
    v = html.escape(v)
    page = page.replace("{{%s}}" % key, f'<a href="{v}">{v.removeprefix("https://")}</a>' if v else '<span class="todo">Link to add</span>')
open(".filled.html", "w").write(page)
