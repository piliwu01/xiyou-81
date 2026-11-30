# 取經八十一難

《西遊記》八十一難改編的**答題收妖 RPG**：答對老師題庫的題目來出招，打倒或收服八十一難的妖怪，帶收服的妖怪當隊友，請神佛加持，一卷一卷走完取經路。

- 線上遊玩：https://xiyou-81.piliwu.workers.dev
- 8 卷、32 關＋8 場卷末試煉、32 隻魔王、20 位神佛、13 首配樂
- 題庫：老師在遊戲內「題庫（老師）」下載 Excel 範本、填好後匯入（存在這台電腦的瀏覽器）
- 遊戲紀錄存在玩家自己的瀏覽器（localStorage），不需要帳號與資料庫

## 資料夾
| 路徑 | 內容 |
|---|---|
| `public/` | 網站本體（index.html、art 圖片、music 配樂） |
| `src/` | 原始碼：game.js（邏輯與資料）、body.html、CSS、base-battle.html（戰鬥基礎樣式） |
| `build.py` | 把 `src/` 組成 `public/index.html`（會先用 make_xlsx.py 產生題庫範本並嵌入） |
| `tools/` | 自動對戰測試頁產生器、配樂處理腳本、程式合成配樂（備用） |

## 修改與部署
1. 改 `src/` 裡的檔案
2. 執行 `python build.py`（需要 Python 與 openpyxl）
3. 雙擊 `deploy.bat`（需要 Node.js；第一次會跳出 Cloudflare 登入）

## 素材
- 角色、背景、介面圖：以 Codex 圖像生成工具繪製的原創造型
- 配樂：以 Suno 生成
