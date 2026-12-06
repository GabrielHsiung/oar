"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Facing = "user" | "environment";
export type CameraStatus = "starting" | "live" | "denied" | "unavailable";

/**
 * 相機：開啟 getUserMedia、前後鏡頭切換。
 * 頁面切到背景、元件卸載、enabled=false 時一律關掉鏡頭（燈會熄）。
 */
export function useCamera(enabled: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<Facing>("user");
  const [status, setStatus] = useState<CameraStatus>("starting");
  const [visible, setVisible] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  useEffect(() => {
    if (!enabled || !visible) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!md?.getUserMedia) {
      queueMicrotask(() => !cancelled && setStatus("unavailable"));
      return () => {
        cancelled = true;
      };
    }
    queueMicrotask(() => !cancelled && setStatus("starting"));
    md.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1440 }, height: { ideal: 1440 } },
      audio: false,
    })
      .then(async (s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const v = videoRef.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => {});
        }
        if (!cancelled) setStatus("live");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const name = e instanceof DOMException ? e.name : "";
        setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
      });
    const video = videoRef.current;
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      if (video) video.srcObject = null;
    };
  }, [enabled, visible, facing, attempt]);

  const flip = useCallback(() => setFacing((f) => (f === "user" ? "environment" : "user")), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { videoRef, facing, mirror: facing === "user", status, flip, retry };
}
