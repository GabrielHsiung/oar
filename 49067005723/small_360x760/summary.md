## E2E（small_360x760）：9/12 支流程通過，148 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 187 |
| 02_feed | ✅ | 34 | 7 | 106 |
| 03_stories | ✅ | 29 | 3 | 68 |
| 04_rooms_wall | ✅ | 64 | 3 | 152 |
| 05_room | ✅ | 74 | 5 | 168 |
| 06_create_room | ❌ | 22 | 2 | 75 |
| 07_join | ✅ | 33 | 3 | 85 |
| 08_me | ✅ | 141 | 11 | 268 |
| 09_plus | ✅ | 24 | 0 | 57 |
| 10_language | ❌ | 13 | 1 | 48 |
| 11_onboarding | ❌ | 13 | 2 | 51 |
| 12_explore | ✅ | 33 | 2 | 77 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker)]
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** tapOnElement [id=feed-post-.*-reactors, index=0]
- **SKIPPED** runFlow [visible(reactors-sheet), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** tapOnElement [id=feed-post-.*-comment, index=0]
- **SKIPPED** runFlow [visible(comments-input)]
- **SKIPPED** runFlow [visible(comments-sheet), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** tapOnElement [id=feed-post-.*-more, index=0]
- **SKIPPED** runFlow [notVisible(tab-feed), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** scrollUntilVisible [id=feed-post-.*-swap, direction=DOWN]
- **WARNED** tapOnElement [id=feed-post-.*-swap, index=0]
- **WARNED** scrollUntilVisible [id=feed-end-shoot, direction=DOWN]
- **WARNED** tapOnElement [id=feed-end-shoot]

### 03_stories
- **WARNED** tapOnElement [text=送一顆愛心|收回愛心]
- **WARNED** tapOnElement [id=story-close]
- **WARNED** tapOnElement [id=story-close]
- **SKIPPED** runFlow [notVisible(tab-feed), sourceDescription=../subflows/back.yaml]

### 04_rooms_wall
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** tapOnElement [id=rooms-room-room-run]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** scrollUntilVisible [id=rooms-room-room-web, direction=DOWN]
- **WARNED** tapOnElement [id=rooms-room-room-web]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 05_room
- **WARNED** scrollUntilVisible [text=加任務, direction=DOWN]
- **WARNED** tapOnElement [text=加任務]
- **SKIPPED** runFlow [visible(任務名稱)]
- **SKIPPED** runFlow [visible(加進去), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** tapOnElement [text=看旅程成果]
- **SKIPPED** runFlow [notVisible(tab-progress), sourceDescription=../subflows/back.yaml]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** tapOnElement [text=.* 位成員]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** tapOnElement [text=拍一張]

### 06_create_room
- **WARNED** tapOnElement [text=例如：每日讀經|主要任務名稱]
- **FAILED** tapOnElement [text=下一步] — Element not found: Text matching regex: 下一步

### 07_join
- **WARNED** tapOnElement [text=加入]
- **WARNED** tapOnElement [text=進房間|去打個招呼.*]
- **WARNED** tapOnElement [text=加入]

### 08_me
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** tapOnElement [id=viewer-swap]
- **SKIPPED** runFlow [notVisible(tab-me), sourceDescription=../subflows/back.yaml]
- **WARNED** scrollUntilVisible [text=看全部照片, direction=DOWN]
- **SKIPPED** runFlow [visible(看全部照片)]
- **WARNED** scrollUntilVisible [text=拍拍 Plus.*, direction=DOWN]
- **SKIPPED** runFlow [visible(拍拍 Plus.*)]
- **WARNED** scrollUntilVisible [text=通知與敲一下.*, direction=DOWN]
- **SKIPPED** runFlow [visible(通知與敲一下.*)]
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
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 09_plus
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 10_language
- **FAILED** tapOnElement [text=English.*] — Element not found: Text matching regex: English.*

### 11_onboarding
- **WARNED** scrollUntilVisible [id=about-intro, direction=DOWN]
- **FAILED** tapOnElement [id=about-intro] — Element not found: Id matching regex: about-intro

### 12_explore
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** scrollUntilVisible [id=explore-create, direction=DOWN]
- **WARNED** tapOnElement [id=explore-create]

