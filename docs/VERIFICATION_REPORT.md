# ✅ v2.9.0 自動化驗證報告與實機畫面紀錄 (Verification Report)

- **驗證日期**：`2026-12-02`
- **驗證版本**：`v2.9.0 MLB Rivals 操控重設計＆3D人物精細進化版`（基於 `4abe9da` + 投球物理校準）
- **目標儲存庫**：`zhijaysun0915/baseball-kids-academy`（`main` 分支）
- **線上部署網址**：[https://zhijaysun0915.github.io/baseball-kids-academy/](https://zhijaysun0915.github.io/baseball-kids-academy/)
- **驗證執行環境**：Windows + Node.js `v24.19.0` + Chrome Headless (`chrome.exe` via Chrome DevTools Protocol, `1440×980`)

---

## 🔁 重現驗證方式

本專案提供零外部套件相依的自動化 E2E 與物理驗證腳本 [`scripts/verify_app.mjs`](../scripts/verify_app.mjs)，在專案根目錄執行以下指令即可重現完整靜態語法檢查、物理數值測試、5 大賽制驗證與 9 張實機瀏覽器截圖：

```bash
node scripts/verify_app.mjs
```

---

## 🧪 實測檢查結果彙總（2026-12-02 實跑結果）

| 檢查類別 | 檢查項目與驗證條件 | 實測數據／結果 | 狀態 |
| :--- | :--- | :--- | :---: |
| **靜態語法檢查** | `index.html` 內嵌 `<script>`、`rivals-game.js`、`academy-broadcast.js` | 內嵌腳本 `1` 塊、`rivals-game.js` 與 `academy-broadcast.js` 語法全數通過 | ✅ PASS |
| **DOM ID 完整性** | 全站 `getElementById` 參照對比 `index.html` 實際元素 | 總計 `162` 個 DOM ID、遺失參照 `0` 個 | ✅ PASS |
| **投球物理：四縫線馬格努斯效應** | `computePitchTrajectory('4seam', 92, 2000, 1, 1)` 與純重力基準線對比 | 進壘點比純重力拋物線上浮 **`+42 cm`** | ✅ PASS |
| **投球物理：曲球前旋下墜效應** | `computePitchTrajectory('curve', 68, 2200, 1, 1)` 與純重力基準線對比 | 進壘點比純重力拋物線下墜 **`-61 cm`**（`curveBounced: false`，無誤觸地面） | ✅ PASS |
| **投球物理：挖地瓜落地彈跳** | `computePitchTrajectory('4seam', 85, 1800, 1, 3)` 觸地反彈偵測 | `dirtBounced: true`（紅土恢復係數 `e=0.46`） | ✅ PASS |
| **擊球物理：3D 彈跳與草地滾動** | `simulateBattedBallPhysics(18, 105, 0.85, 0)` | 空中落點 **`50 m`**、總距離 **`74 m`**、彈跳 **`3` 次**；涵蓋 `air` / `bouncing` / `rolling` 三階段 | ✅ PASS |
| **v2.9.0 五大賽制與雙鏡頭** | 切換 `clutch`、`3inn`、`9inn`、`derby`、`ace`、投手縮圈 `pinpoint_ring`、3D 追球 `field` 與 Statcast HUD | 5 種賽制全數正常切換；`enteredPinpoint: true`、`fieldModeActive: true`、`canvasNonEmpty: true` | ✅ PASS |
| **隨堂挑戰賽 E2E** | 切換至測驗分頁並點擊 5 題正確選項按鈕 | `#quiz-score-badge` 顯示 **`得分：5 / 5`**，顯示「五星全能棒球小國手」認證 | ✅ PASS |
| **瀏覽器 Runtime 健康度** | Headless Chrome 全流程執行期間 Console Error 與未捕捉例外數量 | `consoleErrors: 0`、`pageExceptions: 0` | ✅ PASS |

> [!NOTE]
> **本次驗證實際發現並修復的物理校準項目**：
> - **`computePitchTrajectory` 重力補償與轉速係數校準（`index.html`）**：原設定僅補償 `55%` 重力（`* 0.55`），導致 `68 km/h` 曲球與純重力基準線在到達本壘板前提前砸地反彈。已校準重力補償為 `1.03`、平衡 `spinFactor`（`0.095`）並修正基準線阻力計算，使四縫線上浮 (`+42 cm`)、曲球前旋下墜 (`-61 cm`) 與挖地瓜球反彈皆符合真實物理與教學展示需求。

---

## 📸 v2.9.0 實機瀏覽器驗證畫面（Headless Chrome `1440×980` 實拍）

### 1. 《MLB 勁旅對決 3D》道奇球場白天轉播打擊視角（6局逆轉賽制）
![v2.9.0 本壘打擊對決視角](./screenshots/01_rivals_v290_duel_batter.png)
*驗證：道奇體育場白天轉播場景、Cel-Shaded 3D 投打捕手、大谷翔平 OVR 128 球員卡、Scorebug (`SD 3 - 1 LAD ▼6`)、紅寶石好球帶與綠圈同步揮棒判定。*

### 2. 《MLB 勁旅對決 3D》精準投球挑戰（Ace Challenge ＆ 動態縮圈放球）
![v2.9.0 精準投球挑戰](./screenshots/02_rivals_v290_pitcher_ace.png)
*驗證：Ace Challenge (`剩10球 / 目標11`)、5 張球種卡切換（橫掃滑球 Sweeper）、變化弧線預覽箭頭與動態縮圈精準放球計量環。*

### 3. 《MLB 勁旅對決 3D》全壘打大賽（Home Run Derby）
![v2.9.0 全壘打大賽](./screenshots/03_rivals_v290_hr_derby.png)
*驗證：Home Run Derby (`剩10球 / 目標6`) 專屬計分板與擊球對決流程。*

### 4. 《MLB 勁旅對決 3D》全景球場動態追球 ＆ Statcast 物理追蹤
![v2.9.0 全景球場與 Statcast 追蹤](./screenshots/04_rivals_v290_stadium_physics.png)
*驗證：頂部 `STATCAST™ 實戰物理即時追蹤` (`101 MPH / 18° / 393 FT`)、道奇外野亭席與牆距標示 (`330 / 385 / 395`)、3D 飛行光帶、彈跳滾動軌跡與跑者／守備員即時移動。*

### 5. TV 轉播級 3D 教學：單元 1 投球物理與握法實驗室
![單元 1 投球物理實驗室](./screenshots/05_academy_pitching_3d.png)
*驗證：`academy-broadcast.js` 雙鏡頭 Statcast Pitch Lab，呈現校準後四縫線馬格努斯上浮 `+43 cm` 紅實線 vs 純重力虛線與 3D 捕手視角。*

### 6. TV 轉播級 3D 教學：單元 2 守備黃金基本功與守壘包
![單元 2 守備與守壘包](./screenshots/06_academy_fielding_3d.png)
*驗證：Gold Glove 3D 立體球員示範正三角形低重心站姿與雙手「鱷魚嘴巴」立體剖析圖。*

### 7. TV 轉播級 3D 教學：單元 3 打擊握棒與 75m 滾動物理模擬器
![單元 3 打擊與滾動物理](./screenshots/07_academy_batting_3d.png)
*驗證：平飛安打 (`14° / 108 km/h`) 空中飛行 `44 m` ＋ 落地彈跳 `3 次` 草皮滾動 `+26 m`（總推進 `70 m`）與敲門關節對齊握棒教學。*

### 8. TV 轉播級 3D 教學：單元 4 壘上跑壘情境戰術模擬（Tag Up）
![單元 4 壘上跑壘戰術](./screenshots/08_academy_baserunning_3d.png)
*驗證：3D 全景內外野跑壘戰術模擬，三壘跑者於外野高飛球接球瞬間全力衝回本壘得分。*

### 9. 單元 5：四年級小國手隨堂挑戰賽（E2E 滿分驗證）
![單元 5 隨堂挑戰賽](./screenshots/09_quiz_challenge.png)
*驗證：點擊 5 題正確選項後即時顯示解說回饋、特訓進度星星 `(6/6)` 與 `得分：5 / 5`。*
