"use client";

import { AlarmClock, BellOff, ChevronRight, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, IconTile } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { isPushEnabled, pushSupport } from "@/lib/push";
import { usePrototype } from "@/lib/store/prototype-store";
import { ToggleRow } from "./ToggleRow";

const DEFAULT_TIME = "21:00";

/** 「晚上 9:00」 */
function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h < 12 ? "上午" : h < 18 ? "下午" : "晚上";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${h12}:${String(m).padStart(2, "0")}`;
}

/**
 * 每日提醒：到了設定時間，今天在這個房間還沒有任何紀錄就推播提醒。
 * pushHref：推播設定的位置（同頁錨點），推播沒開時顯示提示連過去。
 */
export function ReminderSettings({ roomId, pushHref = "#push" }: { roomId: string; pushHref?: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const me = state.members.find((m) => m.roomId === roomId && m.userId === state.currentUserId);
  const saved = me?.reminderTime ?? null;
  const on = saved !== null;
  // 關掉時記住上次的時間，再打開沿用
  const [draft, setDraft] = useState(saved ?? DEFAULT_TIME);
  const [push, setPush] = useState<"on" | "off" | "demo" | null>(null);

  useEffect(() => {
    let alive = true;
    const s = pushSupport();
    if (s === "demo") setPush("demo");
    else if (s !== "ok") setPush("off");
    else void isPushEnabled().then((v) => alive && setPush(v ? "on" : "off"));
    return () => {
      alive = false;
    };
  }, []);

  const save = (time: string | null, msg?: string) => {
    const r = actions.setReminder(roomId, time);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    if (msg) toast(msg, "success");
  };

  const toggle = (v: boolean) => {
    if (v) save(draft, `每天 ${clockLabel(draft)} 提醒你`);
    else save(null, "已關閉每日提醒");
  };

  const changeTime = (t: string) => {
    if (!/^\d{2}:\d{2}$/.test(t)) return;
    setDraft(t);
    if (on && t !== saved) save(t);
  };

  return (
    <Card className="py-1.5">
      <div className="divide-y divide-line">
        <ToggleRow
          icon={AlarmClock}
          tone="sun"
          title="每日提醒"
          subtitle={on ? `每天 ${clockLabel(saved)}` : "還沒做的那天，到點提醒你"}
          on={on}
          onChange={toggle}
        />
        {on && (
          <label className="anim-in flex min-h-14 items-center gap-3 py-2.5">
            <IconTile icon={Clock} tone="sea" />
            <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink-900">提醒時間</span>
            <input
              type="time"
              value={draft}
              step={300}
              onChange={(e) => changeTime(e.target.value)}
              aria-label="提醒時間"
              className="tabular h-11 rounded-xl bg-sand-100 px-3 text-[16px] font-semibold text-ink-900 focus:ring-2 focus:ring-sea-400 focus:outline-none"
            />
          </label>
        )}
        <p className="py-3 text-[13px] leading-relaxed text-ink-500">
          到了這個時間，如果你今天在這個房間還沒有任何紀錄，就會推播提醒你（需要開啟推播通知）。
        </p>
        {on && push === "off" && (
          <a href={pushHref} className="press-row flex items-center gap-3 py-2.5">
            <IconTile icon={BellOff} tone="coral" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink-900">這台裝置還沒開推播</span>
              <span className="block text-[13px] text-ink-500">打開「推播到這台裝置」才收得到提醒</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
          </a>
        )}
        {on && push === "demo" && <p className="py-3 text-[13px] text-sun-700">示範模式不會真的推播；正式登入後才會提醒。</p>}
      </div>
    </Card>
  );
}
