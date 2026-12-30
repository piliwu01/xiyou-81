import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../server/worker.js';
import {XiyouRaid} from '../server/class-raid.js';
import {sha} from '../server/auth.js';
import {originalOptionOrder,reorderedExplanation} from '../src/question-order.mjs';

{
  const original=originalOptionOrder(['正解','選項甲','選項丙','選項丁'],1);
  const shown=['選項丁','選項丙','正解','選項甲'];
  assert.deepEqual(original,['選項甲','正解','選項丙','選項丁']);
  assert.equal(reorderedExplanation('（Ａ）甲。(B) 正解。選項（Ｃ）錯，答案為 Ｂ。答案是 B。ABCD 是字串。',original,shown),
    '（Ｄ）甲。(C) 正解。選項（Ｂ）錯，答案為 Ｃ。答案是 C。ABCD 是字串。');
  assert.deepEqual(originalOptionOrder(['（Ｂ）正解','（Ａ）甲','（Ｃ）丙']),['（Ａ）甲','（Ｂ）正解','（Ｃ）丙']);
  assert.equal(originalOptionOrder(['正解','甲']),null);
  assert.match(reorderedExplanation('（Ｂ）正解。',null,['正解','甲']),/沿用原題/);
  assert.equal(reorderedExplanation('這段不用重排。',null,shown),'這段不用重排。');
}

const sqlite=new DatabaseSync(':memory:');
for(const file of ['tools/local-auth-tables.sql','migrations/0001_xiyou.sql','migrations/0002_class_play.sql','migrations/0004_tower.sql'])sqlite.exec(readFileSync(file,'utf8'));
const db={prepare(sql){
  const built=sqlite.prepare(sql);
  const bind=(...params)=>({
    first:async()=>built.get(...params),
    all:async()=>({results:built.all(...params)}),
    run:async()=>({meta:built.run(...params)})
  });
  return {bind,...bind()};
},batch:async list=>{if(db.fail)throw new Error('D1 暫停');return Promise.all(list.map(x=>x.run()));}};
const origin='https://test.example',rooms=new Map();
const env={DB:db,XIYOU_RAID:{idFromName:x=>x,get(cls){
  if(!rooms.has(cls)){
    const data=new Map();
    const storage={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),
      setAlarm:async at=>data.set('alarm',at),deleteAlarm:async()=>data.delete('alarm')};
    rooms.set(cls,new XiyouRaid({storage,getWebSockets:()=>[]},env));
  }
  return {fetch:(url,options)=>rooms.get(cls).fetch(new Request(url,options))};
}}};
const now=Date.now;
let clock=Date.parse('2026-12-02T13:00:00+08:00');
Date.now=()=>clock;
const users=[['teacher','teacher',''],['other','teacher',''],['outsider','student','999'],...Array.from({length:30},(_,i)=>['student'+i,'student','318'])];
const tokens=new Map();
for(const [id,role,cls] of users){
  const token=await sha('class-test:'+id);tokens.set(id,token);
  sqlite.prepare('INSERT INTO users VALUES(?,?,?,?,?,?,0,?)').run(id,id,id,cls,role,'unused',clock);
  sqlite.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await sha(token),id,clock+86400000*10);
}
const bank=Array.from({length:45},(_,i)=>({題目:'題目 '+i,答案:'甲',錯誤選項:['乙','丙','丁'],答案位置:1,解析:'（Ａ）乙。（Ｂ）甲正確。答案是 B。'}));
sqlite.prepare('INSERT INTO xiyou_banks VALUES(?,?,?,?,?)').run('318','測試題庫',JSON.stringify({題目:bank}),123,'teacher');
const cookie=(await import('../server/auth.js')).cookie('student0',origin);
const cookieName=cookie.split('=')[0];
async function api(path,id,input,expected=200,method=input===undefined?'GET':'POST'){
  const req=new Request(origin+'/api/'+path,{method,
    headers:{cookie:cookieName+'='+(tokens.get(id)||''),'Content-Type':'application/json'},body:input===undefined?undefined:JSON.stringify(input)});
  const response=await worker.fetch(req,env);
  const data=await response.json();
  assert.equal(response.status,expected,JSON.stringify(data));
  return data;
}
const raid=(action,id,input,expected)=>api('class/raid/'+action+(id==='teacher'||id==='other'?'?class=318':''),id,input,expected);
try{
  // 大雷音寺使用真實 /save、/me 與同班授權。撤回測試資料後再測其他活動。
  {
    sqlite.exec('SAVEPOINT relic');
    const w=Math.floor((clock+28800000-345600000)/604800000);
    const data={cleared:{32:3},wrong:{private:true},relic:{total:[30,4,2],lv:[2,0,0,0],p:[1,0,0,0],rune:1,runes:[1],seen:[1,1,10],fixed:7,weeks:{[w]:{best:6,asked:20,right:15},[w-1]:{best:4}}}};
    const put=id=>api('save',id,{accountId:id,data,version:0},200,'PUT');
    await Promise.all([...Array.from({length:30},(_,i)=>put('student'+i)),put('outsider')]);
    assert.deepEqual((await api('me','student0')).save.data.relic,data.relic);
    await api('save','student0',{accountId:'student0',data,version:0},409,'PUT');
    const report=await api('class/relic?class=999','student0');
    assert.equal(report.sum,450);assert.equal(report.list.length,30);
    assert.deepEqual(report.list.find(x=>x.me),{name:'student0',me:true,values:[6,75,2,2,7]});
    assert.ok(!JSON.stringify(report).includes('outsider'));
    assert.equal((await api('class/relic?class=318','outsider')).list.length,1);
    assert.equal((await api('class/relic?class=318','teacher')).list.length,30);
    await api('class/relic','teacher',undefined,403);
    sqlite.exec('ROLLBACK TO relic; RELEASE relic');
    console.log('神兵雲端存讀、版本衝突、30 人風雲榜、跨班隔離通過');
  }
  // 在記憶體資料庫測試真正的登入、班級隔離與輸出欄位。
  {
    const meet='class/encounter?class=999';
    const put=(id,lastMain,lastAllies)=>sqlite.prepare('INSERT INTO xiyou_progress(user_id,data,updated_at) VALUES(?,?,?)')
      .run(id,JSON.stringify({lastMain,lastAllies,dan:987,wrong:{private:true}}),clock);
    sqlite.exec('SAVEPOINT encounter');
    put('outsider','wk',['bj']);
    put('student0','bj',['wk']);
    await api(meet,'teacher',{},403);
    assert.deepEqual(await api(meet,'student0',{}),{peer:null});
    put('student1','ss',['ss','yin','__proto__','fu23','fu24','bl']);
    assert.deepEqual(await api(meet,'student0',{}),{peer:{name:'student1',team:['ss','yin','fu23','bl']}});
    put('student2','wk',['bj']);
    assert.equal((await api(meet,'student0',{previous:'student1'})).peer.name,'student2');
    // 影子挑戰：最多三隊、不含本人與別班、不外流帳號編號或其他存檔欄位。
    const shadow='class/shadow?class=999';
    await api(shadow,'teacher',{},403);
    const few=await api(shadow,'student0',{});
    assert.match(few.day,/^\d{4}-\d\d-\d\d$/);
    assert.deepEqual(few.peers.map(p=>p.name).sort(),['student1','student2']);
    assert.deepEqual(few.peers.find(p=>p.name==='student1').team,['ss','yin','fu23','bl']);
    // 養成摘要：只留算加成的欄位，壞資料歸零。
    sqlite.prepare('UPDATE xiyou_progress SET data=? WHERE user_id=?').run(JSON.stringify({lastMain:'ss',lastAllies:['yin'],dan:987,
      sf:{eq:'laojun',on:['guanyin-0','<b>'],dao:{guanyin:99,taibai:5}},relic:{lv:[1,2,9,'x'],total:[987]},talents:{ss:{war:1,guard:-3,self:'a'},wk:{war:3}},
      bond:{甲:12,乙:-1},gacha:{own:{'b-yin':2,'h-wk':1}},cleared:{1:3,t3:1,5:3}}),'student2');
    const g2=(await api(shadow,'student0',{})).peers.find(p=>p.name==='student2').grow;
    assert.deepEqual(g2,{sf:{eq:'laojun',on:['guanyin-0'],dao:{guanyin:60}},relic:{lv:[1,2,4,0]},talents:{ss:{war:1,guard:0,self:0}},bond:{甲:12},gacha:{own:{'b-yin':1}},cleared:{1:3,t3:1}});
    for(let i=3;i<8;i++)put('student'+i,'bl',['niumo','wk','fu0','bj']);
    const seen=new Map();
    for(let i=0;i<40;i++){
      const {peers}=await api(shadow,'student0',{});
      assert.equal(peers.length,3);assert.equal(new Set(peers.map(p=>p.key)).size,3);
      for(const p of peers){
        assert.deepEqual(Object.keys(p),['key','name','team','grow']);assert.deepEqual(Object.keys(p.grow),['sf','relic','talents','bond','gacha','cleared']);assert.ok(!/987|private/.test(JSON.stringify(p)));assert.match(p.key,/^[a-f0-9]{12}$/);
        assert.ok(p.team.length<=4);assert.ok(!['student0','outsider'].includes(p.name));
        assert.equal(seen.get(p.name)||p.key,p.key);seen.set(p.name,p.key);
      }
    }
    assert.equal(seen.size,7);
    const all=(await api(shadow,'student0',{all:1})).peers;assert.equal(all.length,7);assert.ok(all.every(p=>seen.get(p.name)===p.key));
    assert.deepEqual((await api(shadow,'outsider',{})).peers,[]);
    sqlite.exec('ROLLBACK TO encounter; RELEASE encounter');
    console.log('同班偶遇身分、隔班、排除本人、欄位及陣容驗證通過');
  }
  const draft={className:'上傳測試',title:'第一份',data:{題目:bank},expectedUpdatedAt:null};
  await api('admin/bank','teacher',draft);
  await api('admin/bank','other',{...draft,title:'過期草稿'},409);
  await api('admin/bank','other',{...draft,title:'第二份',expectedUpdatedAt:clock});
  await api('admin/bank','teacher',{...draft,title:'過期草稿',expectedUpdatedAt:clock},409);
  assert.deepEqual({...sqlite.prepare('SELECT title,updated_at FROM xiyou_banks WHERE class_name=?').get(draft.className)},
    {title:'第二份',updated_at:clock+1});
  await api('admin/bank','other',{...draft,className:'不存在',expectedUpdatedAt:clock},409);
  await api('class/hero','',undefined,401);
  await api('save','student0',{accountId:'outsider',data:{dan:999},version:0},401,'PUT');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM xiyou_progress').get().n,0);
  const firstSave=await api('save','student0',{accountId:'student0',data:{dan:3},version:0},200,'PUT');
  assert.equal(firstSave.version,1);
  const existingClient=await api('save','student0',{data:{dan:4},version:1},200,'PUT');
  assert.equal(existingClient.version,2);
  sqlite.prepare('DELETE FROM xiyou_progress WHERE user_id=?').run('student0');
  for(let i=0;i<30;i++){
    await api('class/answer','student0',{version:123,question:bank[i].題目,options:['丁','丙','乙','甲'],choice:i===0?'乙':'甲'});
  }
  await api('class/answer','student0',{version:123,question:bank[0].題目,options:['甲','乙','丙','丁'],choice:'甲'});
  let hero=await api('class/hero?class=999','student0');
  assert.equal(hero.className,'318');
  assert.equal(hero.boards.weekAccuracy.mine.count,30);
  assert.equal(hero.boards.weekAccuracy.mine.right,29);
  assert.equal(hero.boards.totalAccuracy.mine,null);
  assert.equal((await api('class/hero?class=318','teacher')).boards.weekCorrect.mine,null);
  sqlite.prepare('INSERT INTO xiyou_progress(user_id,data,updated_at) VALUES(?,?,?)').run('student0',JSON.stringify({caught:{yin:true,xiong:true,invalid:true},dan:10}),clock);
  assert.equal((await api('class/capture','student0')).mine.count,2);
  /* 鎮妖塔（2026-12-04）：本月排行只算本月存檔、同層比總回合；老師可設範圍並看進度分布與常錯題；學生不能設範圍、不能看別班 */
  {const put=(id,t)=>sqlite.prepare('INSERT OR REPLACE INTO xiyou_progress(user_id,data,updated_at) VALUES(?,?,?)').run(id,JSON.stringify({caught:{},tower:t}),clock);
    put('student1',{m:'2026-12',best:5,rd:{1:3,2:4,3:4,4:5,5:6},miss:{'題目 1':2}});
    put('student2',{m:'2026-12',best:5,rd:{1:3,2:3,3:4,4:5,5:5},miss:{'題目 1':1,'題目 2':1}});
    put('student3',{m:'2026-11',best:20,rd:{}});
    const sv=sqlite.prepare("SELECT data FROM xiyou_progress WHERE user_id='student0'").get();
    const tw=await api('class/tower?m=2026-12','student2');
    assert.equal(tw.className,'318');assert.deepEqual(tw.top.map(x=>[x.name,x.best,x.rounds]),[['student2',5,20],['student1',5,22]]);
    assert.equal(tw.mine.rank,1);assert.equal(tw.dist,undefined);assert.equal(tw.miss,undefined);
    assert.equal((await api('class/tower?m=2026-12&class=999','student1')).className,'318');
    await api('class/tower','student1',{units:['第 1 課']},403);
    assert.deepEqual((await api('class/tower?class=318','teacher',{units:['第 1 課','第 1 課','']})).units,['第 1 課']);
    const tt=await api('class/tower?m=2026-12&class=318','teacher');
    assert.deepEqual(tt.units,['第 1 課']);assert.equal(tt.dist[5],2);assert.equal(tt.dist[0],28);
    assert.deepEqual(tt.miss[0],{q:'題目 1',n:3});
    assert.deepEqual((await api('class/tower?m=2026-12','student1')).units,['第 1 課']);
    if(sv)sqlite.prepare("UPDATE xiyou_progress SET data=? WHERE user_id='student0'").run(sv.data);}
  const created=await raid('create','teacher',{boss:'xiong',minutes:10,hp:2000});
  const code=created.room.code;
  await raid('join','outsider',{code},404);
  const joined=await Promise.all(Array.from({length:30},(_,i)=>raid('join','student'+i,{code})));
  assert.equal(joined.at(-1).room.members.length,30);
  await raid('role','student0',{code,role:'bl'});
  await raid('start','other',{code},403);
  await raid('start','teacher',{code});
  const q=(await raid('next','student0',{code})).room.me.question;
  assert(!Object.hasOwn(q,'answer'));
  assert.deepEqual(q.optionLabels,q.options.map((choice,i)=>`（${'ＡＢＣＤ'[i]}）${choice}`));
  assert.equal((await raid('state','teacher')).room.me,null);
  const paused=(await raid('pause','teacher',{code})).room;
  clock+=60000;
  await raid('answer','student0',{code,id:q.id,choice:'甲'},409);
  const resumed=(await raid('resume','teacher',{code})).room;
  assert.equal(resumed.ends-paused.ends,60000);
  assert.equal((await raid('state','student0')).room.me.question.deadline-q.deadline,60000);
  const first=await raid('answer','student0',{code,id:q.id,choice:'甲'});
  assert.equal(first.room.hp,1975);
  const hitEffect=first.room.events.findLast(x=>x.actor==='student0'&&x.effect?.kind==='hit');
  assert.deepEqual(hitEffect?.effect,{kind:'hit',amount:25,shield:1});
  const feedback=first.room.me.feedback,correctIndex=q.options.indexOf('甲'),wrongIndex=q.options.indexOf('乙');
  assert.equal(feedback.answerLabel,q.optionLabels[correctIndex]);
  assert.equal(feedback.explanation,`（${'ＡＢＣＤ'[wrongIndex]}）乙。（${'ＡＢＣＤ'[correctIndex]}）甲正確。答案是 ${'ABCD'[correctIndex]}。`);
  const duplicate=await raid('answer','student0',{code,id:q.id,choice:'甲'});
  assert.equal(duplicate.room.hp,1975);
  assert.equal(duplicate.room.events.filter(x=>x.actor==='student0'&&x.effect?.kind==='hit').length,1);
  const issued=await Promise.all(Array.from({length:29},(_,i)=>raid('next','student'+(i+1),{code})));
  await Promise.all(issued.map((entry,i)=>raid('answer','student'+(i+1),{code,id:entry.room.me.question.id,choice:'甲'})));
  const after=(await raid('state','teacher')).room;
  assert.equal(after.hp,700);
  assert.equal(after.shield,0);
  /* 答錯：5 秒內不能答下一題；答錯人數越多，下一次魔王攻擊越痛；攻擊後歸零 */
  assert.equal(after.nextHit.extra,0);
  const wrongs=await Promise.all(Array.from({length:15},(_,i)=>raid('next','student'+(i+1),{code})));
  await Promise.all(wrongs.map((entry,i)=>{const mq=entry.room.me.question;return raid('answer','student'+(i+1),{code,id:mq.id,choice:mq.options.find(x=>x!=='甲')});}));
  const hurt=(await raid('state','student1')).room;
  assert.equal(hurt.me.feedback.correct,false);
  assert.equal(hurt.me.lockUntil,clock+5000);
  assert.equal(hurt.nextHit.wrong,15);
  assert.equal(hurt.nextHit.extra,Math.round(hurt.nextHit.base*15/30));
  await raid('next','student1',{code},409);
  clock+=5000;
  assert(( await raid('next','student1',{code})).room.me.question);
  const guardBefore=hurt.guard;
  clock+=30000;
  await rooms.get('318').alarm();
  const struck=(await raid('state','teacher')).room;
  assert.equal(guardBefore-struck.guard,hurt.nextHit.base+hurt.nextHit.extra);
  assert(struck.events.some(x=>x.message.includes('15 人答錯，加重 +'+hurt.nextHit.extra)));
  assert.equal(struck.nextHit.wrong,0);
  for(let i=0;i<4;i++){
    const next=await raid('next','student0',{code});
    await raid('answer','student0',{code,id:next.room.me.question.id,choice:'甲'});
  }
  clock=resumed.ends;
  await rooms.get('318').alarm();
  const final=(await raid('state','student0')).room;
  assert.equal(final.status,'lost');
  assert.equal(final.members[0].asked,5);
  assert.equal(final.members[1].asked,undefined);
  assert.equal((await api('me','student0')).save.data.dan,12);
  await rooms.get('318').alarm();
  assert.equal((await api('me','student0')).save.data.dan,12);
  clock=Date.parse('2026-12-07T10:00:00+08:00');
  assert.equal((await api('class/claim','student0',{})).awarded,true);
  assert.equal((await api('class/claim','student0',{})).awarded,false);
  assert.equal((await api('me','student0')).save.data.dan,15);
  /* 2026-12-16 討伐變順：作答不等資料庫、整批寫入、寫失敗會重試不重複、即時連線作答與推送 */
  {
    const data=new Map(),sent=[];let attached={id:'s1',name:'甲生',teacher:false,cls:'318'};
    const ws={deserializeAttachment:()=>attached,send:x=>sent.push(JSON.parse(x)),close(){}};
    const storage={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),setAlarm:async at=>data.set('alarm',at),deleteAlarm:async()=>data.delete('alarm')};
    const room=new XiyouRaid({storage,getWebSockets:()=>[ws]},env);
    const count=()=>sqlite.prepare("SELECT COUNT(*) AS n FROM xiyou_rank_answers WHERE user_id='s1'").get().n;
    const one=bank.map(x=>({text:x.題目,answer:'甲',options:['甲','乙','丙','丁'],originalOptions:null,explanation:'',key:x.題目}));
    const T={id:'t',name:'師',teacher:true,cls:'318'};
    const c=(await room.perform('create',T,{boss:'xiong',minutes:10,hp:9000},{title:'t',version:1,questions:one})).room.code;
    await room.perform('join',attached,{code:c});await room.perform('start',T,{code:c});
    assert.equal(data.get('room').bank,undefined);assert.equal(data.get('bank').questions.length,45);
    const say=async(requestId,action,input={})=>{await room.webSocketMessage(ws,JSON.stringify({requestId,action,input:{code:c,...input}}));return sent.findLast(x=>x.requestId===requestId);};
    const asked=await say('n1','next'),mq=asked.room.me.question;
    assert.equal(asked.type,'reply');assert(mq.id);
    const got=await say('a1','answer',{id:mq.id,choice:'甲'});
    assert.equal(got.room.me.feedback.correct,true);assert.equal(got.room.hp,8975);
    assert.equal(count(),0,'作答當下不等資料庫');
    assert.equal((await room.perform('answer',attached,{code:c,id:mq.id,choice:'甲',requestId:'a1'})).room.hp,8975,'改走另一條路重送不會重複扣血');
    assert((await say('x1','start')).error,'即時連線不能做老師操作');
    db.fail=true;clock+=2001;const err=console.error;console.error=()=>{};await room.alarm();console.error=err;db.fail=false;
    assert.equal(count(),0);assert.equal(data.get('room').outbox.length,1);
    clock+=5001;await room.alarm();await room.alarm();
    assert.equal(count(),1);assert.equal(data.get('room').outbox.length,0);
    /* 資料庫寫到一半又有人作答：新的那筆要留著等下一批 */
    const q2=(await say('n2','next')).room.me.question;await say('a2','answer',{id:q2.id,choice:'甲'});clock+=2001;
    const write=room.write.bind(room);room.write=async jobs=>{const q3=(await say('n3','next')).room.me.question;await say('a3','answer',{id:q3.id,choice:'甲'});return write(jobs);};
    await room.alarm();room.write=write;
    assert.equal(count(),2);assert.equal(data.get('room').outbox.length,1);
    clock+=2001;await room.alarm();assert.equal(count(),3);
    await new Promise(r=>setTimeout(r,20));
    sent.length=0;await room.perform('pause',T,{code:c});room.pushedAt=0;await new Promise(r=>setTimeout(r,400));
    assert.equal(sent.at(-1)?.type,'state');assert.equal(sent.at(-1).room.status,'paused');
    clearTimeout(room.pushTimer);
    /* 2026-12-22 暫停超過 60 分鐘自動結束，不發獎 */
    assert.equal(data.get('alarm'),clock+3600000);const before=data.get('room').outbox.length;
    clock+=3599999;await room.alarm();assert.equal(data.get('room').status,'paused');
    clock+=1;await room.alarm();assert.equal(data.get('room').status,'cancelled');assert.equal(data.get('room').outbox.length,before);
    clearTimeout(room.pushTimer);
  }
  console.log('班級權限、排行榜去重、30 人並發、暫停、重連、結算與獎勵、答錯加重與 5 秒冷卻驗證通過');
}finally{Date.now=now;}
