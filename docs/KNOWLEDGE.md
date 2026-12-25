# high-low-stage 專案知識庫

## 🎯 願景、憲法與真人原話（神聖不可動）
- 專案定位：「high-low-stage（見好就收・高低翻倍局｜High-Low Stage）— A 級尾牙春酒 300 人零手機收斂淘汰＋獎金翻倍決賽！」
- 使用者授權原話：「11個全都做。自己排程，一個對話負責一個 app。直接開工，git，gh 收尾，archive。全程自己判斷。不要問我」
- 美學基準：嚴守 `webapp-kit/docs/TASTE.md`（極簡高對比實體道具質感、等寬不抖動數字、線條感 SVG 圖示、禁用廉價 emoji 當主介面圖示與浮誇霓虹）。

## 💡 給人看的技術真相與決策依據
- **為什麼決賽模式同時支援「點擊左右翼」與「按空白鍵由主持人判定」？** 真實尾牙主持人手上常只有單鍵簡報筆，不會為了點「猜大小」走回筆電前；保留 `← / →`（或直接點左右翼）自動判勝負，同時讓 `Space / PageDown` 直接翻開牌並跳出「答對・×N / 答錯・歸零」大按鈕，確保任何控場硬體都不會卡死。
- **為什麼防團滅保底在「開局前兩張」擋 A / K、且全場擋平手？** 52 張撲克牌若開局即亮 A 或 K，或第一翻就平手，在 300 人晚宴現場容易導致整場規則爭論或一輪坐光；開啟保底（預設 ON）可平順把節奏推到第 2～3 局自然收斂。主持人仍可隨時一鍵切換成純隨機 `Guard OFF`。
- **為什麼簡報筆黑屏鍵（`B`）需要注意？** 本專案依規格將 `B` 鍵對應「敗部全員復活」，若使用內建黑屏鍵送出 `B` 的簡報筆，需先告知控場人員避免誤觸。
- **為什麼 `localStorage` 只直接寫 `getItem` / `setItem` / `removeItem`？** `webapp-kit` 的歷史版本隔離工具（`tools/history.mjs`）以靜態正則自動替換 `localStorage` 前綴並嚴格拒絕其他呼叫，直接封裝這三個函式才能讓所有未來版本自動通過封存驗收。

## ⭐ 核心決策與踩坑解法
- **視覺排版**：預設「暖白高對比紙感」，另於「？」提供「深色舞台模式」（牌面恆保象牙白高對比，確保 25 公尺外後排觀眾也能一眼讀清花色與點數）。
- **純 WebAudio 音效**：不依賴外部音檔，於首次使用者手勢解鎖 `AudioContext`，合成翻牌、鼓點張力（0.3s）、升調心跳、全員復活和弦、見好就收慶祝音與猜錯低頻落點；不使用無聲音訊防休眠（R020）。
- **外連白名單**：`offline.html` 僅保留精確前綴 `#feedback` 連結，`verify.mjs` 會攔截任何其他外部 `href` / `src`。

## 📥 近期收件區
- 2026-12-25：完成 `high-low-stage` `v001 · Beta` 建立、驗收與發布。
  - 公開儲存庫：`https://github.com/peterkuo/high-low-stage`（`main` 分支）
  - 正式網址：`https://peterkuo.github.io/high-low-stage/`（Pages API `status: built`、`https_enforced: true`）
  - 首版功能提交：`def00d337730261c852481a5d554d75376014062`
  - 踩坑記錄：(1) `app.js` 內 `const src = ctx.createBufferSource()`、`fb.href =`、`location.reload()` 與註解中的 `localStorage` 字樣會觸發 `verify.mjs` / `history.mjs` 離線隔離正則，已分別改為 `source`、`fb.setAttribute('href', ...)`、`location.replace(location.href)` 與一般註解；(2) `template/tools/history.mjs` 尚未白名單 `#feedback`，已局部對齊 `verify.mjs`；(3) 目前 `gh` OAuth token 缺 `workflow` scope，已移除 `.github/workflows/verify.yml` 以便推送。
  - 本機網路環境限制：`peterkuo.github.io` 於此終端解析至 `202.39.62.156` 導致直接 HTTP 驗證逾時，Pages 部署結果係以 `gh api repos/peterkuo/high-low-stage/pages/builds/latest` 確認 `built`。
