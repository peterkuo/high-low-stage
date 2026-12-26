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
- 版號：`version.js` → `v002`（畫面標示 `v002 · Beta by TaiOne`）。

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
- **v002 修繕摘要（依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug）**：
  1. 修正 `app.js` `pickOpeningCard()` 抽牌方向 Bug：改以牌堆頂端 `deck[deck.length - 1]` 檢查 `A`/`K` 再替換安全牌並累計 `guardSaves`，徹底解決開局漏網極端牌與計數虛增問題。
  2. 拯救決賽爆牌與通關視覺高潮：`performFlip()` 於 `bust` / `grand` 時延後 `820ms` 才顯示 `#stageOverlay` 並播結果音效，讓全場先看清翻正牌面；將 `#stageOverlay` 改為卡片下緣半透明浮印膠章，保留左上角點數花色與中央大點數可見。
  3. 補齊簡報筆與鍵盤控場鏈：於 `finalPhase === 'judge'` 補上 `ArrowRight`/`1`/`Y`（答對）與 `ArrowLeft`/`2`/`N`（答錯）快捷鍵；於 `finalPhase === 'win'` 允許直接點擊左右翼或按 `←`/`→`（`L`/`H`）無縫續拚猜大小。
  4. 防誤觸與 1 步 Undo（R098/R099）：有進度時 `B` 鍵與復活鈕改為 2.5 秒內雙擊確認（決賽結束點復活自動切回 `Crowd` 模式）；新增 `Z` / `Backspace` 快捷鍵與 Top Layer `popover="manual"` Toast 內建 Undo 按鈕可一鍵復原翻牌、復活或重洗。
  5. 精簡頂欄與設定（R053/R100）：頂欄移除 `#shareBtn` 收進 `#helpDialog`（頂欄僅留靜音、全螢幕、`?`），移除 `?` 內重複的 `#prefSound` 下拉選單，清理 `style.css` 孤兒 `.mini-card.is-guard-skip`，將 `.mode-btn` 與 `.guard-chip` 補足 `44px` 觸控熱區，並於決賽勝利（`cashed` / `grand`）新增 `#copyResultBtn` 複製得獎戰報文案（同步補齊 18 語系 `locales.js`）。
- `node tools/prepare-preview.mjs`：`Preview v002`（已產製最新版 `offline.html`）。
- `node --test tools/verify.mjs`：**19/19 通過**（18 語系完整鍵值、單檔離線與授權、SW 快取隔離、GoatCounter 範圍、目錄 18 語系名稱、歷史封存隔離、所有互動控件已接線）。
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs high-low-stage`：**0 error / 0 warn**。
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs high-low-stage`：**5/5 gates 通過**。
- `pickOpeningCard` 單元邊界驗證：**3/3 通過**（牌頂 A/K 正確替換並計數、牌頂安全牌且牌底為 A/K 時不誤觸替換、`avoidExtreme=false` 直接出牌）。
- 待實機測試項目：iPhone / iPad Safari 與 Android Chrome 加入主畫面預填名稱、全螢幕投影表現與實體簡報筆按鍵對應。

## 已知限制與下一步
- 本機 OAuth token 僅具 `gist, read:org, repo` 權限、缺少 `workflow` scope，故首版提交移除 `.github/workflows/verify.yml` 以完成推送；未來若授權 `workflow` scope 可補回 CI workflow。
- 未來轉正（移除 `Beta`）時可依現場實戰回饋微調音效比例與多語系潤飾。
- 建議同步提報共通規範：`webapp-kit/template/tools/history.mjs` 的 `fixedHTML()` 尚未將 `#feedback` 白名單連結納入排除（目前本專案已於 `tools/history.mjs` 局部對齊 `verify.mjs` 邏輯）。
