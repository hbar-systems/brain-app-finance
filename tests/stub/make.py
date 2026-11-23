#!/usr/bin/env python3
"""make.py: a stubbed brain for the finance board (created 2026-11-23, FINANCE-BOARD-1).

    python3 tests/stub/make.py NOUS_DIR OUT_DIR

Writes OUT_DIR/host.html (a console stand-in), OUT_DIR/app/ (this app, with the console's real storage
shim injected the way the brain serves it) and OUT_DIR/lib/ (the console's real ui/lib/appBridge.js).
The host runs the real bridge; only the brain's HTTP answers are fake (a fetch that returns the
scenario's data). Open host.html?s=full|empty&skin=<console skin>&h=<frame height> over HTTP.
The "full" scenario also serves app/finance.json with a tokens block, as the box writes on hbar's brain.
Every name and figure here is made up.
"""
import json, pathlib, re, shutil, subprocess, sys

APP = pathlib.Path(__file__).resolve().parents[2]
FILES = ["index.html", "app.js", "app.css", "board.js", "box.js", "i18n.js", "kit/bf-kit.js", "kit/bf-kit.css"]


def skins(nous):
    s = (nous / "ui/pages/_app.js").read_text()
    out = {}
    for m in re.finditer(r"\[data-theme=['\"]?([a-z]+)['\"]?\]\s*\{([^}]*)\}", s):
        toks = dict(re.findall(r"(--[a-z0-9-]+)\s*:\s*([^;]+);", m.group(2)))
        if toks:
            out[m.group(1)] = {k: v.strip() for k, v in toks.items()}
    return out


def scenario_full():
    day = 86400
    now = 1795392000  # 2026-11-23 00:00Z
    lines = [
        {"id": "a", "date": "2026-11-22", "minor": -3098, "currency": "USD", "note": "Hetzner box", "from": "import:boa-nov.csv"},
        {"id": "b", "date": "2026-11-21", "minor": 250000, "currency": "USD", "note": "Payroll", "from": "import:boa-nov.csv"},
        {"id": "c", "date": "2026-11-20", "minor": -1240, "currency": "EUR", "note": "Groceries", "from": "hand"},
        {"id": "d", "date": "2026-11-19", "minor": -8800, "currency": "CNY", "note": "Train ticket", "from": "hand"},
        {"id": "e", "date": "2026-11-12", "minor": -1999, "currency": "USD", "note": "Domain renewal", "from": "hand"},
    ]
    records = [
        {"dir": "out", "kind": "pay.intent", "rid": "p-7f1", "from": "brain-a", "to": "brain-b", "body": {"amount_minor": 5000, "currency": "EUR", "reason": "mix session", "rail": "wise"}, "answer": None, "receipted": True, "at": now - 2 * day},
        {"dir": "out", "kind": "pay.sent", "rid": "p-7f1.sent", "from": "brain-a", "to": "brain-b", "body": {"pid": "p-7f1", "rail": "wise", "reference": "T-48213"}, "answer": "confirm", "receipted": True, "at": now - day},
        {"dir": "out", "kind": "pay.intent", "rid": "p-8a2", "from": "brain-a", "to": "brain-b", "body": {"amount_minor": 2000, "currency": "EUR", "reason": "stems", "rail": "wise"}, "answer": None, "receipted": True, "at": now},
    ]
    events = [
        {"id": 9, "peer_pubkey": "Qk3vZp81LmT0aa", "role": "contributor", "cos": 0.8, "sin": 0.2, "score": 0.8, "content_hash": "x", "sig": "ed25519:x", "event_timestamp": now - day},
        {"id": 8, "peer_pubkey": "Rr02Hh7sYwq1bb", "role": "receiver", "cos": 0.7, "sin": 0.3, "score": 0.5, "content_hash": "y", "sig": "ed25519:y", "event_timestamp": now - 2 * day},
        {"id": 7, "peer_pubkey": "Qk3vZp81LmT0aa", "role": "contributor", "cos": 0.6, "sin": 0.4, "score": 0.2, "content_hash": "z", "sig": "ed25519:z", "event_timestamp": now - 12 * day},
    ]
    usage = {"window": "7d", "totals": {"prompt_tokens": 812400, "completion_tokens": 96300, "total_tokens": 908700, "est_cost_eur": 4.1, "events": 143, "estimated_events": 6},
             "by_model": [
                 {"model": "claude-sonnet-5-5", "prompt_tokens": 640000, "completion_tokens": 81000, "total_tokens": 721000, "est_cost_eur": 3.9, "events": 98, "estimated_events": 0},
                 {"model": "qwen3:4b", "prompt_tokens": 172400, "completion_tokens": 15300, "total_tokens": 187700, "est_cost_eur": 0.2, "events": 45, "estimated_events": 6}]}
    return {
        "store": {"finance.lines": json.dumps(lines), "finance.lang": json.dumps("en")},
        "api": {"harmonics/standing": {"standing": 0.734, "half_life_days": 75.0}, "harmonics/ledger": {"events": events, "count": 3},
                "meter/usage": usage, "v1/federation/records": {"records": records}},
        "finance_json": {"fixed": [], "variable_by_post": [], "running": [], "last10": [], "generated_at": "2026-11-23T20:30:00Z",
                         "tokens": {"this_week_rows": 60, "with_figure": 2, "written_sum": 4621000, "plan_counted": 34, "note": "stub"}},
    }


def scenario_empty(lang):
    return {
        "store": {"finance.lang": json.dumps(lang)},
        "api": {"harmonics/standing": {"standing": 0.0, "half_life_days": 75.0}, "harmonics/ledger": {"events": [], "count": 0},
                "meter/usage": {"window": "7d", "totals": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0, "events": 0, "estimated_events": 0}, "by_model": []},
                "v1/federation/records": None},
        "finance_json": None,
    }


HOST = r"""<!doctype html>
<!-- Stub console for the finance board (FINANCE-BOARD-1, 2026-11-23). Fake brain, real bridge. -->
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>stub console</title><link rel="icon" href="data:,">
<style>html,body{margin:0;background:var(--bg);color:var(--text)} iframe{display:block;width:100%;border:0}</style>
<script>var module = { exports: {} }</script>
<script src="./lib/appBridge.js"></script>
</head><body>
<script>
var SKINS = __SKINS__, SCEN = __SCEN__
var q = new URLSearchParams(location.search)
var sc = SCEN[q.get('s') || 'full'], skin = SKINS[q.get('skin') || 'sage'] || {}
Object.keys(skin).forEach(function (k) { document.documentElement.style.setProperty(k, skin[k]) })
var f = document.createElement('iframe'); f.title = 'Finance'
f.style.height = ((innerWidth < 600 ? q.get('hp') : q.get('h')) || 1400) + 'px'
var fakeFetch = function (url) {
  var path = String(url).replace(/^\/api\/bf\//, '').split('?')[0]
  var has = Object.prototype.hasOwnProperty.call(sc.api, path), body = sc.api[path]
  var status = has && body !== null ? 200 : 404
  return Promise.resolve({ status: status, ok: status < 400, json: function () { return Promise.resolve(status === 200 ? body : { detail: 'Not Found' }) } })
}
var bridge = module.exports.makeBridge({
  appInfo: { id: 'finance', name: 'Finance', version: '0.2.0', permissions: ['ledgers.read'], requires_layers: [] },
  fetch: fakeFetch, ls: null, brainName: 'stub',
  theme: function () { return { tokens: skin, theme: q.get('skin') || 'sage', font: 'system' } },
  navigate: function (r) { console.log('navigate', r) }, toChat: function (c) { console.log('chat', c.text); return 'console' },
})
window.addEventListener('message', function (e) {
  if (e.source !== f.contentWindow || !e.data || !e.data.type) return
  var m = e.data
  bridge.handleIntent(m).then(function (r) { if (m.request_id) f.contentWindow.postMessage(Object.assign({ type: 'reply', request_id: m.request_id }, r), '*') })
})
f.setAttribute('sandbox', 'allow-scripts allow-downloads')
f.name = 'bf-app-storage:' + JSON.stringify(sc.store)
f.src = './app-' + (q.get('s') || 'full') + '/index.html'
document.body.appendChild(f)  // name and sandbox set before the frame exists, as the console's JSX does
</script></body></html>
"""


def main(nous, out):
    nous, out = pathlib.Path(nous), pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "lib").mkdir(exist_ok=True)
    shutil.copy(nous / "ui/lib/appBridge.js", out / "lib/appBridge.js")
    shim = subprocess.run(["node", "-e", "process.stdout.write(require(process.argv[1]).SHIM_JS)", str(nous / "ui/lib/appLane.js")],
                          capture_output=True, text=True, check=True).stdout
    scen = {"full": scenario_full(), "empty": scenario_empty("en"), "empty-ru": scenario_empty("ru"), "empty-sk": scenario_empty("sk")}
    for name, sc in scen.items():
        d = out / ("app-" + name)
        (d / "kit").mkdir(parents=True, exist_ok=True)
        for f in FILES:
            shutil.copy(APP / f, d / f)
        html = (d / "index.html").read_text()
        (d / "index.html").write_text(html.replace("<head>", "<head><script data-bf-app-shim>" + shim + "</script>", 1))
        if sc.get("finance_json"):
            (d / "finance.json").write_text(json.dumps(sc["finance_json"]))
    host = HOST.replace("__SKINS__", json.dumps(skins(nous))).replace("__SCEN__", json.dumps({k: {"store": v["store"], "api": v["api"]} for k, v in scen.items()}))
    (out / "host.html").write_text(host)
    print("wrote", out / "host.html", "scenarios:", ", ".join(scen))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
