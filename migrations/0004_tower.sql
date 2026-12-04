-- 2026-12-04 鎮妖塔：老師為每個班級指定「本月題目範圍」（題庫的「單元」欄）。一班一個月一列；沒有資料＝全部題庫。
-- 學生進度存在 xiyou_progress 的存檔 JSON（tower 欄位），不另開表。刻意不加 REFERENCES。
CREATE TABLE IF NOT EXISTS xiyou_tower_cfg (
  class_name TEXT NOT NULL,
  month TEXT NOT NULL,
  units TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (class_name, month)
);
