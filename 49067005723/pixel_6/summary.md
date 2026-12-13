## E2E（pixel_6）：11/12 支流程通過，152 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 79 | 0 | 174 |
| 02_feed | ✅ | 61 | 2 | 105 |
| 03_stories | ✅ | 29 | 3 | 65 |
| 04_rooms_wall | ✅ | 69 | 1 | 152 |
| 05_room | ✅ | 84 | 4 | 180 |
| 06_create_room | ❌ | 22 | 2 | 70 |
| 07_join | ✅ | 33 | 3 | 81 |
| 08_me | ✅ | 164 | 6 | 270 |
| 09_plus | ✅ | 24 | 0 | 52 |
| 10_language | ✅ | 48 | 0 | 91 |
| 11_onboarding | ✅ | 30 | 1 | 53 |
| 12_explore | ✅ | 33 | 2 | 72 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **WARNED** scrollUntilVisible [id=feed-post-.*-swap, direction=DOWN]
- **WARNED** tapOnElement [id=feed-post-.*-swap, index=0]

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
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]

### 05_room
- **WARNED** scrollUntilVisible [text=加任務, direction=DOWN]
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

### 11_onboarding
- **WARNED** tapOnElement [id=onboarding-next]

### 12_explore
- **SKIPPED** runFlow [visible(page-back|photos-back|viewer-close|story-close)]
- **SKIPPED** runFlow [visible(先離開|Leave for now)]
- **WARNED** scrollUntilVisible [id=explore-create, direction=DOWN]
- **WARNED** tapOnElement [id=explore-create]

