"use client";

/* eslint-disable @next/next/no-img-element -- 簽名網址與 data URL 不適合 next/image */
import { cn } from "@/lib/cn";
import { usePhotoUrl } from "@/lib/photos";
import type { AvatarTone, MemberDayStatus, Profile } from "@/lib/types";

const tones: Record<AvatarTone, string> = {
  sea: "bg-sea-100 text-sea-700",
  leaf: "bg-leaf-100 text-leaf-600",
  sun: "bg-sun-100 text-sun-700",
  coral: "bg-coral-100 text-coral-700",
  sand: "bg-sand-200 text-ink-700",
};

const dots: Record<MemberDayStatus, string> = {
  active: "bg-sea-500",
  done: "bg-leaf-500",
  in_progress: "bg-sun-400",
  not_started: "bg-ink-300",
  resting: "bg-sand-300",
};

export type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizes: Record<AvatarSize, string> = {
  sm: "h-7 w-7 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-28 w-28 text-4xl",
};

const dotSizes: Record<AvatarSize, string> = {
  sm: "h-3 w-3",
  md: "h-3 w-3",
  lg: "h-3.5 w-3.5",
  xl: "h-6 w-6 ring-4",
};

/**
 * 圓形頭像：有 photo（照片參照）就顯示照片，載入前與沒有照片時顯示名字首字色塊。
 * 給 status 會在右下角加狀態點。
 */
export function Avatar({
  name,
  tone,
  photo,
  size = "md",
  status,
  className,
}: {
  name: string;
  tone: AvatarTone;
  photo?: string | null;
  size?: AvatarSize;
  status?: MemberDayStatus;
  className?: string;
}) {
  const url = usePhotoUrl(photo);
  return (
    <span className={cn("relative inline-flex shrink-0 rounded-full", className)}>
      <span
        className={cn(
          "relative inline-flex items-center justify-center overflow-hidden rounded-full font-medium",
          sizes[size],
          tones[tone],
        )}
        aria-hidden
      >
        {name.slice(0, 1)}
        {photo && url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
      </span>
      {status && (
        <span
          className={cn(
            "absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sand-50",
            dotSizes[size],
            dots[status],
            status === "active" && "animate-pulse",
          )}
          aria-hidden
        />
      )}
    </span>
  );
}

/** 直接傳 Profile 的頭像（會顯示頭像照片）；profile 不存在時顯示「？」 */
export function ProfileAvatar({
  profile,
  size = "md",
  status,
  className,
}: {
  profile: Pick<Profile, "displayName" | "avatarTone" | "avatarPhoto"> | null | undefined;
  size?: AvatarSize;
  status?: MemberDayStatus;
  className?: string;
}) {
  return (
    <Avatar
      name={profile?.displayName ?? "？"}
      tone={profile?.avatarTone ?? "sand"}
      photo={profile?.avatarPhoto ?? null}
      size={size}
      status={status}
      className={className}
    />
  );
}

export const STATUS_LABEL: Record<MemberDayStatus, string> = {
  active: "進行中",
  done: "今日已完成",
  in_progress: "今天做了一些",
  not_started: "今天尚未開始",
  resting: "休息中",
};
