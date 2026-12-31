// 取經八十一難 後端（2026-11-30）：共用題靈的 D1（users／sessions／login_limits），自己的表 xiyou_progress、xiyou_banks。
// 遊戲邏輯都在前端（單機遊戲），後端負責登入、存讀進度、班級題庫、老師專區與 AI 小老師。
import {hashPassword,checkPassword,validatePassword,newSession,getUser,visibleUser,sha,cookie,tempPassword} from './auth.js';
import {explain} from './ai.js';
import {classPlay} from './class-play.js';
import {veil} from '../src/veil.mjs';
export {XiyouRaid} from './class-raid.js';

const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const int=(v,max)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
async function bodyOf(req,limit=2*1024*1024){
 const text=await req.text();if(text.length>limit)fail('內容太大。',413);
 if(!text)return {};try{return JSON.parse(text)}catch{fail('內容格式錯誤。')}
}
/* 呼叫題靈後端的老師功能（wrangler.jsonc 的 services 綁定 RAID → chinese-raid）。回傳題靈的 JSON；題靈的錯誤訊息原樣轉給老師。 */
async function raidAdmin(env,req,path,payload){
 if(!env.RAID)fail('沒有連上題靈冒險的後端，暫時不能建立或刪除帳號。',503);
 const token=req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('xiyou81_session='))?.slice('xiyou81_session='.length)||'';
 if(!/^[a-f0-9]{64}$/.test(token))fail('請先登入。',401);
 let res;try{res=await env.RAID.fetch(new Request('https://chinese-raid.internal'+path,{method:'POST',headers:{'Content-Type':'application/json','X-QuizSpirit':'1',cookie:'quizspirit_raid_session='+token},body:JSON.stringify(payload)}));}
 catch{fail('連不上題靈冒險的後端，請稍後再試。',502);}
 let data={};try{data=await res.json();}catch{}
 if(!res.ok)fail(data.error||data.message||`題靈冒險回應錯誤（${res.status}）。`,res.status>=500?502:res.status);
 return data;
}
async function classBank(db,className){
 const row=await db.prepare("SELECT class_name,title,data,updated_at FROM xiyou_banks WHERE class_name IN (?, '') ORDER BY class_name DESC LIMIT 1").bind(className||'').first();
 return row?{className:row.class_name,title:row.title,pack:veil(row.data),updatedAt:row.updated_at}:null; // 題庫含答案，遮字後才傳（2026-12-31）
}
async function progressOf(db,id){
 const row=await db.prepare('SELECT version,data,updated_at FROM xiyou_progress WHERE user_id=?').bind(id).first();
 return row?{version:row.version,data:JSON.parse(row.data),updatedAt:row.updated_at}:null;
}

async function route(req,env){
 const url=new URL(req.url),path=url.pathname.replace(/^\/api/,''),db=env.DB;
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
 const body=req.method==='GET'?{}:await bodyOf(req);

 if(path==='/health')return json({ok:true});
 // 圖片題的圖片（2026-12-03）：網址是內容雜湊，內容永遠不變 → 瀏覽器與 Cloudflare 都長期快取，幾乎不讀資料庫
 const im=req.method==='GET'&&path.match(/^\/img\/([0-9a-f]{64})$/);
 if(im){
  const cache=globalThis.caches?.default,hit=cache&&await cache.match(req);if(hit)return hit;
  const row=await db.prepare('SELECT type,data FROM xiyou_images WHERE hash=?').bind(im[1]).first();
  if(!row)return new Response('not found',{status:404,headers:{'Cache-Control':'no-store'}});
  const res=new Response(Uint8Array.from(atob(row.data),c=>c.charCodeAt(0)),{headers:{'Content-Type':row.type,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
  if(cache)await cache.put(req,res.clone());
  return res;
 }
 // 登入：和題靈同一套規則（15 分鐘內同一 IP＋帳號錯 10 次就擋）
 if(path==='/login'&&req.method==='POST'){
  const username=String(body.username||'').trim().toLowerCase(),password=String(body.password||'');if(username.length>40||password.length>128)fail('帳號或密碼不正確。',401);
  const key=await sha((req.headers.get('CF-Connecting-IP')||'local')+':'+username),id=key+':'+Math.floor(Date.now()/900000);
  const limit=await db.prepare('INSERT INTO login_limits(id,attempts,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(id,Date.now()+900000).first();
  if(limit.attempts>10)fail('嘗試次數過多，請稍後再試或請老師協助。',429);
  const user=await db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
  if(!await checkPassword(password,user?.password))fail('帳號或密碼不正確。',401);
  return json({user:visibleUser(user)},200,{'Set-Cookie':await newSession(db,user.id,req.url)});
 }
 const user=await getUser(db,req);if(!user)fail('請先登入。',401);
 if(path==='/logout'&&req.method==='POST'){await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(user.token_hash).run();return json({ok:true},200,{'Set-Cookie':cookie('',req.url,true)});}
 if(path==='/password'&&req.method==='POST'){ // 改密碼＝題靈也一起改（同一個帳號）
  validatePassword(body.password,user.role);if(body.password===body.currentPassword)fail('新密碼不能與原密碼相同。');
  if(!await checkPassword(String(body.currentPassword||''),user.password))fail('目前密碼不正確。',403);
  await db.batch([db.prepare('UPDATE users SET password=?,must_change=0 WHERE id=? AND password=?').bind(await hashPassword(body.password),user.id,user.password),db.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id)]);
  return json({ok:true},200,{'Set-Cookie':await newSession(db,user.id,req.url)});
 }
 if(path==='/me'&&req.method==='GET'){
  if(user.must_change)return json({user:visibleUser(user)});
  return json({user:visibleUser(user),save:await progressOf(db,user.id),bank:await classBank(db,user.class_name)});
 }
 if(user.must_change)fail('請先更改初始密碼。',403);
 if(path.startsWith('/class/')){
  const result=await classPlay(env,user,path,req.method,body,url,req);
  return result instanceof Response?result:json(result);
 }
 if(path==='/ai/explain'&&req.method==='POST')return json(await explain(env,user,body));

 // 存進度：version 不符代表另一台裝置先存過 → 回傳雲端版本讓前端合併
 if(path==='/save'&&req.method==='PUT'){
  if(body.accountId!=null&&body.accountId!==user.id)fail('登入帳號已變更，請重新登入後再同步。',401);
  const data=body.data;if(!data||typeof data!=='object')fail('進度格式錯誤。');
  const award=await db.prepare('SELECT coalesce(SUM(amount),0) AS total FROM xiyou_class_awards WHERE user_id=?').bind(user.id).first();
  const total=award.total,seen=int(data.classDan,total);
  data.dan=int(data.dan,1e9)+total-seen;
  data.classDan=total;
  const text=JSON.stringify(data);if(text.length>400000)fail('進度資料太大。',413);
  const s=body.summary||{},now=Date.now(),ver=int(body.version,1e9);
  const cols=[int(s.nan,81),int(s.caught,999),int(s.sf,99),int(s.asked,1e7),int(s.right,1e7)];
  const r=await db.prepare(`INSERT INTO xiyou_progress(user_id,version,data,nan,caught,sf,asked,right_n,updated_at) VALUES(?,1,?,?,?,?,?,?,?)
   ON CONFLICT(user_id) DO UPDATE SET version=version+1,data=excluded.data,nan=excluded.nan,caught=excluded.caught,sf=excluded.sf,asked=excluded.asked,right_n=excluded.right_n,updated_at=excluded.updated_at
   WHERE xiyou_progress.version=? RETURNING version`).bind(user.id,text,...cols,now,ver).first();
  if(!r)return json({conflict:true,save:await progressOf(db,user.id)},409);
  return json({version:r.version,updatedAt:now,classDan:total});
 }
 if(path==='/bank'&&req.method==='GET')return json({bank:await classBank(db,user.class_name)});

 // ---------- 老師專區 ----------
 if(path.startsWith('/admin/')){
  if(user.role!=='teacher')fail('只有老師可以使用此功能。',403);
  if(path==='/admin/classes'&&req.method==='GET'){
   const {results}=await db.prepare("SELECT class_name, COUNT(*) AS n FROM users WHERE role='student' GROUP BY class_name ORDER BY class_name").all();
   const banks=(await db.prepare('SELECT class_name,title,updated_at FROM xiyou_banks').all()).results;
   return json({classes:results,banks});
  }
  if(path==='/admin/overview'&&req.method==='GET'){
   const cls=String(url.searchParams.get('class')||'');
   const {results}=await db.prepare(`SELECT u.id,u.username,u.display_name,u.class_name,u.must_change,p.nan,p.caught,p.sf,p.asked,p.right_n,p.updated_at,p.data
    FROM users u LEFT JOIN xiyou_progress p ON p.user_id=u.id WHERE u.role='student' AND u.class_name=? ORDER BY u.username`).bind(cls).all();
   const wrong={};
   const students=results.map(r=>{
    if(r.data){try{const d=JSON.parse(r.data);for(const w of Object.values(d.wlog||{})){if(!w||!w.q)continue;const img=typeof w.img==='string'&&/^(\/api\/img\/[0-9a-f]{64}|https:\/\/\S+)$/.test(w.img)?w.img:'',k=w.q+'｜'+img;(wrong[k]=wrong[k]||{q:w.q,a:w.a||'',img,n:0,people:0}).n+=int(w.n,9999);wrong[k].people++}}catch{}}
    return {id:r.id,username:r.username,name:r.display_name,mustChange:!!r.must_change,nan:r.nan||0,caught:r.caught||0,sf:r.sf||0,asked:r.asked||0,right:r.right_n||0,updatedAt:r.updated_at||0};
   });
   return json({students,topWrong:Object.values(wrong).sort((a,b)=>b.people-a.people||b.n-a.n).slice(0,15)});
  }
  if(path==='/admin/bank'&&req.method==='POST'){
   const cls=String(body.className||'').trim().slice(0,30),data=body.data;
   if(!data||!Array.isArray(data.題目)||!data.題目.length)fail('題庫裡沒有題目。');
   const text=JSON.stringify(data);if(text.length>1500000)fail('題庫太大（上限約 1.5 MB）。',413);
   const expected=body.expectedUpdatedAt,guarded=Object.hasOwn(body,'expectedUpdatedAt');
   if(guarded&&expected!==null&&(!Number.isSafeInteger(expected)||expected<0))fail('題庫版本格式錯誤。');
   const title=String(body.title||'題庫').slice(0,60),now=Date.now();
   if(guarded){
    const saved=await db.prepare(`INSERT INTO xiyou_banks(class_name,title,data,updated_at,updated_by)
     SELECT ?,?,?,?,? WHERE ? IS NULL OR EXISTS(SELECT 1 FROM xiyou_banks WHERE class_name=? AND updated_at=?)
     ON CONFLICT(class_name) DO UPDATE SET title=excluded.title,data=excluded.data,updated_at=excluded.updated_at,updated_by=excluded.updated_by
     WHERE xiyou_banks.updated_at=? RETURNING updated_at`)
     .bind(cls,title,text,Math.max(now,(expected??0)+1),user.username,expected,cls,expected,expected).first();
    if(!saved)fail('題庫在檢查後已更新，請重新核對。',409);
   }else{
    await db.prepare('INSERT INTO xiyou_banks(class_name,title,data,updated_at,updated_by) VALUES(?,?,?,?,?) ON CONFLICT(class_name) DO UPDATE SET title=excluded.title,data=excluded.data,updated_at=MAX(excluded.updated_at,xiyou_banks.updated_at+1),updated_by=excluded.updated_by')
     .bind(cls,title,text,now,user.username).run();
   }
   return json({ok:true,count:data.題目.length});
  }
  if(path==='/admin/img'&&req.method==='POST'){ // 前端已縮成最長邊 1280 px
   const m=String(body.data||'').match(/^data:(image\/(?:webp|jpeg|png|gif));base64,([A-Za-z0-9+/=]+)$/);if(!m)fail('圖片格式不支援。');
   const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));if(bytes.length>900000)fail('圖片太大（上限約 900 KB）。',413);
   const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
   await db.prepare('INSERT OR IGNORE INTO xiyou_images(hash,type,data,bytes,created_at,created_by) VALUES(?,?,?,?,?,?)').bind(hash,m[1],m[2],bytes.length,Date.now(),user.username).run();
   return json({url:'/api/img/'+hash});
  }
  if(path==='/admin/bank-delete'&&req.method==='POST'){await db.prepare('DELETE FROM xiyou_banks WHERE class_name=?').bind(String(body.className||'')).run();return json({ok:true});}
  // 學生帳號建立／刪除（2026-12-04）：直接交給題靈的後端做（service binding RAID），題靈的養成進度、對戰紀錄才會一起建好或清乾淨，兩邊資料一致。
  // 老師的登入憑證兩邊共用（sessions 表相同），所以把同一組 token 換成題靈的 cookie 名轉送過去。
  if(path==='/admin/users'&&req.method==='POST'){
   const rows=Array.isArray(body.students)?body.students:[];if(rows.length<1||rows.length>50)fail('每次請建立 1～50 個帳號。');
   const r=await raidAdmin(env,req,'/api/admin/users',{students:rows.map(x=>({username:String(x.username||''),displayName:String(x.displayName||''),className:String(x.className||'')}))});
   return json({credentials:r.credentials||[]});
  }
  if(path==='/admin/delete'&&req.method==='POST'){
   const ids=[...new Set((Array.isArray(body.userIds)?body.userIds:[]).map(String))];if(ids.length<1||ids.length>100)fail('每次請刪除 1～100 個帳號。');
   const r=await raidAdmin(env,req,'/api/admin/delete',{userIds:ids});const deleted=(r.deleted||[]).filter(id=>ids.includes(id));
   if(deleted.length)await db.batch(deleted.flatMap(id=>['xiyou_progress','xiyou_rank_answers','xiyou_class_awards'].map(t=>db.prepare(`DELETE FROM ${t} WHERE user_id=?`).bind(id))));
   return json({deleted,skipped:r.skipped||[]});
  }
  if(path==='/admin/reset'&&req.method==='POST'){ // 和題靈相同：給 8 碼臨時密碼，下次登入要改
   const target=await db.prepare("SELECT id FROM users WHERE id=? AND role='student'").bind(String(body.userId)).first();if(!target)fail('找不到學生帳號。',404);
   const password=tempPassword();
   await db.batch([db.prepare('UPDATE users SET password=?,must_change=1 WHERE id=?').bind(await hashPassword(password),target.id),db.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id)]);
   return json({password});
  }
 }
 fail('找不到這個功能。',404);
}
export default {async fetch(req,env){try{return await route(req,env)}catch(e){return json({error:e.status?e.message:'服務暫時無法完成，請稍後再試。'},e.status||500)}}};
