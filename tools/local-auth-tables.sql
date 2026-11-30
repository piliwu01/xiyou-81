-- 只給本機測試用：建立和題靈相同的 users／sessions／login_limits（正式資料庫已經有，絕對不要對 --remote 執行）
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
 class_name TEXT NOT NULL DEFAULT '', role TEXT NOT NULL CHECK(role IN ('teacher','student')),
 password TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 1,
 created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_limits (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
