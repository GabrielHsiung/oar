#!/usr/bin/env python3
"""把 `maestro hierarchy` 的 JSON 攤平成一行一個節點：深度、resource-id、文字／無障礙文字、bounds、enabled。
只列有 id 或文字的節點（其他是排版用的 View），最多 600 行。"""
import json
import sys

try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
except Exception as e:  # noqa: BLE001
    print(f"（讀不到 hierarchy：{e}）")
    sys.exit(0)

rows = []
max_depth = 0


def walk(node, depth):
    global max_depth
    max_depth = max(max_depth, depth)
    a = node.get("attributes", {}) or {}
    rid = a.get("resource-id", "")
    text = a.get("text", "") or ""
    acc = a.get("accessibilityText", "") or ""
    if rid or text or acc:
        label = " | ".join(x for x in (text, acc) if x)[:80]
        rows.append(f"{depth:3d} {rid:32s} {label:40s} {a.get('bounds', '')}")
    for c in node.get("children", []) or []:
        walk(c, depth + 1)


walk(data, 0)
print(f"# 節點 {len(rows)} 個（有 id 或文字的），樹最深 {max_depth} 層")
print("\n".join(rows[:600]))
