"use no memo";
/**
 * Android「朋友的瞬間」小工具（2×2，可拉成 4×2）：最新一張朋友的照片，拍立得樣式。
 *
 * - 窄（< 250dp）：照片在上、相紙下緣寫「名字 · 3 分鐘前」與旅程名稱；上方一條紙膠帶。
 * - 寬：照片在左（正方形），右邊名字、旅程／任務、說明、時間。
 * - 點一下：那位朋友的限時動態（app.paipai.social://story/<userId>）；超過 24 小時的照片開「大家的瞬間」。
 * - 沒有照片：天空漸層＋海豹，點了開「大家的瞬間」。
 *
 * 注意：這裡的元件是 react-native-android-widget 的描述（會被轉成 Android 的 RemoteViews／點陣圖），
 * 不是一般的 RN 元件；只能用 FlexWidget／TextWidget／ImageWidget／OverlapWidget。
 */
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ImageWidgetSource } from "react-native-android-widget";
import { friendTime, links, type WidgetData } from "../data";
import { widgetDark, widgetLight, type WidgetColors } from "./theme";
import { tr } from "@/i18n";

export interface FriendWidgetProps {
  data: WidgetData | null;
  /** 縮圖 file://（沒有為 null） */
  image: string | null;
  width: number;
  height: number;
  now?: number;
}

const PAD = 8;
const TAPE_W = 46;

function Tape({ c, width }: { c: WidgetColors; width: number }) {
  return (
    <FlexWidget
      style={{
        width: TAPE_W,
        height: 14,
        marginLeft: Math.max(0, Math.round((width - TAPE_W) / 2)),
        marginTop: 0,
        backgroundColor: c.tape,
        borderRadius: 2,
        rotation: -4,
      }}
    />
  );
}

function Empty({ c, data }: { c: WidgetColors; data: WidgetData | null }) {
  const signedIn = !!data?.signedIn;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: signedIn ? links.feed : links.camera }}
      accessibilityLabel={tr("widgets.paipaiFriendsMoments")}
      style={{
        height: "match_parent",
        width: "match_parent",
        borderRadius: 24,
        padding: 14,
        backgroundGradient: { from: c.skyFrom, to: c.skyTo, orientation: "TL_BR" },
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <TextWidget text="🦭" style={{ fontSize: 34 }} allowFontScaling={false} />
      <TextWidget
        text={signedIn ? tr("widgets.noMomentsFromFriendsYet") : tr("widgets.openPaipai")}
        style={{ fontSize: 14, fontWeight: "700", color: c.text, marginTop: 6, textAlign: "center" }}
        maxLines={1}
        truncate="END"
      />
      <TextWidget
        text={signedIn ? tr("widgets.inviteFriendsToSnapTogether") : tr("widgets.signInToSeeFriends")}
        style={{ fontSize: 11, color: c.textMuted, marginTop: 2, textAlign: "center" }}
        maxLines={2}
        truncate="END"
      />
    </FlexWidget>
  );
}

function Photo({ c, image, w, h, radius }: { c: WidgetColors; image: string | null; w: number; h: number; radius: number }) {
  if (!image) {
    return (
      <FlexWidget style={{ width: w, height: h, borderRadius: radius, backgroundColor: c.photoBg, justifyContent: "center", alignItems: "center" }}>
        <TextWidget text="📷" style={{ fontSize: 26 }} allowFontScaling={false} />
      </FlexWidget>
    );
  }
  // file:// 由原生 ResourceUtils 直接解碼（型別只列了 http／data／require）
  return <ImageWidget image={image as ImageWidgetSource} imageWidth={w} imageHeight={h} radius={radius} resizeMode="cover" />;
}

function Polaroid({ data, image, width, height, now, c }: Required<FriendWidgetProps> & { c: WidgetColors }) {
  const f = data!.friend!;
  const wide = width >= 250;
  const when = friendTime(f.createdAt, now);
  const label = tr("widgets.sPhoto", { name: f.name, when, v: f.room ? tr("widgets.commaRoom", { room: f.room }) : "" });
  const uri = links.friend(f, now);

  if (wide) {
    const side = Math.max(60, height - PAD * 2);
    const sub = [f.room, f.task].filter(Boolean).join(" · ");
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri }}
        accessibilityLabel={label}
        style={{ height: "match_parent", width: "match_parent", borderRadius: 24, padding: PAD, backgroundColor: c.paper, flexDirection: "row", alignItems: "center" }}
      >
        <Photo c={c} image={image} w={side} h={side} radius={16} />
        <FlexWidget style={{ flex: 1, height: "match_parent", paddingLeft: 12, paddingRight: 4, paddingVertical: 4, flexDirection: "column", justifyContent: "space-between" }}>
          <FlexWidget style={{ flexDirection: "column", width: "match_parent" }}>
            <TextWidget text={f.name} style={{ fontSize: 16, fontWeight: "800", color: c.text }} maxLines={1} truncate="END" />
            {sub ? <TextWidget text={sub} style={{ fontSize: 12, fontWeight: "500", color: c.primary, marginTop: 2 }} maxLines={1} truncate="END" /> : null}
            {f.caption ? <TextWidget text={f.caption} style={{ fontSize: 13, color: c.textMuted, marginTop: 6 }} maxLines={2} truncate="END" /> : null}
          </FlexWidget>
          <FlexWidget style={{ flexDirection: "row", alignItems: "center", width: "match_parent", justifyContent: "space-between" }}>
            <TextWidget text={when} style={{ fontSize: 11, fontWeight: "700", color: c.textFaint }} maxLines={1} />
            <FlexWidget style={{ backgroundColor: c.accentSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <TextWidget text={tr("common.paipai")} style={{ fontSize: 10, fontWeight: "800", color: c.onAccent }} allowFontScaling={false} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  // 窄：拍立得（下緣比較厚，寫字）
  const footer = 36;
  const photoW = Math.max(60, width - PAD * 2);
  const photoH = Math.max(60, height - PAD * 2 - footer);
  return (
    <OverlapWidget style={{ height: "match_parent", width: "match_parent" }}>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri }}
        accessibilityLabel={label}
        style={{ height: "match_parent", width: "match_parent", borderRadius: 22, paddingTop: PAD, paddingHorizontal: PAD, backgroundColor: c.paper, flexDirection: "column" }}
      >
        <Photo c={c} image={image} w={photoW} h={photoH} radius={14} />
        <FlexWidget style={{ width: "match_parent", height: footer, flexDirection: "column", justifyContent: "center", paddingHorizontal: 2 }}>
          <FlexWidget style={{ flexDirection: "row", alignItems: "center", width: "match_parent" }}>
            <TextWidget text={f.name} style={{ fontSize: 13, fontWeight: "800", color: c.text }} maxLines={1} truncate="END" />
            <TextWidget text={` · ${when}`} style={{ fontSize: 11, fontWeight: "600", color: c.textFaint }} maxLines={1} />
          </FlexWidget>
          {f.room ? <TextWidget text={f.room} style={{ fontSize: 10, fontWeight: "500", color: c.textMuted }} maxLines={1} truncate="END" /> : null}
        </FlexWidget>
      </FlexWidget>
      <Tape c={c} width={width} />
    </OverlapWidget>
  );
}

function render(props: FriendWidgetProps, c: WidgetColors) {
  const now = props.now ?? Date.now();
  if (!props.data?.signedIn || !props.data.friend) return <Empty c={c} data={props.data} />;
  return <Polaroid data={props.data} image={props.image} width={props.width} height={props.height} now={now} c={c} />;
}

/** 回傳 { light, dark }：系統深淺色由 Android 自己挑 */
export function friendWidget(props: FriendWidgetProps) {
  return { light: render(props, widgetLight), dark: render(props, widgetDark) };
}
