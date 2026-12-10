// 拍拍 iOS 小工具進入點（WidgetKit）。⚠️ 未測試（沒有 Apple 帳號）。
import SwiftUI
import WidgetKit

@main
struct PaipaiWidgetBundle: WidgetBundle {
  var body: some Widget {
    FriendWidget()
    TodayWidget()
  }
}
