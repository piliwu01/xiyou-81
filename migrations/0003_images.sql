-- 圖片題（2026-12-03）：老師上傳題庫時，Excel 裡的圖片存在這裡；題庫只記 /api/img/<hash>。
-- hash＝圖片內容的 SHA-256，同一張圖只存一次。data 是 base64 文字（D1 讀寫比 BLOB 單純）。
CREATE TABLE IF NOT EXISTS xiyou_images (
  hash TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  data TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  created_by TEXT
);
