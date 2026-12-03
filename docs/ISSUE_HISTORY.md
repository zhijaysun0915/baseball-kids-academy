# 📋 Issue 歷史與版本演進紀錄 (Issue History & Changelog)

本文件彙整 `zhijaysun0915/baseball-kids-academy` 從 `v1.0` 初版教學網頁、物理引擎升級、`v2.5.0`–`v2.9.0`《MLB 勁旅對決 3D》與 TV 轉播級 3D 教學進化，到 `2026-12-02` 自動化驗證與實機截圖補齊之完整 GitHub Issues 與 Commit 演進歷史。

---

## 📊 GitHub Issues 總覽表

| Issue | 標題 | 類型 | 狀態 | 關聯 Commit |
| :---: | :--- | :--- | :---: | :--- |
| [#1](https://github.com/zhijaysun0915/baseball-kids-academy/issues/1) | 建立國小四年級棒球互動教學網頁（握法、投球動作、守備、打擊、跑壘與測驗） | Feature | ✅ Closed | `7df2c93`, `2447744` |
| [#2](https://github.com/zhijaysun0915/baseball-kids-academy/issues/2) | GitHub Pages 部署因 OAuth Token 缺少 `workflow` 權限遭拒，改用 Legacy Branch 部署 | Infra / Bug | ✅ Closed | `2447744` |
| [#3](https://github.com/zhijaysun0915/baseball-kids-academy/issues/3) | 投球與擊球缺乏真實物理，新增 3D 馬格努斯效應、紅土/草地彈跳滾動與軌跡線 | Physics | ✅ Closed | `29cbaed` + 本次 `v2.9.0` 校準 |
| [#4](https://github.com/zhijaysun0915/baseball-kids-academy/issues/4) | 清除 Git Commit 作者本名並改用 GitHub noreply 帳號、先行設為私人庫保護隱私 | Security / Privacy | ✅ Closed | 全歷史改寫 |
| [#5](https://github.com/zhijaysun0915/baseball-kids-academy/issues/5) | 遊戲設計過於簡單，新增參考《勁旅對決 (MLB Rivals)》高互動比賽模式 | Feature | ✅ Closed | `f65893e` ~ `16beb38` |
| [#6](https://github.com/zhijaysun0915/baseball-kids-academy/issues/6) | 補齊 `v2.9.0` 自動化驗證腳本、9 張實機畫面截圖、投球物理校準與完整文件 | QA / Docs | 🔄 本次提交自動結案 (`Closes #6`) | `main` 最新提交 |

---

## 📜 完整版本 Commit 演進時間軸 (`v1.0` ➔ `v2.9.0+`)

| 日期 | Commit | 版本 / 里程碑 | 核心開發與問題解決內容 |
| :--- | :--- | :--- | :--- |
| 2026-12-02 | *(本次提交)* | **v2.9.0 QA 驗證與物理校準** | 校準 `computePitchTrajectory` 重力補償與馬格努斯係數、新增 `scripts/verify_app.mjs` 自動化驗證與 9 張 Chrome CDP 實機截圖、建立 `docs/VERIFICATION_REPORT.md` 與 `docs/ISSUE_HISTORY.md`、修復 `README.md` 連結 |
| 2026-12-02 | `4abe9da` | **v2.9.0 文件同步** | 更新 `README.md` 記錄 `v2.9.0` 功能現況、Commit 演進表與初步語法／線上頁面檢查 |
| 2026-11-19 | `16beb38` | **v2.9.0 賽制擴充** | 新增 `💥 全壘打大賽 (Home Run Derby)` 與 `🎯 精準投球挑戰 (Ace Challenge)` 兩大新模式 |
| 2026-11-13 | `11ef7c4` | **v2.9.0 操控與 3D 人物進化** | 重設計 Rivals 3D 投打分離操控、綠圈同步揮棒判定、Cel-Shaded 3D 立體球員與蹲捕捕手 |
| 2026-11-13 | `3f92980` | **道奇白天轉播視覺對齊** | 對標《MLB 勁旅對決 3D》道奇球場白天轉播視覺與 `960×540` 電視介面引擎 |
| 2026-11-13 | `a877cb1` | **教學單元 3D 轉播化 (`v2.8.0`)** | 新增 `academy-broadcast.js` (2,233 行)，將四大棒球教學單元升級為 TV 轉播級 3D 立體圖解 |
| 2026-11-10 | `ca4a207` | **防快取修復與導覽強化** | 加入防快取 meta 標籤與資源版本號，頂端新增直接切換至 3D 棒球教學按鈕 |
| 2026-11-10 | `3d61998` | **教學圖解視覺升級** | 升級後續棒球教學圖解視覺至 MLB 轉播 3D 風格 |
| 2026-11-09 | `0aa7ed8` / `cdb7b8b` | **v2.7.0 實戰深度＆再見逆轉** | 新增三大賽制、突破僵局制、再見慶祝與 Box Score、確信步 HR 鏡頭、Statcast 追蹤 HUD、9 支 MLB 球隊 |
| 2026-11-07 | `ebe24bd` / `64c535e` | **v2.6.0 一鍵慢速暢玩** | 修復投打節奏過快問題：加入投手抬腿蓄力預告 (`Windup`)、三段節奏切換、一鍵縮圈打擊與防誤觸偏移 |
| 2026-11-07 | `900dc27` | **v2.5.0 旗艦版視覺對齊** | 1:1 還原道奇球場白天場景、官方 Scorebug、Signature 球員卡與大谷二刀流切換 |
| 2026-11-06 | `f65893e` | **v2.0《勁旅對決》上線 (Issue #5)** | 模組化 `rivals-game.js`，新增 MLB Rivals 風格實戰對決（縮圈投球、QTE 飛撲守備與滑壘） |
| 2026-11-06 | `29cbaed` | **v1.5 真實物理引擎 (Issue #3)** | 加入 3D 馬格努斯效應投球、紅土/草地恢復係數彈跳、草皮摩擦滾動與軌跡對比線 |
| 2026-11-06 | `7df2c93` / `2447744` | **v1.0 初版上線 (Issue #1, #2, #4)** | 建立四年級棒球互動教學網頁、排除 OAuth `workflow` 權限改採 Legacy Pages 部署、清洗 Commit 作者隱私 |

---

## 🔍 關鍵技術議題排解備忘

1. **GitHub Pages OAuth Scope 限制（Issue #2）**：推送 `.github/workflows` 遭拒後改用 `main` 分支根目錄 Legacy Pages 部署，維持免 CI 設定檔即可自動發布。
2. **Git 身份隱私保護（Issue #4）**：專案本地 Git identity 固定使用 `zhijaysun0915 <259994302+zhijaysun0915@users.noreply.github.com>`。
3. **跨環境瀏覽器自動化截圖排解（Issue #6）**：在先前 macOS 環境因 `DevToolsActivePort` 權限受限 (`EPERM`) 未能產出截圖；本次改以獨立 Headless Chrome 臨時設定檔 (`--user-data-dir` + CDP WebSocket) 撰寫 [`scripts/verify_app.mjs`](../scripts/verify_app.mjs)，無須修改系統 Chrome 設定即可穩定重現全功能測試與 9 張實機畫面截圖。
4. **投球物理基準線校準（Issue #3 / #6）**：修正 `computePitchTrajectory` 重力補償 (`0.55 -> 1.03`) 與轉速係數 (`0.16 -> 0.095`)，避免低速曲球與無旋轉基準線在抵達本壘板前提前砸地，確保四縫線上浮 (`+42 cm`) 與曲球前旋下墜 (`-61 cm`) 均準確通過好球帶。
