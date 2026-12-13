## E2E（small_360x760）：8/13 支流程通過，110 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 169 |
| 02_feed | ✅ | 64 | 0 | 103 |
| 03_stories | ❌ | 14 | 1 | 46 |
| 04_rooms_wall | ✅ | 68 | 2 | 148 |
| 05_room | ❌ | 21 | 1 | 51 |
| 06_create_room | ✅ | 43 | 0 | 65 |
| 07_join | ❌ | 10 | 1 | 30 |
| 08_me | ❌ | 155 | 2 | 216 |
| 09_plus | ✅ | 24 | 0 | 51 |
| 10_language | ✅ | 52 | 0 | 88 |
| 11_onboarding | ✅ | 33 | 0 | 46 |
| 12_explore | ✅ | 33 | 0 | 57 |
| 13_back | ❌ | 32 | 1 | 50 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]

### 03_stories
- **FAILED** tapOnElement [id=story-heart] — Element not found: Id matching regex: story-heart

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
- **FAILED** tapOnElement [id=tasks-add] — Element not found: Id matching regex: tasks-add

### 07_join
- **FAILED** assertCondition [visible(join-submit)] — Assertion is false: id: join-submit is visible

### 08_me
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(viewer-swap)]
- **SKIPPED** runFlow [notVisible(tab-me), sourceDescription=../subflows/back.yaml]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **FAILED** runFlow [visible(時區.*)] — Element not found: Text matching regex: 時區.*
- **FAILED** tapOnElement [text=時區.*] — Element not found: Text matching regex: 時區.*

### 09_plus
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 10_language
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 13_back
- **FAILED** assertCondition [visible(join-submit)] — Assertion is false: id: join-submit is visible

