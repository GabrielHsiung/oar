## E2E（small_360x760）：7/13 支流程通過，112 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 176 |
| 02_feed | ✅ | 64 | 0 | 104 |
| 03_stories | ❌ | 16 | 1 | 50 |
| 04_rooms_wall | ✅ | 68 | 2 | 148 |
| 05_room | ❌ | 19 | 1 | 40 |
| 06_create_room | ✅ | 43 | 0 | 66 |
| 07_join | ❌ | 10 | 1 | 31 |
| 08_me | ✅ | 141 | 11 | 258 |
| 09_plus | ✅ | 24 | 0 | 50 |
| 10_language | ❌ | 13 | 1 | 46 |
| 11_onboarding | ❌ | 13 | 2 | 47 |
| 12_explore | ✅ | 33 | 0 | 58 |
| 13_back | ❌ | 25 | 1 | 59 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]

### 03_stories
- **FAILED** tapOnElement [id=story-close] — Element not found: Id matching regex: story-close

### 04_rooms_wall
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** scrollUntilVisible [id=rooms-room-room-run, direction=DOWN]
- **WARNED** tapOnElement [id=rooms-room-room-run]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 05_room
- **FAILED** scrollUntilVisible [id=tasks-add, direction=DOWN] — No visible element found: id: tasks-add

### 07_join
- **FAILED** assertCondition [visible(join-input)] — Assertion is false: id: join-input is visible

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

### 13_back
- **FAILED** assertCondition [visible(先離開)] — Assertion is false: "先離開" is visible

