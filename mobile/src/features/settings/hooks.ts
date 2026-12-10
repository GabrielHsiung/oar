import { formatFullDate } from "@/i18n/format";
import { useLocale } from "@/i18n";
import { useMemo } from "react";
import { planOf } from "@paipai/core/plans";
import { getProfile } from "@paipai/core/selectors";
import type { Profile } from "@paipai/core/types";
import { selectState, useActions, useData } from "@/data/store";

/** 我的個人資料（還沒讀到時 null）＋ actions */
export function useMe() {
  const state = useData(selectState);
  const actions = useActions();
  const me: Profile | null = useMemo(() => (state ? (getProfile(state, state.currentUserId) ?? null) : null), [state]);
  return { state, me, actions };
}

/** 我的方案：isPlus、到期日（「2027/1/31」） */
export function usePlan() {
  const { me } = useMe();
  const locale = useLocale();
  return useMemo(() => {
    const isPlus = planOf(me) === "plus";
    let until: string | null = null;
    if (isPlus && me?.planUntil) {
      const d = new Date(me.planUntil);
      if (!Number.isNaN(d.getTime())) until = formatFullDate(d);
    }
    return { isPlus, until };
  }, [me, locale]);
}
