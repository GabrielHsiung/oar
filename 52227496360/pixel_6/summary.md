## E2E（pixel_6）：15/17 支流程通過，180 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 81 | 0 | 183 |
| 02_feed | ✅ | 87 | 2 | 140 |
| 03_stories | ✅ | 40 | 1 | 68 |
| 04_rooms_wall | ✅ | 101 | 0 | 183 |
| 05_room | ❌ | 86 | 1 | 179 |
| 06_create_room | ✅ | 36 | 0 | 66 |
| 07_join | ✅ | 46 | 0 | 73 |
| 08_me | ✅ | 112 | 14 | 287 |
| 09_plus | ✅ | 23 | 1 | 46 |
| 10_language | ✅ | 62 | 0 | 115 |
| 11_onboarding | ✅ | 35 | 0 | 49 |
| 12_explore | ✅ | 35 | 0 | 58 |
| 13_back | ✅ | 61 | 0 | 71 |
| 14_relaunch | ✅ | 51 | 0 | 111 |
| 15_recap_review | ✅ | 104 | 0 | 163 |
| 16_scroll_on_photo | ❌ | 27 | 1 | 68 |
| 17_free_vs_plus | ✅ | 52 | 0 | 88 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(feed-post-.*-swap)]
- **WARNED** scrollUntilVisible [id=feed-end-shoot, direction=DOWN]
- **WARNED** tapOnElement [id=feed-end-shoot]

### 03_stories
- **WARNED** tapOnElement [id=story-heart]

### 04_rooms_wall
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 05_room
- **SKIPPED** runFlow [visible(加進去), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(progress-summary)]
- **SKIPPED** runFlow [notVisible(tab-progress), sourceDescription=../subflows/back.yaml]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [notVisible(room-menu)]
- **FAILED** scrollUntilVisible [id=room-members, direction=UP] — No visible element found: id: room-members

### 08_me
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(viewer-swap)]
- **SKIPPED** runFlow [notVisible(tab-me), sourceDescription=../subflows/back.yaml]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** scrollUntilVisible [text=我的相框.*, direction=DOWN]
- **SKIPPED** runFlow [visible(我的相框.*)]
- **WARNED** scrollUntilVisible [text=每日一句.*, direction=DOWN]
- **SKIPPED** runFlow [visible(每日一句.*)]
- **WARNED** scrollUntilVisible [text=觸感回饋.*, direction=DOWN]
- **WARNED** tapOnElement [text=觸感回饋.*]
- **WARNED** tapOnElement [text=觸感回饋.*]
- **WARNED** scrollUntilVisible [text=語言.*, direction=DOWN]
- **SKIPPED** runFlow [visible(語言.*)]
- **WARNED** scrollUntilVisible [text=時區.*, direction=DOWN]
- **SKIPPED** runFlow [visible(時區.*)]
- **WARNED** scrollUntilVisible [text=已封鎖的人.*, direction=DOWN]
- **SKIPPED** runFlow [visible(已封鎖的人.*)]
- **WARNED** scrollUntilVisible [text=給拍拍評分.*, direction=DOWN]
- **SKIPPED** runFlow [visible(給拍拍評分.*)]
- **WARNED** scrollUntilVisible [text=意見回饋／回報問題.*, direction=DOWN]
- **SKIPPED** runFlow [visible(意見回饋／回報問題.*)]
- **WARNED** scrollUntilVisible [text=關於拍拍.*, direction=DOWN]
- **SKIPPED** runFlow [visible(關於拍拍.*)]
- **WARNED** scrollUntilVisible [text=登入方式.*, direction=DOWN]
- **SKIPPED** runFlow [visible(登入方式.*)]
- **WARNED** scrollUntilVisible [text=登出.*, direction=DOWN]
- **SKIPPED** runFlow [visible(登出.*)]
- **WARNED** scrollUntilVisible [text=刪除帳號, direction=DOWN]
- **SKIPPED** runFlow [visible(刪除帳號)]

### 09_plus
- **WARNED** tapOnElement [text=月.*|年.*, index=0]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 10_language
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 15_recap_review
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(journey-due-later)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 16_scroll_on_photo
- **FAILED** swipe [direction=UP] — Element not found: Id matching regex: room-photo-strip

