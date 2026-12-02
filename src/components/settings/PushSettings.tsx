"use client";

import { Bell, BellOff, BellRing, FlaskConical, Loader2, MonitorSmartphone, Share, Smartphone, SquarePlus, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, IconTile, type Tone } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { disablePush, enablePush, isPushEnabled, pushSupport, type PushSupport } from "@/lib/push";
import { Switch } from "./ToggleRow";

const IOS_STEPS: { Icon: LucideIcon; text: string }[] = [
  { Icon: Share, text: "在 Safari 點下方「分享」" },
  { Icon: SquarePlus, text: "選「加入主畫面」" },
  { Icon: Smartphone, text: "從主畫面打開同航" },
  { Icon: BellRing, text: "回到這裡打開推播" },
];

function Message({ icon, tone, title, body }: { icon: LucideIcon; tone: Tone; title: string; body: string }) {
  return (
    <Card className="flex items-center gap-3">
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-ink-900">{title}</p>
        <p className="text-[13px] leading-snug text-ink-500">{body}</p>
      </div>
    </Card>
  );
}

/** 這台裝置的推播（Web Push） */
export function PushSettings() {
  const toast = useToast();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const s = pushSupport();
    setSupport(s);
    if (s === "ok") void isPushEnabled().then((on) => alive && setEnabled(on));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
        toast("這台裝置不再收到推播", "info");
      } else {
        const r = await enablePush();
        if (r.ok) {
          setEnabled(true);
          toast("推播已開啟", "success");
        } else {
          toast(r.error ?? "開啟失敗", "error");
          setSupport(pushSupport());
        }
      }
    } catch {
      toast("推播設定失敗，請再試一次", "error");
    } finally {
      setBusy(false);
    }
  };

  if (support === null) return <div className="h-[76px] animate-pulse rounded-3xl bg-white shadow-[var(--shadow-card)]" aria-hidden />;

  if (support === "demo")
    return <Message icon={FlaskConical} tone="sun" title="示範模式" body="資料只存在這個瀏覽器，沒有手機推播；通知會出現在右上角的鈴鐺。" />;

  if (support === "unsupported")
    return <Message icon={BellOff} tone="sand" title="不支援推播" body="這個瀏覽器收不到推播，換 Chrome、Edge 或 Safari 試試。" />;

  if (support === "denied")
    return <Message icon={BellOff} tone="coral" title="通知被封鎖了" body="請到瀏覽器的網站設定，把通知改成「允許」。" />;

  if (support === "ios-needs-home-screen")
    return (
      <Card>
        <div className="flex items-center gap-3">
          <IconTile icon={Smartphone} tone="sea" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink-900">iPhone 要先加入主畫面</p>
            <p className="text-[13px] text-ink-500">iOS 16.4 以上才有推播</p>
          </div>
        </div>
        <ol className="mt-4 grid grid-cols-4 gap-2">
          {IOS_STEPS.map(({ Icon, text }, i) => (
            <li key={text} className="flex flex-col items-center text-center">
              <span className="relative">
                <IconTile icon={Icon} tone={i === 3 ? "leaf" : "sea"} size="lg" />
                <span className="tabular absolute -top-1.5 -left-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-[12px] font-bold text-white ring-2 ring-white">
                  {i + 1}
                </span>
              </span>
              <span className="mt-2 text-[12px] leading-tight text-ink-700">{text}</span>
            </li>
          ))}
        </ol>
      </Card>
    );

  return (
    <Card className="py-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        disabled={busy}
        onClick={() => void toggle()}
        className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left active:opacity-70 disabled:opacity-60"
      >
        <IconTile icon={enabled ? Bell : MonitorSmartphone} tone={enabled ? "leaf" : "sea"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-ink-900">推播到這台裝置</span>
          <span className="block truncate text-[13px] text-ink-500">{enabled ? "已開啟，App 關著也收得到" : "App 關著也收得到通知"}</span>
        </span>
        {busy ? <Loader2 size={22} className="animate-spin text-ink-500" aria-label="處理中" /> : <Switch on={enabled} />}
      </button>
    </Card>
  );
}
