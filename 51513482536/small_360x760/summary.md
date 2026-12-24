## E2E（small_360x760）：10/14 支流程通過，134 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 159 |
| 02_feed | ✅ | 87 | 0 | 116 |
| 03_stories | ✅ | 39 | 0 | 52 |
| 04_rooms_wall | ✅ | 90 | 0 | 160 |
| 05_room | ✅ | 100 | 0 | 159 |
| 06_create_room | ✅ | 43 | 0 | 65 |
| 07_join | ❌ | 7 | 3 | 44 |
| 08_me | ✅ | 287 | 0 | 297 |
| 09_plus | ❌ | 7 | 3 | 44 |
| 10_language | ❌ | 7 | 3 | 44 |
| 11_onboarding | ✅ | 33 | 0 | 43 |
| 12_explore | ✅ | 33 | 0 | 52 |
| 13_back | ✅ | 65 | 0 | 66 |
| 14_relaunch | ❌ | 37 | 1 | 110 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(feed-post-.*-swap)]

### 04_rooms_wall
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 05_room
- **SKIPPED** runFlow [visible(加進去), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(progress-summary)]
- **SKIPPED** runFlow [notVisible(tab-progress), sourceDescription=../subflows/back.yaml]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [notVisible(room-menu)]
- **SKIPPED** runFlow [visible(page-back)]

### 07_join
- **WARNED** assertCondition [visible(tab-camera)]
- **WARNED** tapOnElement [id=onboarding-skip|onboarding-start, index=0]
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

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
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 09_plus
- **WARNED** assertCondition [visible(tab-camera)]
- **WARNED** tapOnElement [id=onboarding-skip|onboarding-start, index=0]
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

### 10_language
- **WARNED** assertCondition [visible(tab-camera)]
- **WARNED** tapOnElement [id=onboarding-skip|onboarding-start, index=0]
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

### 14_relaunch
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

