# 標題列與手部透明度交付報告

2026-12-04｜`task/ui-stage-controls`

## 變更摘要

- 產品負責人於 2026-12-02 指示將調整、日夜和聲音移到標題列，並設定手部預設半透明。
- `web/src2/template.html` 將控制列與展開的調整面板移到舞台上方，新增手的透明度滑桿。範圍 0–100%，每次調整 5%，預設 50%。`pet-hand-opacity` 保存跨動物和重新整理的設定。
- `tests/test_settings.py` 驗證桌面與手機版位、聲音按鈕、手實際繪製的透明度及儲存行為。

## 測試結果

Windows Chrome 的 `python -m pytest tests/ -q` 為 **31 項通過**，主控台與頁面錯誤各 0 筆。另以 320px 手機尺寸、夜間模式和觸控模擬確認，0% 隱藏手部時仍可拖曳撫摸。

## 證據

- [桌面標題列](ui-stage-controls/desktop-header.jpg)
- [390px 手機標題列](ui-stage-controls/mobile-header.jpg)
- [手部 0%](ui-stage-controls/opacity-0.jpg) · [手部 50%](ui-stage-controls/opacity-50.jpg) · [手部 100%](ui-stage-controls/opacity-100.jpg)

## 已知限制

手機版位以 Chrome 模擬驗證，尚待手機實機試玩。原 v2.0 的提示泡泡遮擋已由移動控制列解決。

## 分支

`task/ui-stage-controls` 在 2026-12-02 建立，本輪補齊報告與截圖。
