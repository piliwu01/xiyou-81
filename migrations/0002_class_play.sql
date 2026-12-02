CREATE TABLE IF NOT EXISTS xiyou_rank_answers (
  class_name TEXT NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  question TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK(correct IN (0,1)),
  PRIMARY KEY(class_name,user_id,day,question)
);
CREATE INDEX IF NOT EXISTS xiyou_rank_class_day ON xiyou_rank_answers(class_name,day);

CREATE TABLE IF NOT EXISTS xiyou_class_awards (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  award_key TEXT NOT NULL,
  day TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0),
  PRIMARY KEY(user_id,kind,award_key)
);
CREATE INDEX IF NOT EXISTS xiyou_awards_user_day ON xiyou_class_awards(user_id,kind,day);

CREATE TRIGGER IF NOT EXISTS xiyou_class_credit AFTER INSERT ON xiyou_class_awards
BEGIN
  INSERT INTO xiyou_progress(user_id,version,data,updated_at)
  VALUES(NEW.user_id,1,json_object('dan',NEW.amount,'classDan',NEW.amount),unixepoch()*1000)
  ON CONFLICT(user_id) DO UPDATE SET
    version=version+1,
    updated_at=excluded.updated_at,
    data=json_set(data,
      '$.dan',coalesce(json_extract(data,'$.dan'),0)+NEW.amount,
      '$.classDan',coalesce(json_extract(data,'$.classDan'),0)+NEW.amount);
END;
