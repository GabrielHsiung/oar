import { Card } from "@/components/ui/App";
import { ProfileAvatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { formatMinutes } from "@/lib/format";
import type { WeekReview } from "@/lib/selectors";
import type { ID } from "@/lib/types";

/** 夥伴這週：每人出航幾天、花多少時間。不排名次，只是一起看見彼此 */
export function TeamWeek({ review, me }: { review: WeekReview; me: ID }) {
  const total = Math.max(1, review.days.length);
  const sailed = review.team.filter((t) => t.doneDays > 0 || t.activeDays > 0).length;
  return (
    <Card>
      <p className="text-[13px] text-ink-500">
        {sailed === review.team.length ? "這週每位夥伴都出航了，真好。" : `這週有 ${sailed} 位夥伴出航，大家都在各自的節奏裡。`}
      </p>
      <ul className="mt-3 space-y-3">
        {review.team.map(({ member, doneDays, activeDays, minutes }) => {
          const mine = member.userId === me;
          const resting = doneDays === 0 && activeDays === 0;
          return (
            <li key={member.userId} className="flex items-center gap-3">
              <ProfileAvatar profile={member.profile} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold text-ink-900">
                    {member.profile.displayName}
                    {mine && <span className="ml-1 text-[12px] font-medium text-ink-500">（我）</span>}
                  </span>
                  <span className="tabular shrink-0 text-[13px] text-ink-500">
                    {resting ? "這週在休息" : `出航 ${doneDays} 天${minutes > 0 ? ` · ${formatMinutes(minutes)}` : ""}`}
                  </span>
                </div>
                <ProgressBar ratio={doneDays / total} tone={mine ? "sea" : "leaf"} size="sm" className="mt-1.5" label={`${member.profile.displayName} 出航 ${doneDays} 天`} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
