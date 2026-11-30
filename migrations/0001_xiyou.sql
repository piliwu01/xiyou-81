-- 取經八十一難（xiyou-81）專用資料表，放在題靈的 D1「chinese-raid-db」裡、共用 users／sessions／login_limits。
-- 刻意不加 REFERENCES users(id)：題靈刪除學生時不能被這兩張表擋住（孤兒資料無害，查詢都會 JOIN users）。
CREATE TABLE IF NOT EXISTS xiyou_progress (
 user_id TEXT PRIMARY KEY,
 version INTEGER NOT NULL DEFAULT 0,
 data TEXT NOT NULL,
 nan INTEGER NOT NULL DEFAULT 0,      -- 走到第幾難
 caught INTEGER NOT NULL DEFAULT 0,   -- 收服幾隻
 sf INTEGER NOT NULL DEFAULT 0,       -- 神佛幾位
 asked INTEGER NOT NULL DEFAULT 0,    -- 戰鬥中答題數
 right_n INTEGER NOT NULL DEFAULT 0,  -- 答對數
 updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS xiyou_banks (
 class_name TEXT PRIMARY KEY,         -- '' = 全部班級（沒有專屬題庫的班級用這份）
 title TEXT NOT NULL,
 data TEXT NOT NULL,
 updated_at INTEGER NOT NULL,
 updated_by TEXT NOT NULL DEFAULT ''
);
