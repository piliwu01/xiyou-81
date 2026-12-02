import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../server/worker.js';
import {XiyouRaid} from '../server/class-raid.js';
import {sha} from '../server/auth.js';

const sqlite=new DatabaseSync(':memory:');
for(const file of ['tools/local-auth-tables.sql','migrations/0001_xiyou.sql','migrations/0002_class_play.sql'])sqlite.exec(readFileSync(file,'utf8'));
const db={prepare(sql){
  const built=sqlite.prepare(sql);
  const bind=(...params)=>({
    first:async()=>built.get(...params),
    all:async()=>({results:built.all(...params)}),
    run:async()=>({meta:built.run(...params)})
  });
  return {bind,...bind()};
}};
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
const bank=Array.from({length:45},(_,i)=>({題目:'題目 '+i,答案:'甲',錯誤選項:['乙','丙','丁'],解析:'範例解析'}));
sqlite.prepare('INSERT INTO xiyou_banks VALUES(?,?,?,?,?)').run('318','測試題庫',JSON.stringify({題目:bank}),123,'teacher');
const cookie=(await import('../server/auth.js')).cookie('student0',origin);
const cookieName=cookie.split('=')[0];
async function api(path,id,input,expected=200){
  const req=new Request(origin+'/api/'+path,{method:input===undefined?'GET':'POST',
    headers:{cookie:cookieName+'='+(tokens.get(id)||''),'Content-Type':'application/json'},body:input===undefined?undefined:JSON.stringify(input)});
  const response=await worker.fetch(req,env);
  const data=await response.json();
  assert.equal(response.status,expected,JSON.stringify(data));
  return data;
}
const raid=(action,id,input,expected)=>api('class/raid/'+action+(id==='teacher'||id==='other'?'?class=318':''),id,input,expected);
try{
  await api('class/hero','',undefined,401);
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
  assert.equal((await raid('state','teacher')).room.me,null);
  const paused=(await raid('pause','teacher',{code})).room;
  clock+=60000;
  await raid('answer','student0',{code,id:q.id,choice:'甲'},409);
  const resumed=(await raid('resume','teacher',{code})).room;
  assert.equal(resumed.ends-paused.ends,60000);
  assert.equal((await raid('state','student0')).room.me.question.deadline-q.deadline,60000);
  const first=await raid('answer','student0',{code,id:q.id,choice:'甲'});
  assert.equal(first.room.hp,1975);
  const duplicate=await raid('answer','student0',{code,id:q.id,choice:'甲'});
  assert.equal(duplicate.room.hp,1975);
  const issued=await Promise.all(Array.from({length:29},(_,i)=>raid('next','student'+(i+1),{code})));
  await Promise.all(issued.map((entry,i)=>raid('answer','student'+(i+1),{code,id:entry.room.me.question.id,choice:'甲'})));
  const after=(await raid('state','teacher')).room;
  assert.equal(after.hp,700);
  assert.equal(after.shield,0);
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
  console.log('班級權限、排行榜去重、30 人並發、暫停、重連、結算與獎勵驗證通過');
}finally{Date.now=now;}
