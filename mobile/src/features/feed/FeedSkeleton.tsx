import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { radii, useTheme } from "@/theme";
import { Skeleton } from "@/ui/Skeleton";
import { useT } from "@/i18n";

/** 「大家的瞬間」載入中：3 張卡片骨架（頭列＋正方形＋回應列），形狀和真的卡片一樣 */
export const FeedSkeleton = memo(function FeedSkeleton({ width }: { width: number }) {
  const { tr } = useT();
  const { c } = useTheme();
  return (
    <View accessibilityLabel={tr("feed.paipaiIsWarmingUp")}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.card}>
          <View style={styles.head}>
            <Skeleton width={32} height={32} radius={16} />
            <View style={{ gap: 6 }}>
              <Skeleton width={96} height={12} />
              <Skeleton width={64} height={10} />
            </View>
          </View>
          <View style={[styles.polaroid, { backgroundColor: c.surface }]}>
            <Skeleton width={width - 12} height={width - 12} radius={10} />
          </View>
          <View style={styles.row}>
            <Skeleton width={230} height={42} radius={radii.pill} />
            <Skeleton width={64} height={20} />
          </View>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { paddingBottom: 26 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4, marginBottom: 10 },
  polaroid: { padding: 6, paddingBottom: 18, borderRadius: radii.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
});
