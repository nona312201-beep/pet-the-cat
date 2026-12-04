# 摸摸看發布流程

## 版本號

| 變更 | 版本號 | 例子 |
|---|---|---|
| 存檔格式不相容或架構大幅改動 | 主版加一，次版與修訂歸零 | `v2.1.1` → `v3.0.0` |
| 新功能、玩法或畫面改動 | 次版加一，修訂歸零 | 標題列與手部透明度 → `v2.1.0` |
| 修錯、工具或行為相同的重構 | 修訂加一 | T0.4 通過後 → `v2.1.1` |

主線只收已驗收的變更。每次合併 `main` 更新 [CHANGELOG.md](../CHANGELOG.md)，附版本、日期與玩家或維護者可辨識的變更。

## 從任務到公開

1. **開任務分支。** 從已驗收的 `main` 執行 `git switch -c task/T編號 main`。產品負責人追加的需求使用 `task/req-簡短名稱`。
2. **執行者交付。** 依 README 安裝相依套件，執行 `python -m pytest tests/ -q`。在 `交付/` 留下各分支、變更摘要、測試結果、截圖、已知問題與範圍外工作。附上 `tests/report/index.html` 與測試明細。
3. **Claude 驗收，執行者合併與標記版本。** Claude 先檢查交付報告、九隻動物、瀏覽器錯誤、手機版面與既有設定，並依任務卡核對視覺證據。Claude 核准後，由執行者在本機合併並打標籤。以下以 `v2.1.1` 示範。

   ```powershell
   git switch main
   git merge --ff-only task/T0.4
   python -m pytest tests/ -q
   git tag -a v2.1.1 -m 'v2.1.1'
   ```

   只有測試通過才打標籤。若分支已分岔，由執行者先在任務分支整合並重驗。

4. **執行者從標籤建置。** 在暫存工作副本操作，避免改動手邊的離線副本。已模組化的版本先執行 `npm ci`，早期標籤依該版本的 README 安裝環境。執行者將建置成品、版本號與 SHA-256 交給 Claude。

   ```powershell
   $releaseTree = Join-Path ([IO.Path]::GetTempPath()) 'pet-release-v2.1.1'
   git worktree add --detach $releaseTree v2.1.1
   Push-Location -LiteralPath $releaseTree
   python -m pip install -r requirements.txt
   npm ci
   python tools/build.py
   Get-FileHash -LiteralPath 'web/index.html' -Algorithm SHA256
   Pop-Location
   ```

5. **Claude 更新私人預覽。** 在既有私人開發頁的編輯介面換成執行者交付的 `index.html`。核對線上使用的 HTML 版本與 SHA-256 和交付紀錄一致，再開啟預覽檢查選貓、撫摸和設定載入。
6. **產品負責人試玩確認。** 以私人預覽網址試玩並決定是否公開。同意後，由 Claude 在既有公開頁編輯介面換上同一個 HTML，核對線上版本、SHA-256 及正式網址的遊戲載入。
7. **執行者備份公開版。** Claude 確認線上版本與 SHA-256 後，將正式網址及核對結果回報。執行者在 Google 雲端硬碟 `摸摸大貓/備份/<日期>_<版本>/` 保存同一份 `index.html` 與由 `git archive` 匯出的 `source.zip`，記錄台灣日期、版本、正式網址並回報備份 HTML 的 SHA-256。

   ```powershell
   $releaseTag = 'v2.1.1'
   $releaseDate = Get-Date -Format 'yyyy-MM-dd'
   $releaseBackup = Join-Path (Get-Location) "備份/${releaseDate}_${releaseTag}"
   New-Item -ItemType Directory -Path $releaseBackup
   Copy-Item -LiteralPath "$releaseTree/web/index.html" -Destination "$releaseBackup/index.html"
   git archive --format=zip --prefix="$releaseTag/" --output="$releaseBackup/source.zip" $releaseTag
   Get-FileHash -LiteralPath "$releaseBackup/index.html" -Algorithm SHA256
   ```

## 發布權限

- **執行者**負責任務分支、測試與本機交付。驗收通過後合併、打標籤、從標籤建置，備份 `index.html` 與 `source.zip` 並回報 SHA-256。
- **Claude**負責驗收、更新私人預覽與公開頁，核對線上版本與 SHA-256。
- **產品負責人**在試玩後決定是否公開。

## 回復前一版

1. 執行者從 `備份/<日期>_<上一個穩定版本>/index.html` 取出上一版，在本機使用 `Get-FileHash -Algorithm SHA256` 核對備份紀錄，再將檔案、版本與 SHA-256 交給 Claude。
2. Claude 在私人預覽頁換上該備份，檢查九隻動物可載入與既有設定可讀。確認可用後，在公開頁的既有介面換上同一份 HTML，再從公開網址核對版本、SHA-256 與載入結果。
3. 記錄回復日期、原因、前後版本及確認結果。修正另開任務分支，驗收後以新版本重新發布，保留歷史標籤與備份。
