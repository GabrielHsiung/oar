## E2E（pixel_6）：10/13 支流程通過，118 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 168 |
| 02_feed | ✅ | 64 | 0 | 98 |
| 03_stories | ✅ | 39 | 0 | 830 |
| 04_rooms_wall | ✅ | 90 | 0 | 159 |
| 05_room | ❌ | 7 | 3 | 45 |
| 06_create_room | ❌ | 7 | 3 | 44 |
| 07_join | ❌ | 7 | 3 | 45 |
| 08_me | ✅ | 287 | 0 | 302 |
| 09_plus | ✅ | 25 | 0 | 49 |
| 10_language | ✅ | 57 | 0 | 89 |
| 11_onboarding | ✅ | 33 | 0 | 45 |
| 12_explore | ✅ | 33 | 0 | 54 |
| 13_back | ✅ | 65 | 0 | 66 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]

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
- **WARNED** assertCondition [visible(tab-camera)]
- **WARNED** tapOnElement [id=onboarding-skip|onboarding-start, index=0]
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

### 06_create_room
- **WARNED** assertCondition [visible(tab-camera)]
- **WARNED** tapOnElement [id=onboarding-skip|onboarding-start, index=0]
- **FAILED** assertCondition [visible(tab-camera)] — Assertion is false: id: tab-camera is visible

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
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 10_language
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **SKIPPED** runFlow [visible(返回|關閉|上一步|Back|Close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

