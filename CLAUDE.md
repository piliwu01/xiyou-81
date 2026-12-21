# 取經八十一難（xiyou-81）

《西遊記》八十一難改編的答題收妖 RPG。正式網址：https://xiyou-81.piliwu.workers.dev　GitHub（公開）：piliwu01/xiyou-81
姊妹專案：題靈冒險 `D:\chinese-raid-online`（共用資料庫與學生帳號）。

## Claude／Codex 共同編輯入口

- 接手先讀 [共同編輯交接](docs/共同編輯交接.md)，再讀本檔與 [README](README.md)。交接文件整理最近改動、正式部署版本、驗證結果與注意事項。
- 修改前先看 `git status`／相關檔案的 `git diff`；目前工作區含已部署但尚未提交的成果與新檔，不能當作廢棄修改清除或還原。不要覆蓋另一位協作者尚未完成的內容。
- 每次完成改動，在 README 與對應 `docs/` 補上原因、主要檔案、測試結果、限制與部署狀態，並更新交接入口的最新摘要。明確區分「本機完成」與「已部署」。
- 最新正式版本 `36479186-944a-4aaa-ab51-a0592d9a1761`（2026-12-21），[煉妖爐新手教學](docs/乾坤煉妖爐.md) 在第一卷試煉通過後首次進入顯示，支援重看。
- 前一版 `2ad938ce-ed2d-4540-aca3-4450619913f1`（2026-12-21），[融合反叛率](docs/乾坤煉妖爐.md) 逐層取原始素材即時最低星，含覺醒星。
- 2026-12-21（台北時間）[乾坤煉妖爐](docs/乾坤煉妖爐.md) **已部署**，正式版本 `a73ae63e-b265-4055-a855-3400e8600360`。[程式提交 bac39dc](https://github.com/piliwu01/xiyou-81/commit/bac39dc926bfe5a08134cc0ce354002f4cb24c7f)。
- 前一版正式部署為「今日一難出招去背修正」（2026-12-17），版本 `cb995cb8-23d7-4cc0-b3d3-1d1c24c0c48e`。[說明](docs/今日一難出招去背修正.md)
- 前次正式部署為「學生端題庫匯入封鎖」（2026-12-17），版本 `cc213243-2697-44d8-ab67-288977f9d68f`。[說明](docs/學生端題庫匯入封鎖.md)
- 再前次正式部署為「共同討伐卡頓修正」（2026-12-16），版本 `b797e44a-628e-4133-b0a5-a8439cd26896`。[說明](docs/共同討伐卡頓修正.md)
- 更早的「非全螢幕角色懸空修正」（2026-12-16），版本 `18f351cb-7f80-45d8-a57a-71598785a158`。[說明](docs/非全螢幕角色懸空修正.md)
- 更早的「今日一難」（2026-12-16），版本 `b73c2967-aede-46a6-a1a8-3be4ee492b39`。[說明](docs/今日一難.md)
- 更早的正式部署為「遊戲健檢五項修正」（2026-12-10），版本 `1364cb3a-612c-495b-a952-53cf9b044b56`。[修正與驗證](docs/遊戲健檢-2026-12-10.md#修正與複驗)
- 2026-12-09 最後一次正式部署為「異色魔王出現率 20%」（2026-12-09），版本 `9b33ca3d-8cf1-4866-a3dc-a8793006aabc`；同日稍早「戰鬥選單矮螢幕修正」版本 `a1a83496-1ada-4d95-81d2-388db6409540`；同日稍早「士氣加成顯示＋返回鈕上下都有」版本 `b3b54cdc-2871-4405-bbef-0726a905bfdf`；同日稍早「慧根提示＋規則圖說一行」版本 `20158723-e747-4a01-8cab-448da2a25910`；同日稍早「編隊天賦鈕、陣容提醒、窩裡反格子提示」版本 `89c505b2-f048-41d4-a431-2f321029d811`；同日稍早「第二次網站健檢修正」版本 `a7166c7e-3b2d-4f03-aa5f-b1c6e3128fed`；同日稍早「規則調整六項＋韋陀第二卷」版本 `864d1f1e-8a62-4bf1-9b94-06a983d89ec2`；同日稍早「中頭目豹哨長、牛頭將重畫＋靈感大王冰封通天河」版本 `2d989b0e-c8ab-4c5c-a7cb-eb4507366dd2`；同日稍早的「戰鬥動畫倍速及返回大廳」版本 `7d4b8969-54a0-47e4-aa2d-1b1ed349a289`，其餘 12-09 版本見交接文件。2026-12-08 的「文字題選項與解析代號同步重排」版本 `16606b65-5b59-409a-9d68-e0e991b880b6`。同日稍早的「防禦蓄氣」「網站查核修正」和「師徒隊友接續反應」版本分別為 `c86f0939-2e0d-4fd8-bf04-027f9a703f28`、`b4f39bef-cc31-4d5b-ba98-98325e9226f9` 和 `cf678612-b18e-4e6c-ac86-3d1ada4fea4f`。
- 前一次正式部署為「異色魔王也會換姿勢」（2026-12-07），版本 `bc8c7538-227f-4e65-939b-9616b7992376`；救命毫毛三根越救越少版本 `239520b1-23cf-456b-bcfb-32b0d939e02f`；第一次遇到異色魔王的說明框版本 `ef33be6f-c09b-4a3f-bfb2-28c0b8cc5ce5`；異色魔王（32 隻全部）版本 `422b6219-cb3b-4ee4-8c84-f05096904f4a`；學生手機正面出招版本 `f2627344-f1e8-4543-b92b-6ec97713889e`；共同討伐魔王正面出招版本 `7e199feb-fe6e-4506-8e84-954894719d3a`；手機戰鬥字級加大版本 `f311b172-2623-46e4-90d3-edbd4268ffc4`；開戰前排距離拉開版本 `f48766c9-22c8-4931-9f4c-dce06840225b`；iPad 當機再修正＋編隊天賦鈕版本 `f7282ff4-88ce-4775-bc1a-3764b58a7a35`；右下角音樂圓鈕版本 `72255904-aeca-4f12-9590-d8e93e7b5e5c`；新手教學補齊版本 `425fe5a9-a43a-487c-aefb-e4cd8c518f08`；卷末試煉雙魔王上下錯開版本 `642c6a6d-57da-4b87-8fb6-c2050e3d929d`；角色大小三項版本 `23c0fd69-c00e-4c5b-82fe-0611a7443283`；配樂改回原版版本 `649699b5-4ad0-4bbe-8090-092e86bb781d`（曾壓成 96 kbps 的版本 `78faf4f6-1f06-4a76-90cd-e74bbf994a47` 已撤回，配樂不要再壓縮）；重聽開光真身台詞與卷末師徒感想版本 `cfc2d19b-7395-4fb7-bbb5-853a67a3ec49`；大圖改用 webp 版本 `241ff8e2-8cab-4465-bffa-8ae0872b12ee`；開光真身台詞與圖鑑重看收服對話版本 `afa5fb03-e53c-47c3-85df-5def51360964`；收服覺醒小對話版本 `9eacef23-63f6-456f-b27b-9aff5cdf6576`；唐僧逐句表情與中頭目開場白版本 `b1694d5a-b162-43d4-9e3e-2bdde2ec691d`；神佛開光與師徒真身版本 `b4f10b32-2231-44af-ac3d-491631403db9`；劇情對話頭像版本 `cd272153-acdf-4f13-b77d-7286b0ec2161`；藏起空戰鬥欄版本 `3be8c138-1383-4d9b-8ba4-66ae1458fbcf`；共同討伐老師端配樂版本 `c8733178-9f59-4be1-8b3d-a51b3265642a`；投影出招震撼版版本 `b556f6bf-3cf5-4671-a793-d0de70cd3934`；覺醒台詞反叛率 0% 才說版本 `ecfa14e5-2979-4210-b548-966a298883e8`；中頭目版本 `6df9681b-5b9d-4db8-9926-29462c2adb1a`；題目 100 題之前不重複版本 `2832f12d-c881-4571-9012-f00bed03ac03`；戰鬥待機呼吸版本 `b7a2a3a7-ab82-44f6-9033-8dd40050aa5a`；共同討伐魔王出招演出版本 `b8e9d4b6-b4c6-43d7-afd8-c9e56098549d`；答錯加重與 5 秒冷卻版本 `6f692844-3c5d-46d6-9d17-4894d7f80304`；妖怪覺醒版本 `527018b1-adb9-4db3-a019-fb19a96fd067`；大廳共同討伐大卡片版本 `f80afa2c-283b-46f3-b5c4-7d3033d58395`；配樂混播修正版本 `b73bd45e-9ac0-4e4c-9857-48b4d5f78e7b`；iPad 載入與當機修正版本 `1c99f1cd-766f-4bb3-a078-283645366c77`；平板戰鬥字級放大版本 `7282cc60-59a6-413d-ad7b-b69a7528d4c1`；老師專區學生帳號管理版本 `16ae2a0f-b2d3-47d2-8d7b-55dad845ce04`；收集卡工筆插畫版本 `3fe31459-3c0c-4043-9763-86262b70dc6d`；刪除抽籤預覽頁版本 `928605a5-c0b0-41f8-b9f8-0348b4bf7249`；抽籤收集卡本體版本 `73c5454a-c2fc-4d7e-9c85-4bd7ea14c2cf`；遊戲規則補關卡考驗說明版本 `f78948ca-4436-4ef8-9675-a1b5b0e3627f`；關卡考驗本體版本 `74dd016e-4212-4a51-9a29-6293db52923e`；鎮妖塔本體版本 `209a268b-8289-4c8f-92e2-be8f03f286b8`。

使用者是國中國文老師，非工程師。**全程用繁體中文回覆**（進度小句、wrap_up、結尾說明都是中文，長任務尾聲最容易忘），白話說明，中文與英文／數字之間加半形空格，日期用台北時間。做這類工作時使用 `novel-rpg-maker`（小說RPG製作）技能，裡面有完整流程與參考文件。

## 架構
- `src/game.js`：全部遊戲邏輯與資料（CH 主角、BOSS 魔王、MINI 小妖、STAGES 關卡、VOLS 卷、SF 神佛、SF_KIN 鎮妖、MPASSIVE 妖怪被動、BETRAY_LINE、BAL 數值、TRIAL／TRIAL_V 試煉）。存檔物件 `save`，`saveDefaults()` 補預設值，`persist()` 存本機並排程雲端存檔。
- `src/body.html`、`src/extra.css`、`src/theme-scroll.css`（殘卷紙／木牌主題）、`src/lobby.css`（大廳、編隊、帳號、老師專區；class 前綴 `lb-`、`pt-`、`ac-`、`tc-`）、`src/base-battle.html`（戰鬥基礎樣式）。
- `python build.py` → 產生 `public/index.html`（會先跑 make_xlsx.py 產生並嵌入題庫範本）。改完 `src/` 一定要重建再測。
- `public/art/`（圖，主要為 webp，天賦與道具另有 png）、`public/music/<場景>.mp3`（13 首 Suno 配樂：title、lobby、map、menu、story、story-tense、battle、boss、trial、win、catch、lose、ending）。
- 後端 `server/worker.js`（Cloudflare Worker，/api/*）＋`server/auth.js`（照抄題靈的密碼雜湊與登入憑證，只改 cookie 名 `xiyou81_session`）。
- 美術原圖與 Codex 生圖腳本在 `D:\chinese-raid-online\work\xiyou-art\`（ch1～ch8.sh、shenfo*.sh、fx.sh…；去背 `pixel/cut.py`）。`D:\chinese-raid-online\work\xiyou-ch1\` 是舊工作區，**不要再改那裡**。

## 帳號與資料庫（重要）
- 共用題靈的 D1「chinese-raid-db」（id f4727dbc-5c53-4d88-9aa5-cded6974bde4）：users／sessions／login_limits 兩邊通用，學生同一組帳密；在取經改密碼＝題靈也改。
- 取經自己的表：`xiyou_progress`（進度＋摘要欄 nan、caught、sf、asked、right_n）、`xiyou_banks`（班級題庫，class_name '' ＝全部班級）。定義在 `migrations/`，**刻意不加 REFERENCES users**（題靈刪學生不能被擋）。
- 改 users／sessions 結構或題靈的 auth.js 時，這裡的 `server/auth.js` 要同步，否則學生會登入失敗。
- 老師專區建立／刪除學生帳號是透過 service binding `RAID`（`wrangler.jsonc` 的 `services` → `chinese-raid`）呼叫題靈的 `/api/admin/users`、`/api/admin/delete`；題靈改了這兩個 API 或 cookie 名 `quizspirit_raid_session`、`X-QuizSpirit` 檢查時，`server/worker.js` 的 `raidAdmin()` 要跟著改。
- **deploy.bat 不會套用 migration**：新增資料表要另外對正式庫執行 `npx wrangler d1 execute chinese-raid-db --remote --file migrations/<檔>.sql`，執行前先問使用者。
- D1 免費方案每天約 10 萬筆寫入（題靈與取經共用）：雲端存檔 20 秒合併一次、打完一場與離開頁面才立即存，新增寫入要節省。
- `public/_headers`：圖片快取 1 天、音樂 7 天；換同檔名的圖要改檔名才會立刻生效。
- 前端偵測不到後端（Claude Artifact、本機靜態伺服器）時自動進入離線模式，照舊存在瀏覽器。

## 開發與測試
- 本機（有後端）：預覽設定「xiyou-81」＝`npx wrangler dev`，http://127.0.0.1:8790 ，本機測試資料庫在 `.wrangler/state`。第一次要建帳號表：`npx wrangler d1 execute chinese-raid-db --local --file tools/local-auth-tables.sql` 與 `migrations/0001_xiyou.sql`，再插入 zztest 測試帳號（密碼用 server/auth.js 的 hashPassword 產生）。
- 本機（離線、跑自動對戰）：預覽設定「xiyou-static」＝靜態伺服器 http://127.0.0.1:8800 。自動對戰：`python tools/sim_harness.py public` 產生 `public/zz-sim.html`（要在 public 底下才讀得到圖；插入點 ANCHOR 若找不到要更新），網址加 `?fast=1`；用完刪除。
- 本機伺服器很吃記憶體（電腦只有 8 GB）：只在需要時開，**測完立刻關**（含 workerd、esbuild 子程序）。
- 版面一定要在 1920×1080、1366×768、390×844 用 `getBoundingClientRect` 量重疊／出界／文字是否被擠成兩行；量測比截圖可靠。
- 遊戲內部的 `let/const` 從測試工具抓不到，需要時做 `zz-test.html` 注入 `window.__xxx` 掛鉤，用完刪。
- 不以「build 成功」代替測試。

## 部署
- 正式部署可雙擊 `deploy.bat`（build → wrangler deploy），或在核對發布檔後執行 `npx wrangler deploy`。部署後實際開正式網址確認。
- 在 Codex 中，網站改動完成並通過驗證後，直接顯示「部署並推送 GitHub」的可點選確認。使用者選了就執行並回報結果。使用者已在同一輪明確要求部署及推送時，直接執行。
- GitHub 是公開儲存庫：commit／push 只在使用者要求時做；push 前確認沒有帳密、測試檔（zz-*）、.wrangler、node_modules。

## 正式站驗證
- 不要跟使用者要密碼。需要測試時在正式 D1 建 `zztest-` 開頭的臨時帳號（密碼隨機、不寫進對話），用程式直接呼叫 API 測。
- 測完依題靈 CLAUDE.md 的清理順序刪除（含 xiyou_progress、班級 zztest 的 xiyou_banks；raid_rooms／pvp_rooms 的欄位是 host_id），最後刪 users，回報剩餘 zztest 帳號數（應為 0）與總帳號數。
- 不在真實學生帳號上做會改變資料的測試。

## 使用者已確認的設計規則（不要擅自改回）
- 生圖一律用 Codex CLI 內建 image_gen（不用 API、不用 draw 技能）；畫面美術要「畫」，不用 CSS 假裝；文字用網頁文字疊上。角色全部原創。
- 先做預覽讓使用者挑方向，再套用到正式遊戲。
- 按鈕：一般與返回＝木牌 btn-wood，主要行動與選中＝朱漆牌 btn-red；大廳「出發」是木牌、無箭頭、文字置中。
- 點選／選中動畫不能縮放或壓扁原圖（只能上下位移；選中只換底圖、邊框寬度不變）。
- 同一功能不要在畫面上重複出現；編隊是獨立畫面（不是關卡的編隊）。
- 戰鬥中字幕一律一行（sayOne：名字併進句子、太長縮字、手機用精簡句）。
- 收服率依魔王血量 60%～80%、剩 1 滴血 85%；失敗魔王回 5% 血。小妖打完後魔王不再叫小妖（2026-12-09 使用者改；第 26 關考驗改成開戰多 1 隻小鑽風）。
- 原著細節要正確（例：黃眉由彌勒佛鎮）；沒有原著依據的鎮妖不硬配。
- 二郎神是金黃配色的新設計；神佛配色統一金黃系。
- 2026-12-09 使用者決定：戰鬥選單沒有「攻擊」；收服答易題；用道具不答題、也不花回合；觀音菩薩一開始就能加持；韋陀護法第二卷通關加入；火眼金睛開戰只隨機看穿 1 個弱點。
- 招式答錯打出半力一擊、全隊合擊答錯半威力（2026-12-08 確認維持，不要改成零傷害）。
- 改規則時，規則頁、新手教學、戰鬥字幕、按鈕提示要一起對照更新；檢查遊戲要逐條比對「畫面說的」與「程式做的」。
- 每次功能改動在 README.md 補說明。
