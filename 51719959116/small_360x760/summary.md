## E2E（small_360x760）：15/15 支流程通過，178 張截圖，logcat JS 錯誤／當機 0 行

| 流程 | 結果 | 完成步驟 | 沒過 | 秒 |
|---|---|---|---|---|
| 01_camera | ✅ | 81 | 0 | 192 |
| 02_feed | ✅ | 87 | 2 | 138 |
| 03_stories | ✅ | 41 | 0 | 62 |
| 04_rooms_wall | ✅ | 101 | 0 | 184 |
| 05_room | ✅ | 102 | 0 | 187 |
| 06_create_room | ✅ | 45 | 0 | 75 |
| 07_join | ✅ | 46 | 0 | 70 |
| 08_me | ✅ | 112 | 14 | 289 |
| 09_plus | ✅ | 23 | 1 | 49 |
| 10_language | ✅ | 62 | 0 | 118 |
| 11_onboarding | ✅ | 35 | 0 | 54 |
| 12_explore | ✅ | 35 | 0 | 60 |
| 13_back | ✅ | 67 | 0 | 77 |
| 14_relaunch | ✅ | 51 | 0 | 113 |
| 15_recap_review | ✅ | 104 | 0 | 162 |

### 02_feed
- **SKIPPED** runFlow [visible(reaction-picker), sourceDescription=../subflows/sheet-close.yaml]
- **SKIPPED** runFlow [visible(feed-post-.*-swap)]
- **WARNED** scrollUntilVisible [id=feed-end-shoot, direction=DOWN]
- **WARNED** tapOnElement [id=feed-end-shoot]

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
- **SKIPPED** runFlow [visible(page-back)]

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

