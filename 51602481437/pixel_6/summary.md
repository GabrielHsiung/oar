## E2E（pixel_6）：13/15 支流程通過，168 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 81 | 0 | 222 |
| 02_feed | ✅ | 87 | 2 | 154 |
| 03_stories | ❌ | 16 | 1 | 60 |
| 04_rooms_wall | ✅ | 101 | 0 | 201 |
| 05_room | ✅ | 102 | 0 | 192 |
| 06_create_room | ✅ | 45 | 0 | 87 |
| 07_join | ✅ | 46 | 0 | 81 |
| 08_me | ✅ | 289 | 0 | 346 |
| 09_plus | ✅ | 27 | 0 | 60 |
| 10_language | ❌ | 45 | 1 | 113 |
| 11_onboarding | ✅ | 35 | 0 | 60 |
| 12_explore | ✅ | 35 | 0 | 72 |
| 13_back | ✅ | 67 | 0 | 91 |
| 14_relaunch | ✅ | 51 | 0 | 120 |
| 15_recap_review | ✅ | 104 | 0 | 167 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(feed-post-.*-swap)]
- **WARNED** scrollUntilVisible [id=feed-end-shoot, direction=DOWN]
- **WARNED** tapOnElement [id=feed-end-shoot]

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
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 10_language
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **FAILED** tapOnElement [id=tab-me] — Element not found: Id matching regex: tab-me

### 15_recap_review
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

