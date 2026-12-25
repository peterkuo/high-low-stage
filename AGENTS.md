# high-low-stage 專案規範

本專案遵循同層 `../webapp-kit/AGENTS.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 與 `docs/LOCKING.md`。

## 專案定位與專屬規則

- **名稱**：`high-low-stage`（繁中：高低翻倍局｜英文：High-Low Stage）— A 級尾牙春酒 300 人零手機舉手淘汰＋獎金翻倍決賽舞台工具。
- **版號**：首版為 `v001 · Beta`（沿用三位數版號，畫面旁標示低調 `· Beta`）。
- **獨立儲存庫**：本資料夾為獨立 Git repo（`main` 分支），遠端預計為 `https://github.com/peterkuo/high-low-stage` 與 GitHub Pages `https://peterkuo.github.io/high-low-stage/`。
- **核心設計約束**：
  - 全程 100% 純靜態零外部 CDN，純 SVG 撲克牌、純 WebAudio 合成音效、系統字型，離線單檔 `offline.html` 完整可用。
  - **禁止** 在程式碼中呼叫 `localStorage.clear()` 或非 `localStorage.getItem/setItem/removeItem` 之用法，確保 `tools/history.mjs` 歷史封存隔離正則可通過。
  - **禁止** 使用無聲音訊防休眠（遵守 `design.md` R020）。
  - 鍵盤快捷鍵須相容簡報筆（`Space` / `ArrowRight` / `PageDown` 翻牌、`B` 敗部復活、`F` 全螢幕、`M` 靜音、`C` 見好就收、`Ctrl+S`/`⌘S` 下載離線檔）。
  - 防團滅保底（預設開）：避免平手點數與開局前兩張落在極端值 `A` / `K`。
- **常用指令**：
  - `node tools/icons.mjs` — 重建 PNG 圖示
  - `node tools/prepare-preview.mjs` — 準備預覽版號並重建 `offline.html`
  - `node --test tools/verify.mjs` — 執行靜態／語系／離線／SW／封存／目錄名稱驗證
  - `node tools/preview.mjs 4173` — 啟動本機預覽
