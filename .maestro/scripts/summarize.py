#!/usr/bin/env python3
"""把 Maestro 的除錯輸出整理成「哪些步驟沒過」的摘要。
    python3 .maestro/scripts/summarize.py <e2e 輸出資料夾> [裝置名稱]
讀 <out>/maestro/<flow>/debug/**/commands-*.json 與 exit_code；寫 <out>/summary.md、<out>/summary.json，
也印到 stdout（CI 會再貼到 GITHUB_STEP_SUMMARY）。
步驟狀態：FAILED＝流程在這裡停下；WARNED＝optional 步驟沒成功（流程繼續）；SKIPPED＝條件不成立沒跑。
"""
import glob
import json
import os
import re
import sys

out = sys.argv[1]
device = sys.argv[2] if len(sys.argv) > 2 else "device"
IGNORE = re.compile(r"__wait_|isn.t responding|dismiss-intro")  # 刻意的等待（extendedWaitUntil 一個不存在的東西）


def describe(cmd: dict) -> str:
    if not isinstance(cmd, dict) or not cmd:
        return "?"
    kind, body = next(iter(cmd.items()))
    kind = kind.replace("Command", "")
    if not isinstance(body, dict):
        return kind
    if body.get("description"):
        return f"{kind}: {body['description']}"
    sel = body.get("selector") or body.get("element") or body.get("condition") or {}
    bits = []
    if isinstance(sel, dict):
        for k in ("idRegex", "textRegex", "id", "text", "index"):
            if sel.get(k) not in (None, ""):
                bits.append(f"{k.replace('Regex', '')}={sel[k]}")
        for k in ("visible", "notVisible"):
            if isinstance(sel.get(k), dict):
                v = sel[k]
                bits.append(f"{k}({v.get('idRegex') or v.get('textRegex') or ''})")
    for k in ("path", "sourceDescription", "text", "link", "direction", "point"):
        if isinstance(body.get(k), str) and body[k]:
            bits.append(f"{k}={body[k]}")
    return f"{kind}" + (f" [{', '.join(bits)}]" if bits else "")


def walk(items, acc):
    for it in items or []:
        if not isinstance(it, dict):
            continue
        meta = it.get("metadata") or {}
        acc.append((it.get("command") or {}, meta))
        for src in (it, meta):
            for k in ("commands", "subCommands"):
                if isinstance(src.get(k), list):
                    walk(src[k], acc)


flows = []
for flow_dir in sorted(glob.glob(os.path.join(out, "maestro", "*"))):
    if not os.path.isdir(flow_dir):
        continue
    name = os.path.basename(flow_dir)
    code = None
    try:
        code = int(open(os.path.join(flow_dir, "exit_code")).read().strip())
    except Exception:
        pass
    secs = None
    try:
        secs = int(open(os.path.join(flow_dir, "seconds")).read().strip())
    except Exception:
        pass
    steps = []
    for f in glob.glob(os.path.join(flow_dir, "**", "commands*.json"), recursive=True):
        try:
            data = json.load(open(f))
        except Exception:
            continue
        walk(data if isinstance(data, list) else data.get("commands", []), steps)
    problems = []
    ok = 0
    for cmd, meta in steps:
        status = (meta.get("status") or "").upper()
        d = describe(cmd)
        if status == "COMPLETED":
            ok += 1
            continue
        if status in ("FAILED", "WARNED", "SKIPPED") and not IGNORE.search(json.dumps(cmd, ensure_ascii=False)):
            err = meta.get("error") or {}
            msg = err.get("message") if isinstance(err, dict) else str(err)
            problems.append({"status": status, "step": d, "error": (msg or "").splitlines()[0][:200] if msg else ""})
    # Maestro 沒有寫出 commands JSON（例如還沒開始就失敗）：拿 stdout 最後幾行
    tail = ""
    if not steps:
        try:
            tail = "\n".join(open(os.path.join(flow_dir, "stdout.txt"), errors="replace").read().strip().splitlines()[-8:])
        except Exception:
            pass
    flows.append({"flow": name, "passed": code == 0, "exit_code": code, "seconds": secs, "completed_steps": ok, "problems": problems, "stdout_tail": tail})

shots = sorted(p for p in glob.glob(os.path.join(out, "screenshots", "*.png")))
errors = 0
try:
    errors = int(open(os.path.join(out, "logcat-error-count")).read().strip() or 0)
except Exception:
    pass

summary = {"device": device, "flows": flows, "screenshots": len(shots), "logcat_js_errors": errors}
json.dump(summary, open(os.path.join(out, "summary.json"), "w"), ensure_ascii=False, indent=2)

lines = [f"## E2E（{device}）：{sum(f['passed'] for f in flows)}/{len(flows)} 支流程通過，{len(shots)} 張截圖，logcat JS 錯誤／當機 {errors} 行", ""]
lines.append("| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |")
lines.append("|---|---|---|---|---|")
for f in flows:
    bad = [p for p in f["problems"] if p["status"] != "SKIPPED"]
    lines.append(f"| {f['flow']} | {'✅' if f['passed'] else '❌'} | {f['completed_steps']} | {len(bad)} | {f['seconds'] or ''} |")
lines.append("")
for f in flows:
    if not f["problems"] and f["passed"]:
        continue
    lines.append(f"### {f['flow']}")
    for p in f["problems"]:
        lines.append(f"- **{p['status']}** {p['step']}" + (f" — {p['error']}" if p["error"] else ""))
    if f["stdout_tail"]:
        lines.append("```\n" + f["stdout_tail"] + "\n```")
    lines.append("")
text = "\n".join(lines)
open(os.path.join(out, "summary.md"), "w").write(text + "\n")
print(text)
