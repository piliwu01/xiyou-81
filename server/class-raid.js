import {answerStatement,dayOf,raidBosses,reject,roles} from './class-play.js';
import {labeledOption,originalOptionOrder,reorderedExplanation} from '../src/question-order.mjs';

const live = room => ['waiting','active','paused'].includes(room?.status);
const shuffle = values => {
  const copy=[...values];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
};
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
const events = (room,message,actor=null,detail=null) => {
  room.sequence++;
  room.events.push({id:room.sequence,message,actor,...detail});
  if(room.events.length>35)room.events.shift();
};
function endRoom(room,status,now){
  room.status=status;
  room.finished=now;
  if(status!=='cancelled'){
    for(const [id,m] of Object.entries(room.members)){
      if(m.asked>=5&&m.right>=1)room.outbox.push({award:true,id,roomId:room.id,day:dayOf(now),amount:status==='won'?5:2});
    }
  }
}
function settleQuestion(room,id,m,choice,now){
  const question=m.question,source=room.bank.questions[question.index];
  const correct=now<question.deadline&&source.answer===choice;
  m.question=null;
  const explanation=reorderedExplanation(source.explanation,source.originalOptions||originalOptionOrder(source.options),question.options);
  const answerLabel=labeledOption(source.answer,question.options.indexOf(source.answer));
  m.feedback={id:question.id,correct,answer:source.answer,answerLabel,explanation,text:source.text};
  m.asked++;
  room.outbox.push({id,cls:room.cls,day:dayOf(now),key:source.key,version:room.bank.version,correct});
  if(!correct){
    room.wrong[question.index]=(room.wrong[question.index]||0)+1;
    /* 2026-12-04 使用者：答錯的人越多，下一次魔王攻擊越痛；答錯要等 5 秒才能答下一題（避免亂猜連點）。超時不算答錯的人、也不鎖。 */
    if(choice!=null){room.wrongNow??=[];if(!room.wrongNow.includes(id))room.wrongNow.push(id);m.lockUntil=now+5000;}
    return;
  }
  m.right++; m.energy=Math.min(4,m.energy+1);
  const damage=Math.min(room.hp,(room.breakUntil>now?50:25)+(m.boost?40:0));
  m.boost=false; m.damage+=damage; room.hp-=damage;
  const effect={kind:'hit',amount:damage,shield:0};
  events(room,m.name+' 造成 '+damage+' 點傷害',id,{effect});
  effect.shield=chip(room,m,1,now);
  if(room.hp===0){endRoom(room,'won',now);return;}
  if(room.warning){
    if(!room.combo.includes(id))room.combo.push(id);
    if(room.combo.length>=Math.max(2,Math.ceil(room.players/4))){
      room.warning=false;room.interrupted=true;events(room,'師兄弟合擊！大招已打斷',null,{effect:{kind:'interrupt'}});
    }
  }
}
function chip(room,m,amount,now){
  const damage=Math.min(room.shield,amount);
  m.chip+=damage;
  room.shield-=damage;
  if(damage&&room.shield===0){
    room.breakUntil=now+8000;events(room,'妖氣盾破裂，8 秒內基本傷害加倍',null,{effect:{kind:'break'}});
  }
  return damage;
}
/* 下一次魔王攻擊：一般 10、大招 18；上次攻擊後答錯的人數占全班比例，就加重同樣比例（全班都答錯＝兩倍） */
function nextHit(room){
  const base=room.strike%3===0?18:10,wrong=(room.wrongNow||[]).length,players=Math.max(1,room.players||Object.keys(room.members).length);
  return {base,wrong,extra:Math.round(base*Math.min(1,wrong/players))};
}
const PAUSE_MAX=3600000; /* 暫停超過 60 分鐘自動結束，免得別的老師無法替這班開房 */
function advance(room,now){
  if(room.status==='paused'&&now>=room.pausedAt+PAUSE_MAX){endRoom(room,'cancelled',now);return true;}
  if(room.status==='waiting'&&now>=room.created+1800000){endRoom(room,'cancelled',now);return true;}
  if(room.status!=='active')return false;
  let changed=false;
  while(room.status==='active'){
    const expiring=Object.entries(room.members).filter(([,m])=>m.question).sort((a,b)=>a[1].question.deadline-b[1].question.deadline);
    const expiry=expiring[0]?.[1].question.deadline??Infinity;
    const warnAt=room.strike%3===0&&!room.warning&&!room.interrupted?room.attackAt-5000:Infinity;
    const at=Math.min(room.ends,room.attackAt,room.breakUntil||Infinity,expiry,warnAt);
    if(at>now)break;
    changed=true;
    if(at===room.ends){endRoom(room,'timeout',at);break;}
    if(at===room.attackAt){
      if(!room.interrupted){
        const {base,extra,wrong}=nextHit(room),total=base+extra;
        const reduced=room.protector?total/2:0;
        const damage=Math.min(room.guard,Math.round(total-reduced));
        if(room.protector)room.members[room.protector].protect+=Math.min(room.guard,total)-damage;
        room.guard-=damage;
        /* hit：學生手機與投影畫面用來播魔王出招演出（大招、傷害、這一輪答錯的人） */
        events(room,'魔王反擊'+(extra?'（'+wrong+' 人答錯，加重 +'+extra+'）':'')+'，唐僧護持 −'+damage,null,
          {hit:{at,damage,extra,big:base>10,guarded:!!room.protector,wrong:[...(room.wrongNow||[])]}});
        room.protector=null;
      }
      room.warning=false;room.interrupted=false;room.combo=[];room.wrongNow=[];
      room.attackAt+=30000;room.strike++;
      if(room.guard===0){endRoom(room,'lost',at);break;}
    }else if(at===warnAt){
      room.warning=true;events(room,raidBosses[room.boss].skill+'即將發動');
    }else if(at===room.breakUntil){
      room.breakUntil=0;room.shield=room.maxShield;
    }else{
      const [id,member]=expiring[0];
      settleQuestion(room,id,member,null,at);
    }
  }
  return changed;
}
function beginQuestion(room,m,now){
  if(m.question)return;
  if(!m.order||m.cursor>=m.order.length){
    m.order=shuffle(room.bank.questions.map((_,i)=>i));
    m.cursor=0;
  }
  const index=m.order[m.cursor++];
  m.feedback=null;
  m.question={index,id:crypto.randomUUID(),options:shuffle(room.bank.questions[index].options),deadline:now+30000};
}
function snapshot(room,context){
  if(!room||(!context.teacher&&!Object.hasOwn(room.members,context.id)))return {room:null};
  const entries=Object.entries(room.members);
  const m=room.members[context.id],q=m?.question;
  const view={code:room.code,created:room.created,revision:room.revision||0,status:room.status,boss:room.boss,bankTitle:room.bank.title,
    hp:room.hp,maxHp:room.maxHp,guard:room.guard,shield:room.shield,maxShield:room.maxShield,
    ends:room.ends||null,attackAt:live(room)?room.attackAt||null:null,warning:room.warning,combo:room.combo?.length||0,
    ...(live(room)&&room.status!=='waiting'?{nextHit:nextHit(room)}:{}),
    comboNeed:Math.max(2,Math.ceil((room.players||entries.length)/4)),pausedAt:room.pausedAt,
    serverNow:Date.now(),
    events:context.teacher?room.events:room.events.filter(e=>e.hit||!e.actor||e.actor===context.id), /* 學生只需要自己的與全隊的事件，少傳資料 */
   host:room.host===context.id,
    members:entries.map(([id,x])=>({id,name:x.name,role:x.role,
      ...(!live(room)?{damage:x.damage,heal:x.heal,protect:x.protect,chip:x.chip}:{}),
      ...(!live(room)&&(context.teacher||id===context.id)?{asked:x.asked,right:x.right}:{})})),
    me:m?{role:m.role,energy:m.energy,feedback:m.feedback,lockUntil:m.lockUntil||0,
      skillReady:m.energy>=4&&canSkill(room,m),
      question:q?{id:q.id,text:room.bank.questions[q.index].text,options:q.options,optionLabels:q.options.map(labeledOption),deadline:q.deadline}:null}:null};
  if(context.teacher&&!live(room))view.wrong=Object.entries(room.wrong).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([index,count])=>({text:room.bank.questions[index].text,count}));
  return {room:view};
}
const canSkill=(room,m)=>m.role==='wk'?!m.boost:m.role==='bj'?!room.protector:m.role==='ss'?room.guard<100:room.shield>0;

export class XiyouRaid {
  constructor(state,env){this.state=state;this.env=env;this.queue=Promise.resolve();}
  locked(callback){
    const result=this.queue.then(callback);
    this.queue=result.catch(()=>{});
    return result;
  }
  /* 2026-12-16 使用者：學生反應討伐有點卡。
     題庫另外存（每次作答不必整份重寫）；答題紀錄先留在房間，由 alarm 每 2 秒整批寫進 D1，
     寫的時候不佔用房間的排隊，全班不再等資料庫。寫入都是 INSERT OR IGNORE，重送不會重複計算。 */
  async load(){
    const room=await this.state.storage.get('room');
    if(room&&!room.bank)room.bank=this.bank??=await this.state.storage.get('bank');
    return room;
  }
  async put({bank,...room}){
    if(this.bank!==bank){await this.state.storage.put('bank',bank);this.bank=bank;}
    await this.state.storage.put('room',room);
  }
  async write(jobs){
    const db=this.env.DB;
    await db.batch(await Promise.all(jobs.map(job=>job.award
      ?db.prepare(`INSERT OR IGNORE INTO xiyou_class_awards
          SELECT ?, 'raid', ?, ?, ? WHERE
          (SELECT COUNT(*) FROM xiyou_class_awards WHERE user_id=? AND kind='raid' AND day=?)<3`)
          .bind(job.id,job.roomId,job.day,job.amount,job.id,job.day)
      :answerStatement(db,job))));
  }
  async save(room){
    room.revision=(room.revision||0)+1;
    if(room.outbox.length&&!room.flushAt)room.flushAt=Date.now()+2000;
    await this.put(room);
    /* 已經結束就沒有人在答題，直接寫完，回大廳馬上領得到妖丹 */
    if(!live(room)&&room.outbox.length){
      try{await this.write(room.outbox);room.outbox=[];room.flushAt=0;}
      catch(error){console.error('xiyou raid outbox',error.message);room.flushAt=Date.now()+5000;}
      await this.put(room);
    }
    await this.schedule(room);
    this.broadcast();
  }
  /* 直接把每個人的最新戰況推過去（最多每 0.3 秒一次），手機不必各自再來要一次 */
  broadcast(){
    if(this.pushTimer||!this.state.getWebSockets().length)return;
    this.pushTimer=setTimeout(()=>this.locked(async()=>{
      this.pushTimer=null;this.pushedAt=Date.now();
      const room=await this.load();
      for(const socket of this.state.getWebSockets())this.push(socket,room);
    }),Math.max(0,(this.pushedAt||0)+300-Date.now()));
  }
  push(socket,room){
    try{
      const context=socket.deserializeAttachment();
      socket.send(context?JSON.stringify({type:'state',...snapshot(room,context)}):'refresh');
    }catch{try{socket.close(1011);}catch{}}
  }
  async schedule(room){
    const times=[];
    if(room.outbox.length)times.push(room.flushAt||0);
    if(room.status==='waiting')times.push(room.created+1800000);
    if(room.status==='paused')times.push(room.pausedAt+PAUSE_MAX);
    if(room.status==='active'){
      times.push(room.ends,room.attackAt,room.breakUntil||Infinity,...Object.values(room.members).map(m=>m.question?.deadline||Infinity));
      if(room.strike%3===0&&!room.warning&&!room.interrupted)times.push(room.attackAt-5000);
    }
    if(!times.length){await this.state.storage.deleteAlarm();return;}
    await this.state.storage.setAlarm(Math.max(Date.now()+1,Math.min(...times)));
  }
  async alarm(){
    const due=await this.locked(async()=>{
      const room=await this.load();
      if(!room)return null;
      if(advance(room,Date.now()))await this.save(room);
      else await this.schedule(room);
      return room.outbox.length&&(room.flushAt||0)<=Date.now()?{id:room.id,jobs:[...room.outbox]}:null;
    });
    if(!due)return;
    let failed=false;
    try{await this.write(due.jobs);}catch(error){failed=true;console.error('xiyou raid outbox',error.message);}
    await this.locked(async()=>{
      const room=await this.load();
      if(room?.id!==due.id)return;
      if(!failed)room.outbox.splice(0,due.jobs.length);
      room.flushAt=room.outbox.length?Date.now()+(failed?5000:2000):0;
      await this.put(room);
      await this.schedule(room);
    });
  }
  /* 學生作答直接走已登入的即時連線，不必每次重查登入 */
  async webSocketMessage(socket,message){
    let data;try{data=message.length<=4000&&JSON.parse(message);}catch{}
    const context=socket.deserializeAttachment();
    if(!data||typeof data.requestId!=='string'||!context)return;
    let reply;
    try{
      if(context.teacher||!['role','next','answer','skill'].includes(data.action))reject('無效的討伐操作。',404);
      reply=await this.locked(()=>this.perform(data.action,context,{...data.input,requestId:data.requestId}));
    }catch(error){
      if(!error.status)console.error('xiyou raid',error.message);
      reply={error:error.status?error.message:'討伐服務暫時無法完成。'};
    }
    try{socket.send(JSON.stringify({type:'reply',requestId:data.requestId,...reply}));}catch{}
  }
  async fetch(req){
    try{return await this.locked(()=>this.handle(req));}
    catch(error){
      if(!error.status)console.error('xiyou raid',error.message);
      return Response.json({error:error.status?error.message:'討伐服務暫時無法完成。'},{status:error.status||500});
    }
  }
  async handle(req){
    const action=new URL(req.url).pathname.slice(1);
    if(action==='socket'){
      const room=await this.load();
      const context=JSON.parse(decodeURIComponent(req.headers.get('X-Player')));
      if(!room||!(context.teacher||Object.hasOwn(room.members,context.id)))reject('請先加入討伐。',403);
      const pair=new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment(context);
      this.push(pair[1],room);
      return new Response(null,{status:101,webSocket:pair[0]});
    }
    const {context,input,bank}=await req.json();
    return Response.json(await this.perform(action,context,input,bank),{headers:{'Cache-Control':'no-store'}});
  }
  async perform(action,context,input,bank){
    let room=await this.load();
    const now=Date.now();
    if(room&&advance(room,now))await this.save(room);
    if(action==='state')return snapshot(room,context);
    if(action==='create'){
      if(room?.outbox.length){
        await this.write(room.outbox);room.outbox=[];
      }
      if(live(room))reject('本班仍有一場討伐進行中。',409);
      const minutes=Number(input.minutes),custom=Number(input.hp||0);
      if(!Number.isInteger(minutes)||minutes<3||minutes>20||!Number.isInteger(custom)||custom<0||custom>100000||!Object.hasOwn(raidBosses,input.boss))reject('請確認魔王、討伐時間與血量。');
      room={id:crypto.randomUUID(),code:key(),cls:context.cls,host:context.id,created:now,status:'waiting',bank,boss:input.boss,
        minutes,custom,guard:100,hp:0,maxHp:0,shield:0,maxShield:0,members:{},events:[],sequence:0,outbox:[],wrong:{},requests:{}};
    }else{
      if(!room||input.code!==room.code)reject('房間碼不符，請確認班級與房號。',404);
      const id=context.id,m=Object.hasOwn(room.members,id)?room.members[id]:null;
      if(input.requestId&&room.requests?.[id]?.includes(input.requestId))return snapshot(room,context);
      if(action==='join'){
        if(!m){
          if(room.status!=='waiting')reject('討伐已開始。',409);
          if(Object.keys(room.members).length>=60)reject('房間已滿。',409);
          room.members[id]={name:context.name,role:'wk',energy:0,asked:0,right:0,damage:0,heal:0,protect:0,chip:0};
        }
      }else if(context.teacher){
        if(room.host!==id)reject('只有開房老師可以控制討伐。',403);
        if(action==='start'&&room.status==='waiting'){
          room.players=Object.keys(room.members).length;
          if(!room.players)reject('至少需要一位學生加入。');
          room.status='active';room.ends=now+room.minutes*60000;room.attackAt=now+30000;room.strike=1;
          room.maxHp=room.hp=room.custom||room.players*600;
          room.maxShield=room.shield=Math.min(15,Math.max(6,Math.ceil(room.players/4)));
          room.combo=[];events(room,'討伐開始');
        }else if(action==='pause'&&room.status==='active'){
          room.status='paused';room.pausedAt=now;
        }else if(action==='resume'&&room.status==='paused'){
          const delay=now-room.pausedAt;
          room.ends+=delay;room.attackAt+=delay;if(room.breakUntil)room.breakUntil+=delay;
          for(const player of Object.values(room.members)){if(player.question)player.question.deadline+=delay;if(player.lockUntil>room.pausedAt)player.lockUntil+=delay;}
          room.pausedAt=null;room.status='active';
        }else if(action==='end'&&live(room))endRoom(room,'cancelled',now);
        else reject('房間目前不能執行這項操作。',409);
      }else{
        if(!m)reject('請先加入討伐。',403);
        if(action==='role'&&room.status==='waiting'&&roles.includes(input.role))m.role=input.role;
        else if(action==='answer'&&m.feedback?.id===input.id)return snapshot(room,context);
        else if(room.status==='active'){
          if(action==='next'){
            if(m.lockUntil>now)reject('答錯了，請等 '+Math.ceil((m.lockUntil-now)/1000)+' 秒再答下一題。',409);
            beginQuestion(room,m,now);
          }
          else if(action==='answer'&&m.question&&m.question.id===input.id&&m.question.options.includes(input.choice))
            settleQuestion(room,id,m,input.choice,now);
          else if(action==='skill'&&m.energy>=4&&canSkill(room,m)){
            m.energy-=4;
            let effect;
            if(m.role==='wk'){m.boost=true;effect={kind:'boost'};}
            if(m.role==='bj'){room.protector=id;effect={kind:'protect'};}
            if(m.role==='ss'){const heal=Math.min(8,100-room.guard);room.guard+=heal;m.heal+=heal;effect={kind:'heal',amount:heal};}
            if(m.role==='bl')effect={kind:'shield',amount:chip(room,m,2,now)};
            events(room,m.name+' 發動技能',id,{effect});
          }else reject('目前無法執行這項操作。',409);
        }else reject('目前無法執行這項操作。',409);
      }
    }
    if(typeof input.requestId==='string'&&input.requestId.length<=48){
      room.requests??={};
      room.requests[context.id]=[...(room.requests[context.id]||[]).slice(-15),input.requestId];
    }
    await this.save(room);
    return snapshot(room,context);
  }
}
