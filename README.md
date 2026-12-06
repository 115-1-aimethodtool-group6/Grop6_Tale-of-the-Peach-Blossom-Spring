# 桃花源記・互動文字冒險

純靜態 HTML/CSS/JS（ES modules），無建置步驟、無外部相依，可直接部署到 GitHub Pages。

## 本機執行
ES modules 不能用 `file://` 開啟，請起一個本機伺服器：

    cd peach-game
    python3 -m http.server 8000
    # 瀏覽器開 http://localhost:8000/

## 部署到 GitHub Pages
1. 建立 repo，將本資料夾**內容**（index.html、css/、js/、assets/、docs/ …）推到 `main` 分支根目錄。
2. Settings → Pages → Source 選 `Deploy from a branch`，Branch 選 `main` / `(root)`。
3. 等約 1 分鐘，網址為 `https://<帳號>.github.io/<repo>/`。
- 所有路徑皆為相對路徑，子路徑部署可用。
- GitHub Pages 區分大小寫，請勿改動 assets 檔名大小寫。
- 體積約 125 MB（含原始 PNG 與 WebP 衍生圖），遠低於 1 GB 上限；如需瘦身可刪除 `assets/reference/`（僅參考用）。
- 存檔使用 localStorage（`peach_progress_v1`、`peach_collection_v1`、`peach_settings_v1`），不同網域各自獨立。

## 操作
鍵盤：Space/Enter 推進對話、←/→ 划舟與移動、1/2/3 選項；觸控：點擊對話與按鈕。支援直式與橫式手機。

## 目錄
- `js/data.js` 劇情節點與選項、`js/text.js` 原文／註解、`js/config.js` 可調參數
- `js/games/` 六個小遊戲（划舟、花瓣、洞穴像素、尋寶、朝代排序、測驗）
- `tools/make_webp.py` 產生 WebP 衍生圖與 `js/webp-list.js`

另見 `ASSETS_LICENSE.md`、`TEST_REPORT.md`。
