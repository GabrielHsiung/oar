// 「今天」（systemSmall／systemMedium＋鎖定畫面 accessoryRectangular）：🔥 連續天數、計時、還沒拍就開相機。
// iOS 可以讓計時每秒跳（Text(.timer)），Android 只顯示出發時間。⚠️ 未測試（沒有 Apple 帳號）。
import SwiftUI
import WidgetKit

struct TodayWidget: Widget {
  let kind = "PaipaiToday"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PaipaiProvider()) { entry in
      TodayView(entry: entry)
    }
    .configurationDisplayName("今天")
    .description("連續天數、計時狀態，還沒拍就一鍵開相機")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
  }
}

enum TodayKind { case signedOut, timer, done, todo }

struct TodayState {
  let kind: TodayKind
  let streak: Int
  let title: String
  let subtitle: String
  /** 計時中：用來讓 Text(.timer) 自己跳（＝現在 − 經過時間） */
  let timerStart: Date?
}

/** 和 data.ts 的 todayView 同一套規則 */
func todayState(_ d: WidgetData?, now: Date) -> TodayState {
  guard let d = d, d.signedIn else { return TodayState(kind: .signedOut, streak: 0, title: "打開拍拍", subtitle: "登入後這裡會顯示今天的狀態", timerStart: nil) }
  let today = dayKey(now)
  let yesterday = dayKey(now.addingTimeInterval(-86400))
  let sameDay = d.day == today
  let streak = (sameDay || (d.day == yesterday && d.doneToday)) ? d.streak : 0
  if let s = d.session {
    if s.running, let resumed = s.resumedAt {
      let start = Date(timeIntervalSince1970: resumed / 1000).addingTimeInterval(-s.accumulatedSec)
      let f = DateFormatter()
      f.locale = Locale(identifier: "zh_TW")
      f.dateFormat = "a h:mm"
      return TodayState(kind: .timer, streak: streak, title: s.task, subtitle: "\(f.string(from: Date(timeIntervalSince1970: s.startedAt / 1000))) 出發", timerStart: start)
    }
    return TodayState(kind: .timer, streak: streak, title: s.task, subtitle: "暫停中 · 已累積 \(Int(s.accumulatedSec / 60)) 分鐘", timerStart: nil)
  }
  if sameDay && d.doneToday { return TodayState(kind: .done, streak: streak, title: "今天拍過了", subtitle: streak > 0 ? "連續 \(streak) 天，明天見！" : "明天也一起加油", timerStart: nil) }
  return TodayState(kind: .todo, streak: streak, title: "還沒拍今天的", subtitle: streak > 0 ? "拍一張，讓 🔥 變成 \(streak + 1) 天" : "拍一張，點亮今天的火", timerStart: nil)
}

struct TodayView: View {
  @Environment(\.widgetFamily) var family
  let entry: PaipaiEntry

  var body: some View {
    let st = todayState(entry.data, now: entry.date)
    Group {
      if family == .accessoryRectangular { lockScreen(st) } else if family == .systemSmall { small(st) } else { medium(st) }
    }
    .widgetURL(cameraURL)
    .paipaiBackground { Color("paper") }
  }

  func flame(_ st: TodayState, size: CGFloat) -> some View {
    VStack(spacing: 0) {
      Text(st.streak > 0 ? "🔥" : "🌱").font(.system(size: size))
      Text("\(st.streak)").font(.system(size: size * 0.8, weight: .heavy)).foregroundStyle(st.streak > 0 ? Color("onSun") : Color("inkMuted"))
    }
    .frame(width: size * 3, height: size * 3)
    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(st.streak > 0 ? Color("sunSoft") : Color("seaSoft")))
  }

  @ViewBuilder func subtitle(_ st: TodayState) -> some View {
    if let start = st.timerStart {
      HStack(spacing: 4) {
        Text(start, style: .timer).monospacedDigit()
        Text("· \(st.subtitle)")
      }
      .font(.system(size: 12, weight: .semibold)).foregroundStyle(Color("sea")).lineLimit(1)
    } else {
      Text(st.subtitle).font(.system(size: 12, weight: .medium)).foregroundStyle(Color("inkMuted")).lineLimit(2)
    }
  }

  func shutter(_ size: CGFloat) -> some View {
    Link(destination: cameraURL) {
      ZStack {
        Circle().fill(Color("sun"))
        Circle().fill(LinearGradient(colors: [Color(red: 0.30, green: 0.69, blue: 0.98), Color("sea")], startPoint: .topLeading, endPoint: .bottomTrailing))
          .overlay(Circle().stroke(.white, lineWidth: 2)).padding(4)
        Image(systemName: "camera.fill").font(.system(size: size * 0.32)).foregroundStyle(.white)
      }
      .frame(width: size, height: size)
    }
  }

  func small(_ st: TodayState) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        flame(st, size: 14)
        Spacer()
        if st.kind == .todo { shutter(44) }
      }
      Spacer(minLength: 0)
      Text(st.title).font(.system(size: 15, weight: .heavy)).foregroundStyle(Color("ink")).lineLimit(1)
      subtitle(st)
    }
    .padding(2)
  }

  func medium(_ st: TodayState) -> some View {
    HStack(spacing: 12) {
      flame(st, size: 18)
      VStack(alignment: .leading, spacing: 2) {
        Text(st.title).font(.system(size: 17, weight: .heavy)).foregroundStyle(Color("ink")).lineLimit(1)
        subtitle(st)
      }
      Spacer()
      switch st.kind {
      case .todo: shutter(56)
      case .done: Image(systemName: "checkmark.circle.fill").font(.system(size: 36)).foregroundStyle(Color("leaf"))
      case .timer: Image(systemName: "timer").font(.system(size: 30)).foregroundStyle(Color("sea"))
      case .signedOut: EmptyView()
      }
    }
  }

  func lockScreen(_ st: TodayState) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      Text("🔥 \(st.streak) · \(st.title)").font(.headline).lineLimit(1)
      if let start = st.timerStart { Text(start, style: .timer).monospacedDigit() } else { Text(st.subtitle).font(.caption).lineLimit(1) }
    }
  }
}
