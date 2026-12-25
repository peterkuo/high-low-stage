# high-low-stage 專案交接

## 目標與使用情境
- **目標**：打造「見好就收・高低翻倍局（High-Low Stage）」A 級尾牙春酒 300 人零手機舞台淘汰與決賽翻倍工具。
- **使用情境**：電腦投影／電視大螢幕搭配簡報筆或鍵盤控場，免連網、免觀眾掏手機，支援「全場舉手淘汰」與「決賽翻倍階梯（×2 / ×4 / ×8 / ×16）」兩階段無縫切換。

## 使用者已確認的偏好、專案例外及原因
- 使用者全權授權一條龍自主建立、驗證、發布至 GitHub Pages（`v001 · Beta`）、投遞公開目錄佇列、收尾並封存對話。
- 視覺遵循 `TASTE.md`：極簡高對比實體道具質感（預設暖白紙感＋可選深色舞台模式）、純線條感 SVG 圖示、等寬數字、禁用廉價 emoji 與浮誇霓虹。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、響應式舞台排版、52 張牌引擎、防團滅保底、決賽階梯、純 WebAudio 合成音效與快捷鍵。
- `locales.js`：完整 18 語系（含 `en`、`zh-TW` 完整文案與其餘 16 語系＋`ar` RTL）。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `offline.html`：離線快取、瀏覽統計（僅正式站 `taione.goatcounter.com`）、手動更新與單檔離線下載。
- `tools/icons.mjs`：純 Node `zlib` 生成客製撲克牌幾何 PNG 圖示（180 / 192 / 512）。
- `localStorage` 鍵前綴：`high-low-stage.{language,prefs,state}`（僅使用 `getItem` / `setItem` / `removeItem`，以通過 `history.mjs` 隔離驗證）。
- 版號：`version.js` → `v001`（畫面標示 `v001 · Beta by TaiOne`）。

## 單檔離線版產生與驗收、授權和素材來源
- 以 `node tools/prepare-preview.mjs` 產生 `offline.html`，內嵌 `style.css`、`version.js`、`locales.js`、`app.js` 與 MIT `LICENSE`，保留 `#feedback` 白名單連結，不含任何外部執行期 CDN 或統計程式。
- 授權與素材詳見 `docs/RIGHTS.md`。

## 本次更新的通用偏好與範本同步狀態
- 以 `webapp-kit/template` 最新版為基底建立（2026-12-25），保留 `.webapp-kit` 與 `docs/WEBAPP-RULES.md`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 清單：已執行 `node tools/catalog.mjs --add high-low-stage "高低翻倍局"` 並刷新。
- 公開目錄佇列：已以 `node tools/directory-queue.mjs enqueue` 投遞（`v001`，`https://peterkuo.github.io/high-low-stage/`），交由 `webApps` 專屬窗口批次 `flush`。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs 4173
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/high-low-stage`（`main` 分支，GitHub Pages 根目錄）
- 正式網址：`https://peterkuo.github.io/high-low-stage/`

## 如何查核線上版本與本機待發布內容
- 正式發布後核對 `git rev-parse HEAD`、`git ls-remote origin refs/heads/main` 與 `https://peterkuo.github.io/high-low-stage/version.js`。

## 統計、搜尋驗證及索引狀態
- GoatCounter：`https://taione.goatcounter.com/count?p=/high-low-stage/&t=high-low-stage`（僅限正式站線上頂層開啟）。
- 含 `robots.txt`、`sitemap.xml`、Open Graph 與 `canonical`。

## 已測項目與結果、實機待測項目
- `node tools/prepare-preview.mjs`：`Preview v001`（已產製 `offline.html`）。
- `node --test tools/verify.mjs`：**19/19 通過**（18 語系、單檔離線與授權、SW 快取隔離、GoatCounter 範圍、目錄 18 語系名稱、歷史封存隔離、所有互動控件已接線）。
- `node tools/stability-lint.mjs high-low-stage`：**0 error / 0 warn**。
- `node tools/stability-smoke.mjs high-low-stage`：**5/5 gates 通過**。
- 專案 E2E（無頭 Edge CDP）：全場舉手淘汰、防團滅保底（避開開局 A/K 與平手）、`B` 鍵復活、決賽翻倍階梯（`×2 / ×4 / ×8 / ×16`）、見好就收 `$4,000` 紀錄與重整還原、暖白／深色舞台雙主題、`de` 與 `ar` RTL、`file://offline.html` 互動翻牌皆通過（0 `console.error` / 0 `pageerror`；`1280×800` 桌機雙模式單頁零捲軸、`390×844` 手機零水平溢位）。
- 正式站部署查證：GitHub Pages API 回報 `status: built`、`https_enforced: true`、`error: null`（`def00d337730261c852481a5d554d75376014062`，`2026-12-25T09:12:22Z`）。本機終端對 `peterkuo.github.io` 連線逾時（此網路 DNS 解析至 `202.39.62.156`），尚未自本機以 HTTP 直接取回正式站 HTML，待一般網路或手機掃碼開頁複核。
- 待實機測試項目：iPhone / iPad Safari 與 Android Chrome 加入主畫面預填名稱、全螢幕投影表現與實體簡報筆按鍵對應（部分簡報筆黑屏鍵送出 `B`，會觸發全員復活）。

## 已知限制與下一步
- 本機 OAuth token 僅具 `gist, read:org, repo` 權限、缺少 `workflow` scope，故首版提交移除 `.github/workflows/verify.yml` 以完成推送；未來若授權 `workflow` scope 可補回 CI workflow。
- 未來轉正（移除 `Beta`）時可依現場實戰回饋微調音效比例與多語系潤飾。
- 建議同步提報共通規範：`webapp-kit/template/tools/history.mjs` 的 `fixedHTML()` 尚未將 `#feedback` 白名單連結納入排除（目前本專案已於 `tools/history.mjs` 局部對齊 `verify.mjs` 邏輯）。
