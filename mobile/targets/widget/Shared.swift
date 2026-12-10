// 拍拍 小工具共用：讀 App Group 的資料（格式＝mobile/src/features/widgets/data.ts 的 WidgetData）
// ⚠️ 未測試（沒有 Apple 帳號）。
import Foundation
import SwiftUI
import UIKit
import WidgetKit

let appGroup = "group.app.paipai.social"
let scheme = "app.paipai.social"

struct WidgetFriend: Codable {
  let postId: String
  let userId: String
  let name: String
  let room: String
  let task: String
  let caption: String
  let createdAt: String
  let photoRef: String
}

struct WidgetSession: Codable {
  let task: String
  let running: Bool
  let accumulatedSec: Double
  /** 裝置時鐘 ms；暫停中為 nil */
  let resumedAt: Double?
  let startedAt: Double
}

struct WidgetData: Codable {
  let v: Int
  let signedIn: Bool
  let updatedAt: Double
  let day: String
  let friend: WidgetFriend?
  let streak: Int
  let doneToday: Bool
  let session: WidgetSession?
}

enum SharedStore {
  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  static func load() -> WidgetData? {
    guard let raw = defaults?.string(forKey: "widget.data"), let bytes = raw.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(WidgetData.self, from: bytes)
  }

  static func image() -> UIImage? {
    guard let b64 = defaults?.string(forKey: "widget.image"), let bytes = Data(base64Encoded: b64) else { return nil }
    return UIImage(data: bytes)
  }
}

struct PaipaiEntry: TimelineEntry {
  let date: Date
  let data: WidgetData?
  let image: UIImage?
}

/** 每 30 分鐘換一次（時間文字、跨日）；App 改資料時會主動 reloadAllTimelines */
struct PaipaiProvider: TimelineProvider {
  func placeholder(in context: Context) -> PaipaiEntry { PaipaiEntry(date: Date(), data: nil, image: nil) }

  func getSnapshot(in context: Context, completion: @escaping (PaipaiEntry) -> Void) {
    completion(PaipaiEntry(date: Date(), data: SharedStore.load(), image: SharedStore.image()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<PaipaiEntry>) -> Void) {
    let now = Date()
    let data = SharedStore.load()
    let image = SharedStore.image()
    let entries = (0..<4).map { i in PaipaiEntry(date: now.addingTimeInterval(Double(i) * 1800), data: data, image: image) }
    completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(2 * 3600))))
  }
}

/* ───────── 文字（和 data.ts 的 friendTime／todayView 一樣的規則） ───────── */

func parseISO(_ s: String) -> Date? {
  let f = ISO8601DateFormatter()
  f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  if let d = f.date(from: s) { return d }
  f.formatOptions = [.withInternetDateTime]
  return f.date(from: s)
}

func friendTime(_ iso: String, now: Date) -> String {
  guard let d = parseISO(iso) else { return "" }
  let diff = now.timeIntervalSince(d)
  if diff < 60 { return "剛剛" }
  if diff < 3600 { return "\(Int(diff / 60)) 分鐘前" }
  if diff < 86400 { return "\(Int(diff / 3600)) 小時前" }
  let c = Calendar.current.dateComponents([.month, .day], from: d)
  return "\(c.month ?? 0)/\(c.day ?? 0)"
}

func dayKey(_ d: Date) -> String {
  let f = DateFormatter()
  f.calendar = Calendar(identifier: .gregorian)
  f.dateFormat = "yyyy-MM-dd"
  return f.string(from: d)
}

func friendURL(_ f: WidgetFriend?, now: Date) -> URL {
  if let f = f, let d = parseISO(f.createdAt), now.timeIntervalSince(d) < 86400 {
    let id = f.userId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? f.userId
    return URL(string: "\(scheme)://story/\(id)")!
  }
  return URL(string: "\(scheme)://feed")!
}

let cameraURL = URL(string: "\(scheme)://")!

extension View {
  /** iOS 17 的小工具底色（containerBackground） */
  @ViewBuilder func paipaiBackground<B: View>(@ViewBuilder _ bg: () -> B) -> some View {
    if #available(iOS 17.0, *) {
      self.containerBackground(for: .widget, content: bg)
    } else {
      self.background(bg())
    }
  }
}
