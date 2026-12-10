// 「朋友的瞬間」（systemSmall＝2×2、systemMedium＝4×2）：最新一張朋友照片，拍立得樣式。
// 點一下：那位朋友的限時動態（24 小時內）或「大家的瞬間」。⚠️ 未測試（沒有 Apple 帳號）。
import SwiftUI
import WidgetKit

struct FriendWidget: Widget {
  let kind = "PaipaiFriend"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PaipaiProvider()) { entry in
      FriendView(entry: entry)
    }
    .configurationDisplayName("朋友的瞬間")
    .description("朋友最新的一張照片，點一下看他的限時動態")
    .supportedFamilies([.systemSmall, .systemMedium])
    .contentMarginsDisabled()
  }
}

struct FriendView: View {
  @Environment(\.widgetFamily) var family
  let entry: PaipaiEntry

  var body: some View {
    Group {
      if let data = entry.data, data.signedIn, let f = data.friend {
        if family == .systemMedium { wide(f) } else { polaroid(f) }
      } else {
        empty(signedIn: entry.data?.signedIn ?? false)
      }
    }
    .paipaiBackground { Color("paper") }
  }

  @ViewBuilder func photo(_ radius: CGFloat) -> some View {
    if let img = entry.image {
      Image(uiImage: img).resizable().scaledToFill()
        .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
    } else {
      RoundedRectangle(cornerRadius: radius, style: .continuous).fill(Color("seaSoft"))
        .overlay(Image(systemName: "camera.fill").foregroundStyle(Color("sea")))
    }
  }

  func polaroid(_ f: WidgetFriend) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      GeometryReader { g in photo(14).frame(width: g.size.width, height: g.size.height).clipped() }
      HStack(spacing: 0) {
        Text(f.name).font(.system(size: 13, weight: .heavy)).foregroundStyle(Color("ink")).lineLimit(1)
        Text(" · \(friendTime(f.createdAt, now: entry.date))").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color("inkFaint")).lineLimit(1)
      }
      if !f.room.isEmpty {
        Text(f.room).font(.system(size: 10, weight: .medium)).foregroundStyle(Color("inkMuted")).lineLimit(1)
      }
    }
    .padding(EdgeInsets(top: 8, leading: 8, bottom: 6, trailing: 8))
    .overlay(alignment: .top) {
      // 紙膠帶
      RoundedRectangle(cornerRadius: 2).fill(Color("sun").opacity(0.7)).frame(width: 46, height: 14).rotationEffect(.degrees(-4)).offset(y: -2)
    }
    .widgetURL(friendURL(f, now: entry.date))
  }

  func wide(_ f: WidgetFriend) -> some View {
    let sub = [f.room, f.task].filter { !$0.isEmpty }.joined(separator: " · ")
    return HStack(spacing: 12) {
      GeometryReader { g in photo(16).frame(width: g.size.height, height: g.size.height).clipped() }
        .aspectRatio(1, contentMode: .fit)
      VStack(alignment: .leading, spacing: 2) {
        Text(f.name).font(.system(size: 16, weight: .heavy)).foregroundStyle(Color("ink")).lineLimit(1)
        if !sub.isEmpty { Text(sub).font(.system(size: 12, weight: .medium)).foregroundStyle(Color("sea")).lineLimit(1) }
        if !f.caption.isEmpty { Text(f.caption).font(.system(size: 13)).foregroundStyle(Color("inkMuted")).lineLimit(2).padding(.top, 4) }
        Spacer(minLength: 0)
        HStack {
          Text(friendTime(f.createdAt, now: entry.date)).font(.system(size: 11, weight: .bold)).foregroundStyle(Color("inkFaint"))
          Spacer()
          Text("拍拍").font(.system(size: 10, weight: .heavy)).foregroundStyle(Color("onSun"))
            .padding(.horizontal, 8).padding(.vertical, 2).background(Capsule().fill(Color("sunSoft")))
        }
      }
      .padding(.vertical, 4)
    }
    .padding(8)
    .widgetURL(friendURL(f, now: entry.date))
  }

  func empty(signedIn: Bool) -> some View {
    VStack(spacing: 4) {
      Text("🦭").font(.system(size: 34))
      Text(signedIn ? "還沒有朋友的瞬間" : "打開拍拍").font(.system(size: 14, weight: .bold)).foregroundStyle(Color("ink"))
      Text(signedIn ? "邀朋友一起拍拍 ›" : "登入後這裡會出現朋友的照片").font(.system(size: 11)).foregroundStyle(Color("inkMuted")).multilineTextAlignment(.center)
    }
    .padding(14)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(LinearGradient(colors: [Color("skyFrom"), Color("skyTo")], startPoint: .topLeading, endPoint: .bottomTrailing))
    .widgetURL(URL(string: signedIn ? "\(scheme)://feed" : "\(scheme)://")!)
  }
}
