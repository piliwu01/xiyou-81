-- 首次成功同步才取得首發。僅儲存帳號 ID，顯示時重新核對班級。
CREATE TABLE IF NOT EXISTS xiyou_fusion_first(
 class_name TEXT NOT NULL, fusion TEXT NOT NULL, user_id TEXT NOT NULL, born INTEGER NOT NULL,
 PRIMARY KEY(class_name,fusion)
);
CREATE TRIGGER IF NOT EXISTS xiyou_fu_0 AFTER INSERT ON xiyou_progress
WHEN json_type(NEW.data,'$.fusion.own')='object'
BEGIN
 INSERT INTO xiyou_fusion_first(class_name,fusion,user_id,born)
 SELECT u.class_name,j.key,u.id,NEW.updated_at
 FROM users u, json_each(NEW.data,'$.fusion.own') j
 WHERE u.id=NEW.user_id AND u.role='student' AND u.class_name<>''
 AND NOT EXISTS (SELECT 1 FROM xiyou_fusion_first f WHERE f.class_name=u.class_name AND f.fusion=j.key)
 AND j.type='integer' AND j.value>0 AND j.key IN ('fu0','fu1','fu2','fu3','fu4','fu5','fu6','fu7','fu8','fu9','fu10','fu11','fu12','fu13','fu14','fu15','fu16','fu17','fu18','fu19','fu20','fu21','fu22','fu23')
 ;
END;
CREATE TRIGGER IF NOT EXISTS xiyou_fu_1 AFTER UPDATE OF data ON xiyou_progress
WHEN json_type(NEW.data,'$.fusion.own')='object'
BEGIN
 INSERT INTO xiyou_fusion_first(class_name,fusion,user_id,born)
 SELECT u.class_name,j.key,u.id,NEW.updated_at
 FROM users u, json_each(NEW.data,'$.fusion.own') j
 WHERE u.id=NEW.user_id AND u.role='student' AND u.class_name<>''
 AND NOT EXISTS (SELECT 1 FROM xiyou_fusion_first f WHERE f.class_name=u.class_name AND f.fusion=j.key)
 AND j.type='integer' AND j.value>0 AND j.key IN ('fu0','fu1','fu2','fu3','fu4','fu5','fu6','fu7','fu8','fu9','fu10','fu11','fu12','fu13','fu14','fu15','fu16','fu17','fu18','fu19','fu20','fu21','fu22','fu23')
 AND coalesce(json_extract(OLD.data,'$.fusion.own.'||j.key),0)=0;
END;
