# 摸摸看：貓與大貓

這個儲存庫以 2026-12-02 的 v2.0 九隻寫實版為基準，包含遊戲原始碼、建置工具及離線版所需的 WebP。PNG 原圖保存在專案的雲端硬碟。

## 遊戲模式

- **故事模式**：10 個關卡，劇情、目標與存檔說明見 [docs/STORY.md](docs/STORY.md)。
- **自由撫摸**：原本的玩法，九隻動物任選。十關全部過關後解鎖。

故事模式開啟時先顯示封面，接著是關卡大地圖（`web/app/worldmap.js`）。過關後回地圖的移動轉場也在 `worldmap.js`，圓形轉場是獨立模組 `web/app/transition.js`，時間參數在 `tuning.js` 的 `mapTravel`。背景音樂在 `web/app/music.js`。`build/audio/` 裡的 `title`、`town`、`reserve`、`night`、`ending`（mp3）與 `loops.json` 會內嵌，沒有的曲子改用程式合成。換新曲子時，把原始檔放在 `assets/music_source/`（不進 Git），執行 `python tools/prep_music.py assets/music_source`：它會找循環點、交叉淡化接縫、統一響度並壓縮到 `build/audio/`。也可用環境變數 `PET_AUDIO_DIR` 指向其他資料夾。

最後一關後的片尾動畫在 `web/app/ending.js`，歌詞秒數在檔案開頭的 `LYRICS`。換了結局主題曲時，用 `python tools/lyric_times.py build/audio/ending.mp3 --model <人聲分離模型>` 找出每句的秒數（說明見 `docs/STORY.md`）。

每隻動物有自己的場景，程式在 `web/app/scenes.js`。

手機（觸控、短邊 500px 以下）一律用橫向的全螢幕版面，直拿時把整個畫面轉 90 度，觸控座標在 `input.js` 換算；程式在 `web/app/layout.js`。玩家可在「調整」改回直向。手機版面的測試在 `tests/test_layout.py`，既有的手機測試固定用直向版面。

## 分支

- `main` 保存負責人已驗收的版本。
- 每張任務卡使用 `task/T編號` 分支，例如 `task/T0.2`。相依的未驗收任務接在前一張任務卡分支上，待負責人依序驗收再合併。
- 發布由負責人處理。

## 建置

先安裝 Python 3.10 以上及 Node.js 20 以上（含 npm），再於專案根目錄執行。

```powershell
python -m pip install -r requirements.txt
npm ci
python tools/build.py
```

`npm ci` 依 `package-lock.json` 安裝 esbuild。更新套件時使用 `npm install`。建置完成後，用瀏覽器開啟 `web/index.html` 即可離線遊玩。這個指令使用已提交的 WebP 和 `cfg.json`。驗收預覽可另存一份。

```powershell
python tools/build.py --output build/preview/index.html
```

## 重新處理圖片與量測

在 PowerShell 設定 `PET_ASSETS_DIR` 指向含各動物子目錄的原圖資料夾。macOS 和 Linux 可用 `export PET_ASSETS_DIR=/path/to/assets`。

```powershell
$env:PET_ASSETS_DIR = 'H:\我的雲端硬碟\自製遊戲\摸摸大貓\assets'
python tools/build.py --prep --animals orange --output build/preview/index.html
python tools/build.py --measure --prep --animals tiger,leopard --output build/preview/index.html
```

`--prep` 會更新 `build/webp/` 的處理後素材。`--measure` 會先備份 `web/data/cfg.json`，再更新所選動物的參數，手動微調的量測欄位可能被覆寫。若要讓新切點套用到 WebP，請同時使用 `--prep`。橘貓原圖是頭部量測校正基準。預覽圖位於 `build/review/`。

單獨校準翻肚部位時，在設定 `PET_ASSETS_DIR` 後執行 `python tools/measure_belly.py`。它只更新 `cfg.json` 的 `belly` 設定，原圖的輪廓估計與人工修正可在 `build/review/belly/` 檢查。

## 測試

安裝依賴後，執行 Playwright 回歸測試。

```powershell
python -m playwright install chromium
python -m pytest tests/ -q
```

測試會在暫存目錄建置離線版，可使用 Playwright 的 Chromium，也可使用本機 Chrome 或 Edge。截圖總覽位於 `tests/report/index.html`，測試結果與量測明細位於 `tests/report/summary.json`。

`tests/test_story.py` 會讓自動玩家打完十關；單獨執行約 3 分鐘：`python -m pytest tests/test_story.py -q`。

`tests/report/` 是本機測試產物，由 Git 忽略。`tests/baseline/v2.1.0/` 保存已納入 Git 的參考截圖，供程式重構時逐像素比對。基準用 Windows Chrome、1280 × 800、縮放倍率 1 和停用外部字型請求的環境擷取。
