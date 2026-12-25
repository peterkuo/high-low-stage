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
- Local 清單：建置完成後登記。
- 公開目錄佇列：正式站驗證後以 `directory-queue.mjs enqueue` 投遞。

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
- 待本輪測試執行後更新。

## 已知限制與下一步
- 待實機測試項目：iPhone / iPad Safari 與 Android Chrome 加入主畫面預填名稱與全螢幕投影表現、實體簡報筆按鍵對應（部分簡報筆預設送出 `PageDown` / `ArrowRight` / `b` 黑屏鍵，使用前請留意 B 鍵會觸發全員復活）。
- 未來轉正（移除 `Beta`）時可再依舞台實戰回饋微調音效音量比例與額外多國語系潤飾。
