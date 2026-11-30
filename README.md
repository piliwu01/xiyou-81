# 取經八十一難

《西遊記》八十一難改編的**答題收妖 RPG**：答對老師題庫的題目來出招，打倒或收服八十一難的妖怪，帶收服的妖怪當隊友，請神佛加持，一卷一卷走完取經路。

- 線上遊玩：https://xiyou-81.piliwu.workers.dev
- 8 卷、32 關＋8 場卷末試煉、32 隻魔王、20 位神佛、13 首配樂
- **帳號共用「題靈冒險」**：學生用題靈的帳號密碼登入；第一次登入要改密碼；進度存在雲端，換電腦也接得上
- **老師專區**（老師帳號登入後在大廳左側）：全班進度、答題統計（答對率、最常答錯的題目）、上傳班級題庫、重設學生密碼
- 題庫：老師在「老師專區 → 班級題庫」上傳 Excel（可給單一班級或全部班級），學生登入自動下載

## 資料夾
| 路徑 | 內容 |
|---|---|
| `public/` | 網站本體（index.html、art 圖片、music 配樂） |
| `src/` | 原始碼：game.js（邏輯與資料）、body.html、CSS、base-battle.html（戰鬥基礎樣式） |
| `build.py` | 把 `src/` 組成 `public/index.html`（會先用 make_xlsx.py 產生題庫範本並嵌入） |
| `server/` | 後端（Cloudflare Worker）：登入、雲端存檔、班級題庫、老師專區 API；`auth.js` 與題靈相同的密碼驗證 |
| `migrations/` | 取經專用資料表（xiyou_progress、xiyou_banks），放在題靈的 D1「chinese-raid-db」 |
| `tools/` | 自動對戰測試頁產生器、配樂處理腳本、程式合成配樂（備用）、本機測試用帳號表 |

## 修改與部署
1. 改 `src/` 裡的檔案
2. 執行 `python build.py`（需要 Python 與 openpyxl）
3. 雙擊 `deploy.bat`（需要 Node.js；第一次會跳出 Cloudflare 登入）

## 資料庫注意事項
- 和題靈共用 D1「chinese-raid-db」的 users／sessions／login_limits；取經只新增 `xiyou_progress`、`xiyou_banks` 兩張表。
- 新增資料表要另外對正式資料庫執行 `npx wrangler d1 execute chinese-raid-db --remote --file migrations/<檔名>.sql`（deploy.bat 不會自動執行）。
- 兩張表刻意不加 REFERENCES users，題靈刪除學生時不會被擋。
- 進度每 20 秒最多存一次、打完一場與關閉頁面時立刻存，節省免費方案每天的寫入額度。

## 素材
- 角色、背景、介面圖：以 Codex 圖像生成工具繪製的原創造型
- 配樂：以 Suno 生成
