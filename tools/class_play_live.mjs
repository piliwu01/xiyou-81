// 正式站上線驗證。只使用隨機 zztest 班級與帳號，結束後刪除測試資料。
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const wrangler=process.argv[2];
assert(wrangler,'請指定 Wrangler 的 bin/wrangler.js');
const base='https://xiyou-81.piliwu.workers.dev';
const id=randomBytes(6).toString('hex'),cls='zztest-'+id;
const teacher=cls+'-t',student=cls+'-s';
const teacherToken=randomBytes(32).toString('hex'),studentToken=randomBytes(32).toString('hex');
const hash=text=>createHash('sha256').update(text).digest('hex');
const fixture=mkdtempSync(join(tmpdir(),'xiyou-live-'));
const file=join(fixture,'fixture.sql');
function d1(args){
  const output=execFileSync(process.execPath,[wrangler,'d1','execute','chinese-raid-db','--remote','--yes','--json',...args],
    {encoding:'utf8',windowsHide:true,timeout:55000,stdio:['ignore','pipe','pipe']});
  if(!args.includes('--file'))return JSON.parse(output);
}
async function api(path,token,data,expected=200){
  const response=await fetch(base+'/api/'+path,{method:data?'POST':'GET',
    headers:{cookie:'xiyou81_session='+token,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)});
  const result=await response.json();
  assert.equal(response.status,expected,result.error||path);
  return result;
}
const raid=(action,token,input,expected)=>api('class/raid/'+action+(token===teacherToken?'?class='+cls:''),token,input,expected);
const question=JSON.stringify({題目:[{題目:'測試題，請選甲',答案:'甲',錯誤選項:['乙','丙','丁'],解析:'測試用解析'}]});
let code,prepared=false;
try{
  writeFileSync(file,`
    INSERT INTO users(id,username,display_name,class_name,role,password,must_change,created_at)
    VALUES('${teacher}','${teacher}','測試老師','','teacher','unused',0,unixepoch()*1000),
      ('${student}','${student}','測試學生','${cls}','student','unused',0,unixepoch()*1000);
    INSERT INTO sessions(token_hash,user_id,expires) VALUES
      ('${hash(teacherToken)}','${teacher}',(unixepoch()+900)*1000),
      ('${hash(studentToken)}','${student}',(unixepoch()+900)*1000);
    INSERT INTO xiyou_banks(class_name,title,data,updated_at,updated_by)
    VALUES('${cls}','正式站測試題庫','${question}',unixepoch()*1000,'${teacher}');
  `);
  prepared=true;
  d1(['--file',file]);
  assert.equal((await api('me',studentToken)).user.className,cls);
  assert.equal((await api('class/capture',studentToken)).total,32);
  assert.equal((await api('class/hero',studentToken)).boards.weekCorrect.top.length,0);
  code=(await raid('create',teacherToken,{boss:'xiong',minutes:3})).room.code;
  await raid('join',studentToken,{code});
  await raid('role',studentToken,{code,role:'bl'});
  await raid('start',teacherToken,{code});
  const {room:{me:{question:issued}}}=await raid('next',studentToken,{code});
  assert.equal(Object.hasOwn(issued,'answer'),false);
  const after=await raid('answer',studentToken,{code,id:issued.id,choice:'甲'});
  assert.equal(after.room.hp,575);
  assert.equal((await raid('state',teacherToken)).room.hp,575);
  /* 2026-12-16 即時連線作答與推送 */
  {
    const ws=new WebSocket(base.replace('https','wss')+'/api/class/raid/socket',{headers:{cookie:'xiyou81_session='+studentToken,origin:base}});
    const waits=new Map(),lat=[];let states=0,n=0;
    ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.type==='state')states++;else waits.get(d.requestId)?.(d);};
    await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=()=>no(new Error('即時連線失敗'));});
    const say=(action,input={})=>new Promise((ok,no)=>{const requestId='live-'+n++,t=performance.now();setTimeout(()=>no(new Error('即時連線沒回應')),8000).unref();
      waits.set(requestId,d=>{lat.push(Math.round(performance.now()-t));d.error?no(new Error(d.error)):ok(d.room);});
      ws.send(JSON.stringify({action,requestId,input:{code,...input}}));});
    for(let i=0;i<5;i++){const q=(await say('next')).me.question;assert.equal((await say('answer',{id:q.id,choice:'甲'})).me.feedback.correct,true);}
    await new Promise(r=>setTimeout(r,800));ws.close();
    assert(states>1);console.log('即時連線回應毫秒：'+lat.join(', ')+'；推送 '+states+' 次');
    const t=performance.now();await raid('state',studentToken);console.log('一般網路請求：'+Math.round(performance.now()-t)+' 毫秒');
  }
  await raid('end',teacherToken,{code});
  code=null;
  assert.equal((await api('class/hero',studentToken)).boards.weekCorrect.mine.right,1);
  console.log('正式站登入權限、兩個榜單、開房、作答、扣血及計分驗證通過');
}finally{
  try{
    if(code)await raid('end',teacherToken,{code}).catch(()=>{});
    if(prepared){
      const ids="'"+teacher+"','"+student+"'";
      d1(['--command',`DELETE FROM xiyou_rank_answers WHERE user_id IN (${ids});
        DELETE FROM xiyou_class_awards WHERE user_id IN (${ids});
        DELETE FROM xiyou_progress WHERE user_id IN (${ids});
        DELETE FROM xiyou_banks WHERE class_name='${cls}';
        DELETE FROM sessions WHERE user_id IN (${ids});
        DELETE FROM users WHERE id IN (${ids});`]);
      const rows=d1(['--command',`SELECT
        (SELECT count(*) FROM users WHERE username LIKE 'zztest-%') AS test_users,
        (SELECT count(*) FROM users) AS all_users,
        (SELECT count(*) FROM xiyou_banks WHERE class_name='${cls}') AS test_banks,
        (SELECT count(*) FROM xiyou_rank_answers WHERE user_id IN (${ids})) AS test_answers,
        (SELECT count(*) FROM xiyou_class_awards WHERE user_id IN (${ids})) AS test_awards,
        (SELECT count(*) FROM sessions WHERE user_id IN (${ids})) AS test_sessions`])[0].results[0];
      console.log(JSON.stringify(rows));
      assert.equal(rows.test_banks+rows.test_answers+rows.test_awards+rows.test_sessions,0);
    }
  }finally{
    unlinkSync(file);rmdirSync(fixture);
  }
}
