// Plays the game through in a real browser, room by room.
//   npm test                 every room
//   npm test -- yard gap     only those rooms
// Screenshots go to tests/output. Rooms run three at a time: more than that starves
// software rendering, and the scripted player starts to mistime its jumps.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const ROOT=path.join(__dirname,'..'),OUT=path.join(__dirname,'output'),only=process.argv.slice(2);
fs.mkdirSync(OUT,{recursive:true});
let passed=0,failed=0;
const print=console.log.bind(console);
console.log=(first,...rest)=>{const bad=/FAIL|CRASH|ERR/.test([first,...rest].join(' '));if(/^ok/.test(first))passed++;else if(bad)failed++;print(first,...rest)};
(async()=>{// every page gets its own browser: pages that share one also share its software renderer, and slow each other down
const open=new Map();
const mk=async(n,vp={width:480,height:320})=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--ignore-gpu-blocklist']});open.set(n,[...(open.get(n)||[]),b]);const p=await b.newPage({viewport:vp});p.on('pageerror',e=>console.log(n,'ERR',e.message,(e.stack||'').split('\n')[1]));
await p.route('**/three.min.js',r=>r.fulfill({path:require.resolve('three/build/three.min.js'),contentType:'text/javascript'}));await p.route('**/fonts.g*/**',r=>r.abort());await p.goto('file://'+ROOT+'/index.html');await p.waitForTimeout(300);return p};
const until=async(p,n,ks,f,s,ms=12000,want=true)=>{for(const k of ks)await p.keyboard.down(k);let ok=true;try{await p.waitForFunction(f,null,{timeout:ms,polling:50})}catch{ok=false}for(const k of ks)await p.keyboard.up(k);
 console.log(ok===want?'ok  ':'FAIL',n,s,ok===want?'':JSON.stringify(await p.evaluate(()=>({p:__game.P.p.toArray(),S:__game.S,note:note.textContent}))));return ok};
const T={
async cell(){const p=await mk('cell');await p.click('#go');await until(p,'cell',['d'],()=>__game.P.p.x>4.1,'reach log');await until(p,'cell',['d',' '],()=>__game.P.p.x>5.6,'jump log');
 await until(p,'cell',['d'],()=>__game.S.un.eye,'door unlocks eyes');await p.keyboard.press('2');await p.keyboard.press('q');console.log(await p.evaluate(()=>__game.S.view===0&&__game.S.world===0)?'ok   cell locked abilities stay locked':'FAIL locks');
 await p.keyboard.press('3');await p.waitForTimeout(1200);await p.evaluate(()=>{const g=__game.P;g.yaw=Math.atan2(g.p.x-7,-(2.9-g.p.z)*1)+0;g.yaw=Math.atan2(-(7-g.p.x),-(2.9-g.p.z))});
 await until(p,'cell',['w'],()=>!act.hidden&&/key/.test(act.textContent),'key reachable');await p.keyboard.press('e');await p.waitForTimeout(450);await p.screenshot({path:OUT+'/k0.png'});console.log(await p.evaluate(()=>__game.S.view===1&&__game.S.un.iso&&!v1.hidden)?'ok   cell key switches to iso':'FAIL auto iso');await p.waitForTimeout(1300);await p.setViewportSize({width:900,height:560});await p.waitForTimeout(500);await p.screenshot({path:OUT+'/k1.png'});
 await until(p,'cell',['w','d'],()=>__game.P.p.z<.3,'line up with door');await until(p,'cell',['s','d'],()=>__game.S.room===1,'leave cell in iso')},
async guards(){const p=await mk('guards');await p.evaluate(()=>__game.load(1));console.log(await p.evaluate(()=>__game.S.view===1)?'ok   guards start in iso':'FAIL');await p.keyboard.press('1');await until(p,'guards',['d'],()=>/single plane/.test(note.textContent),'caught in side');await until(p,'guards',['d'],()=>__game.P.p.x>17,'side view cannot pass',9000,false);
 await p.keyboard.press('2');await p.waitForTimeout(800);
 // bot: walk along +x (iso = d+s), first along z=-3 lane, then wait for gaps
 await until(p,'guards',['w','d'],()=>__game.P.p.z<-2.6,'to back lane');await until(p,'guards',['s','d'],()=>__game.P.p.x>18.3,'round guard 1');
 await until(p,'guards',[],()=>{const g=__game.GUARDS[1].n.position;return g.z>-1&&g.z<1&&__game.GUARDS[1].n.rotation.y===0},'wait');await until(p,'guards',['s','d'],()=>__game.P.p.x>21.4,'past guard 2');
 await until(p,'guards',[],()=>{const g=__game.GUARDS[2].n.position;return g.z>-1&&g.z<1&&__game.GUARDS[2].n.rotation.y===0},'wait');await until(p,'guards',['s','d'],()=>__game.P.p.x>25,'past guard 3');
 await until(p,'guards',['a','s'],()=>Math.abs(__game.P.p.z)<.4,'to doorway');await until(p,'guards',['s','d'],()=>__game.S.room===2,'leave guards')},
async pit(){const p=await mk('pit');await p.evaluate(()=>__game.load(2));await p.keyboard.press('2');await p.waitForTimeout(700);await p.evaluate(()=>{__game.P.p.set(32,0,-3.8)});await p.keyboard.down('a');await p.keyboard.down('s');await p.keyboard.press(' ');await p.waitForTimeout(2500);await p.keyboard.up('a');await p.keyboard.up('s');console.log(await p.evaluate(()=>__game.P.p.x<30)?'ok   pit iso jump falls':'FAIL iso jump');
 await p.keyboard.press('1');await p.waitForTimeout(800);
 for(const e of [28.9,32.9,36.7,39.5]){await p.evaluate(()=>0);await until(p,'pit',['d'],`__game.P.p.x>${e-.25}`,'edge '+e);await p.keyboard.down('d');await p.keyboard.down(' ');await p.waitForTimeout(700);await p.keyboard.up(' ');await p.keyboard.up('d')}
 await until(p,'pit',['d'],()=>__game.S.room===3,'leave pit');await until(p,'walls',['d'],()=>__game.S.un.who,'wall unlocks witness');await p.waitForTimeout(100);await until(p,'walls',['d'],()=>__game.P.p.x>48.5,'bard wall solid',2500,false);
 await p.keyboard.press('q');await until(p,'walls',['d'],()=>__game.P.p.x>49,'watchman passes');await until(p,'walls',['d'],()=>__game.P.p.x>52.5,'shutter solid',3000,false);await p.keyboard.press('q');await until(p,'walls',['d'],()=>__game.S.un.fut,'third barrier unlocks Sentinel');await until(p,'walls',['d'],()=>__game.S.room===4,'bard blocked',1500,false);await p.keyboard.press('q');await until(p,'walls',['d'],()=>__game.S.room===4,'watchman blocked',1500,false);await p.keyboard.press('q');await until(p,'walls',['d'],()=>__game.S.room===4&&__game.S.world===2,'Sentinel passes to yard')},
async breath(){const p=await mk('breath',{width:760,height:480});await p.evaluate(()=>{__game.load(5,{view:1});__game.P.p.set(73.6,0,0)});
 const g=await p.evaluate(()=>new Promise(res=>{const o=[];let last=null,t0=0;const T0=performance.now(),f=()=>{const l=__game.lane,k=l.hot+(l.burning?'B':'w'),n=performance.now();if(k!==last){if(last)o.push([last,Math.round(n-t0)]);last=k;t0=n}n-T0<14000?requestAnimationFrame(f):res(o)};f()}));
 const seq=g.slice(1).map(x=>x[0]).join(' ');console.log(/0w 0B 1w 1B 2w 2B 1w 1B/.test(seq+' '+seq)||/1w 1B 2w 2B 1w 1B 0w 0B/.test(seq)?'ok  ':'FAIL','breath order',seq);const w=g.slice(1).filter(x=>x[0][1]==='w').map(x=>x[1]);console.log(Math.min(...w)>950?'ok  ':'FAIL','breath every burn is warned',w.join());
 for(const [n,c] of [['x0','l.warn>.45&&l.warn<.7&&!l.burning&&l.hot===1'],['x1','l.burning&&l.hot===1'],['x2','l.warn>.45&&!l.burning&&l.hot===2']]){await p.waitForFunction(`(()=>{const l=__game.lane;return ${c}})()`,null,{polling:16});await p.screenshot({path:OUT+'/'+n+'.png'})}},
async gap(){const p=await mk('gap');const at=(x,o)=>p.evaluate(([x,o])=>{__game.load(4,o);__game.P.p.set(x,0,0)},[x,o]),X=()=>p.evaluate(()=>__game.P.p.x),say=(c,s,e)=>console.log(c?'ok  ':'FAIL','gap',s,c?'':JSON.stringify(e));
 const un={eye:true,iso:true,who:true,fut:true,blink:false};
 for(const w of [0,1,2]){await at(58,{world:w,view:0,un});await p.keyboard.down('d');await p.waitForFunction(()=>__game.P.p.x>59.8,null,{polling:16,timeout:6000}).catch(()=>{});await p.keyboard.down(' ');await p.waitForFunction(()=>__game.P.p.y<-1,null,{polling:16,timeout:4000}).catch(()=>{});const x=await X();await p.keyboard.up(' ');await p.keyboard.up('d');say(x<65,'cannot jump it, world '+w,x)}
 for(const w of [0,1]){await at(59.6,{world:w,un:{...un,blink:true}});await p.keyboard.press('f');await p.waitForTimeout(250);const x=await X();say(x<60,'no blink for person '+w,x)}
 for(const v of [0,1,2]){await at(59.6,{world:2,view:v,un:{...un,blink:true}});await p.evaluate(()=>{__game.P.face=Math.PI/2;__game.P.yaw=-Math.PI/2});await p.waitForTimeout(150);if(v<2)await p.screenshot({path:OUT+'/b'+v+'.png'});await p.keyboard.press('f');await p.waitForTimeout(80);if(v===0)await p.screenshot({path:OUT+'/b2.png'});await p.waitForTimeout(250);const e=await p.evaluate(()=>[__game.P.p.x,__game.P.p.y,__game.S.room]);say(e[0]>66&&e[1]>-.1&&e[2]===5,'robot blinks across, view '+v,e)}
 await p.waitForTimeout(700);
 for(const [x,step] of [[88.5,0],[89.7,1]]){await p.evaluate(([x,step])=>{__game.load(5,{world:2,step});__game.P.p.set(x,0,0)},[x,step]);await p.waitForTimeout(700);await p.keyboard.press('f');await p.waitForTimeout(300);const y=await X();say(y<=90,'cannot skip the dragon, step '+step,y)}
 await at(57.5,{world:2,un:{...un,blink:true}});await p.evaluate(()=>{__game.P.face=-Math.PI/2;__game.P.p.set(5.6,0,0)});await p.waitForTimeout(700);await p.keyboard.press('f');await p.waitForTimeout(250);const z=await X();say(z>5,'cannot blink through the log',z)},
async seen(){const p=await mk('seen');for(const [n,v,step,x] of [['side awake',0,0,78],['iso awake',1,0,82],['iso asleep',1,1,82],['side turned',0,2,89],['on its back',0,2,95]]){
 await p.evaluate(([v,step,x])=>{__game.load(5,{view:v,step});__game.P.p.set(x,0,x>91?-14:-3.3);__game.P.stun=99},[v,step,x]);await p.waitForTimeout(1500);
 const o=await p.evaluate(()=>{const g=__game,w=g.D.position.clone();g.D.getWorldPosition(w);const c=w.clone().project(g.cam),j=w.clone();g.J.getWorldPosition(j);return{x:w.x,z:w.z,jx:j.x,sx:c.x,sy:c.y}});
 console.log(o.x===95&&o.jx===95&&o.z===-14&&Math.abs(o.sx)<1&&Math.abs(o.sy)<1?'ok  ':'FAIL','seen',n,JSON.stringify(o))}},
async yard(){const p=await mk('yard');await p.click('#skip');await until(p,'yard',['d'],()=>__game.P.p.x>82,'fire stops side view',9000,false);
 await p.keyboard.press('2');await p.waitForTimeout(700);
 // bot runs in-page: steer to a lane that is neither hot nor next
 const bot=f=>p.evaluate(tx=>new Promise(res=>{const t0=performance.now(),K=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:k}));const id=setInterval(()=>{const g=__game,q=g.P.p,my=[0,1,2].reduce((m,i)=>Math.abs(g.LANE[i]-q.z)<Math.abs(g.LANE[m]-q.z)?i:m,0),safe=my!==g.lane.hot?my:my===1?(g.lane.next===0?2:0):1;const near=q.x>tx-1.2&&(g.lane.hot===2||g.lane.hot===1&&g.lane.next===2);const dz=(near?-3.3:g.LANE[safe])-q.z,dx=tx-q.x;
  const wx=Math.abs(dz)>.8&&!near?0:Math.sign(dx)*(Math.abs(dx)>.2),wz=Math.sign(dz)*(Math.abs(dz)>.2);K('KeyD',wx-wz>0);K('KeyA',wx-wz<0);K('KeyS',wx+wz>0);K('KeyW',wx+wz<0);
  const done=!act.hidden;if(done||performance.now()-t0>25000){clearInterval(id);['KeyA','KeyS','KeyD','KeyW'].forEach(k=>K(k,0));res(done)}},16)}),f);
 console.log(await bot(81.6)?'ok   yard bell reached by dodging':'FAIL bell');await p.keyboard.press('e');await p.waitForTimeout(300);console.log(await p.evaluate(()=>__game.S.step)===1?'ok   yard asleep':'FAIL asleep '+JSON.stringify(await p.evaluate(()=>({S:__game.S,p:__game.P.p}))));
 await until(p,'yard',['s','d'],()=>__game.P.p.x>86.7,'walk behind stone');await p.keyboard.press('3');await p.waitForTimeout(1000);await p.evaluate(()=>{const q=__game.P.p;__game.P.yaw=Math.atan2(-(87-q.x),-(-1.5-q.z))});await until(p,'yard',['w'],()=>!act.hidden,'face visible');await p.keyboard.press('q');await p.waitForTimeout(200);await p.keyboard.press('e');
 await until(p,'yard',[],()=>__game.turned,'arm turns');await p.keyboard.press('1');await p.waitForTimeout(900);const x=await p.evaluate(()=>__game.P.p.x);if(x<87)console.log('note: left of stone',x);
 await until(p,'yard',['d'],()=>__game.S.step===3,'cross');await until(p,'yard',['d'],()=>__game.S.won,'watchman gate shut',2000,false);await p.keyboard.press('q');await until(p,'yard',['d'],()=>__game.S.won,'win as robot')}};
const todo=Object.keys(T).filter(k=>!only.length||only.includes(k));
if(!todo.length){print('No such room. Choose from: '+Object.keys(T).join(', '));process.exit(1)}
const worker=async()=>{for(let k;k=todo.shift();)await T[k]().catch(e=>console.log(k,'CRASH',e.message.slice(0,200))).finally(()=>Promise.all((open.get(k)||[]).map(b=>b.close())))};
await Promise.all([worker(),worker(),worker()]);
print(`\n${passed} passed, ${failed} failed`);process.exit(failed?1:0)})()
