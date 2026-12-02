// 正式驗證僅在使用者已同意發布與測試後執行。臨時資料於 finally 精確清理，不輸出憑證。
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {randomBytes}=require('node:crypto');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xiyou-ai-live-'));
const sqlFile=path.join(temp,'query.sql');
const wrangler=process.env.XIYOU_WRANGLER;
if(!wrangler)throw Error('缺少部署工具路徑');
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
function query(sql){
  fs.writeFileSync(sqlFile,sql);
  // --file 走批次匯入流程，不保留 SELECT 結果；execFile 直接傳參數，不經 shell 插值。
  const out=execFileSync(process.execPath,[wrangler,'d1','execute','chinese-raid-db','--remote','--command',sql,'--json'],{encoding:'utf8',windowsHide:true,maxBuffer:2e6});
  return JSON.parse(out);
}
(async()=>{
  const {sha,hashPassword}=await import(pathToFileURL(path.resolve('server/auth.js')).href);
  const id='zztest-xiyou-ai-'+randomBytes(5).toString('hex'),cls=id,token=randomBytes(32).toString('hex');
  const passwordHash=await hashPassword(randomBytes(24).toString('hex'));
  const health=await fetch('https://xiyou-81.piliwu.workers.dev/api/health');
  // 測試電腦可能與遠端時鐘不同；臨時憑證依正式站時間建立。
  const serverNow=Math.max(Date.now(),Date.parse(health.headers.get('date'))||0);
  const q={question:'「逆水行舟，不進則退」的意思是什麼？（驗證題 '+randomBytes(4).toString('hex')+'）',answer:'不持續努力就可能退步',options:['不持續努力就可能退步','休息越久進步越快','凡事順其自然就好','划船一定會失敗'],explanation:'逆流划船需要持續用力，比喻學習或做事必須持續努力，停止努力就可能退步。'};
  const cacheKey='xiyou:explain:v1:'+await sha(JSON.stringify(q));
  const before=query('SELECT COUNT(*) AS total FROM users;')[0].results;
  let report={};
  try{
    const bank=JSON.stringify({題目:[{難度:'進階',題目:q.question,答案:q.answer,錯誤選項:q.options.slice(1),解析:q.explanation}]});
    query(`INSERT INTO users(id,username,display_name,class_name,role,password,must_change,created_at) VALUES(${[id,id,'AI 功能臨時驗證',cls,'student',passwordHash,0,Date.now()].map(quote).join(',')});
INSERT INTO sessions(token_hash,user_id,expires) VALUES(${[await sha(token),id,serverNow+300000].map(quote).join(',')});
INSERT INTO xiyou_banks(class_name,title,data,updated_at,updated_by) VALUES(${[cls,'AI 功能驗證題庫',bank,Date.now(),id].map(quote).join(',')});`);
    const call=()=>fetch('https://xiyou-81.piliwu.workers.dev/api/ai/explain',{method:'POST',headers:{'Content-Type':'application/json',Cookie:'xiyou81_session='+token},body:JSON.stringify({question:q.question,answer:q.answer,options:q.options}),signal:AbortSignal.timeout(55000)});
    const a=await call(),first=await a.json();
    report={firstStatus:a.status,firstCached:first.cached,answer:first.text,error:first.error};
    if(a.ok){
      const b=await call(),second=await b.json();
      report.secondStatus=b.status;report.secondCached=second.cached;report.sameText=first.text===second.text;
      report.usage=query(`SELECT count FROM ai_usage WHERE user_id=${quote(id)};`)[0].results;
    }
  }catch(e){report.testError=e.status?'HTTP '+e.status:'正式驗證未完成；詳細憑證不輸出';process.exitCode=1}
  finally{
    query(`DELETE FROM ai_cache WHERE key=${quote(cacheKey)};
DELETE FROM ai_usage WHERE user_id=${quote(id)};
DELETE FROM sessions WHERE user_id=${quote(id)};
DELETE FROM xiyou_progress WHERE user_id=${quote(id)};
DELETE FROM xiyou_banks WHERE class_name=${quote(cls)};
DELETE FROM users WHERE id=${quote(id)};`);
    report.before=before;
    report.after=query(`SELECT COUNT(*) AS total,SUM(CASE WHEN id=${quote(id)} THEN 1 ELSE 0 END) AS ownTestAccounts,SUM(CASE WHEN username LIKE 'zztest-%' THEN 1 ELSE 0 END) AS allTestAccounts FROM users;`)[0].results;
    report.cleanup=query(`SELECT (SELECT COUNT(*) FROM ai_cache WHERE key=${quote(cacheKey)}) AS cache,(SELECT COUNT(*) FROM ai_usage WHERE user_id=${quote(id)}) AS usage,(SELECT COUNT(*) FROM xiyou_banks WHERE class_name=${quote(cls)}) AS bank,(SELECT COUNT(*) FROM sessions WHERE user_id=${quote(id)}) AS sessions;`)[0].results;
    fs.rmSync(sqlFile,{force:true});fs.rmdirSync(temp);
  }
  fs.mkdirSync('outputs',{recursive:true});fs.writeFileSync('outputs/ai_tutor_live.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(report.firstStatus!==200||report.secondCached!==true)process.exitCode=1;
})().catch(()=>{console.error('正式驗證未完成，請檢查臨時測試資料是否已清除。');process.exitCode=1});
