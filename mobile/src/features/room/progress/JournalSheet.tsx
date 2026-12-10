import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { todayKey } from "@paipai/core/dates";
import { LIMITS } from "@paipai/core/store/actions";
import type { JournalEntry, JournalVisibility, Room } from "@paipai/core/types";
import { useActions } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { Button } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useToast } from "@/ui/Toast";
import { ConfirmSheet } from "../ConfirmSheet";
import { Chip, Field } from "../form";
import { useT } from "@/i18n";

/** 寫／改一則日誌：分享給房間或只有我（私人只在「我的私人」出現） */
export const JournalSheet = memo(function JournalSheet({
  target,
  onClose,
  room,
  prompt,
  accent,
}: {
  target: { entry: JournalEntry | null } | null;
  onClose: () => void;
  room: Room;
  prompt: string;
  accent?: string;
}) {
  const { tr } = useT();
  const actions = useActions();
  const toast = useToast();
  const [content, setContent] = useState("");
  const [vis, setVis] = useState<JournalVisibility>("room");
  const [confirmDel, setConfirmDel] = useState(false);
  const entry = target?.entry ?? null;
  useEffect(() => {
    if (!target) return;
    setContent(target.entry?.content ?? "");
    setVis(target.entry?.visibility ?? "room");
  }, [target]);

  const save = () => {
    const text = content.trim();
    if (!text) {
      haptics.warning();
      return;
    }
    const r = actions.saveJournal({ id: entry?.id, roomId: room.id, entryDate: entry?.entryDate ?? todayKey(), content: text.slice(0, LIMITS.journal), visibility: vis, photo: entry?.photo ?? null, taskId: entry?.taskId ?? null });
    if (!r.ok) {
      haptics.warning();
      toast(r.error);
      return;
    }
    haptics.success();
    toast(vis === "room" ? tr("roomProgress.sharedWithEveryone") : tr("roomProgress.savedToYourPrivateJournal"));
    onClose();
  };

  return (
    <>
      <Sheet open={!!target && !confirmDel} onClose={onClose}>
        <Text variant="headline">{entry ? tr("roomProgress.editJournal") : prompt}</Text>
        <View style={[styles.row, { marginTop: 12 }]}>
          <Chip label={tr("roomProgress.shareWithRoom")} on={vis === "room"} accent={accent} onPress={() => setVis("room")} />
          <Chip label={tr("roomProgress.justMe")} on={vis === "private"} accent={accent} onPress={() => setVis("private")} />
        </View>
        <View style={{ marginTop: 12 }}>
          <Field inSheet value={content} onChangeText={setContent} placeholder={tr("roomProgress.aFewLinesIsPlenty")} maxLength={LIMITS.journal} multiline autoFocus={!entry} accessibilityLabel={tr("roomProgress.journalEntry")} />
        </View>
        <Button title={tr("common.save")} onPress={save} disabled={!content.trim()} style={{ marginTop: 16 }} />
        {entry && <Button title={tr("roomProgress.deleteThisEntry")} variant="ghost" onPress={() => setConfirmDel(true)} style={{ marginTop: 6 }} />}
      </Sheet>
      <ConfirmSheet
        open={confirmDel}
        title={tr("roomProgress.deleteThisJournalEntry")}
        body={tr("roomProgress.onceDeletedItCantBe")}
        confirm={tr("common.delete")}
        danger
        onClose={() => setConfirmDel(false)}
        onConfirm={() => {
          setConfirmDel(false);
          if (!entry) return;
          const r = actions.deleteJournal(entry.id);
          if (!r.ok) toast(r.error);
          else toast(tr("common.deleted"));
          onClose();
        }}
      />
    </>
  );
});

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 8 } });
