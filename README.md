# 諾貝爾牙醫診所｜2026 聖誕星星躲貓貓（專屬互動抽獎遊戲）

- **活動檔期**：2026/12/21 – 2026/12/26（歲末感恩・微笑迎新）
- **獎品配置（共 50 份）**：
  - **清新隨行獎**（白人旅行組超值套裝）：35 份
  - **微笑陪伴獎**（微笑帆布袋）：15 份
  - 兩項依剩餘庫存比例均勻配比抽出；50 份全數抽完時自動降級為「歲末暖心祝福禮（無限量）」。
- **玩法特色**：在溫馨手繪聖誕場景中挑戰眼力，找出 5 顆隱藏的幸運星星，集滿後點亮聖誕許願星立即揭曉歲末好禮！
- **技術架構**：純靜態 HTML/CSS/JS（可直接部署 Netlify 免費版）＋ Firebase Cloud Firestore（共用專案 `evergreen-game-9ec36`，但使用全新獨立集合 `nobel_star_clinics`，與既有 `clinics`、`star_clinics` 完全隔離）。

---

## 專案檔案說明

- `index.html`、`css/game.css`、`js/game-app.js`：全螢幕沉浸式手遊前台（預設 `?clinic=nobel` 諾貝爾牙醫診所）
- `js/lottery-engine.js`：核心防超發抽獎引擎（使用 Firestore `runTransaction` 原子扣庫存、活動時間鎖、依剩餘庫存比例均勻配比與自動降級祝福禮）
- `admin/index.html`、`js/admin-app.js`：手機版管理者後台（測試階段快速密碼 `2026`；正式上線可使用 Firebase Auth 帳號登入）
- `firestore.rules`：**四集合合一正式版安全規則**（保留既有 `clinics`、`star_clinics`、`xhx_star_clinics`，並涵蓋 `nobel_star_clinics` 的原子交易與防竄改保護）
- `netlify.toml`：Netlify 部署與 `/admin` 路由設定

---

## 正式上線前檢查清單

1. **貼上安全規則**：於 Firebase Console → Firestore Database → Rules，貼上本專案的 `firestore.rules` 並發布（一份規則即可同時保護 `clinics`、`star_clinics`、`xhx_star_clinics` 與 `nobel_star_clinics`）。
2. **建立管理員帳號**：於 Firebase Console → Authentication 啟用 Email/密碼登入並建立管理員帳號。
3. **重置庫存與關閉測試模式**：進入 `/admin` 確認已關閉「測試模式」，套用 `2026/12/21 09:00 – 12/26 21:00`，並點選「🔄 重置庫存並清空紀錄」（重置回 50 份：35 / 15）。
4. **下載專屬 QR Code**：於後台點擊「專屬網址與 QR Code」下載張貼於診所櫃檯。
