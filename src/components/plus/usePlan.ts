"use client";

import { canJoinAnotherRoom, myLimits, myPlan, PLANS } from "@/lib/plans";
import { usePrototype } from "@/lib/store/prototype-store";

/** 我的方案（畫面用）：isPlus、限制、Plus 到期日（yyyy/mm/dd）、還能不能再參加一個旅程 */
export function usePlan() {
  const { state } = usePrototype();
  const plan = myPlan(state);
  const me = state.profiles.find((p) => p.id === state.currentUserId);
  const until = plan === "plus" && me?.planUntil ? formatYmd(me.planUntil) : null;
  return { plan, isPlus: plan === "plus", name: PLANS[plan].name, limits: myLimits(state), until, rooms: canJoinAnotherRoom(state) };
}

export function formatYmd(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`;
}
