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
const roadKit=p=>[(c,s,e)=>console.log(c?'ok  ':'FAIL','road',s,c?'':JSON.stringify(e)),()=>p.evaluate(()=>({s:__game.road.s,o:__game.road.o,S:__game.S,p:__game.P.p.toArray(),v:__game.P.v.length(),note:note.textContent}))];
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
 // jumps are timed inside the page, frame by frame, so a busy machine can't make the player late
 for(const e of [28.9,32.9,36.7,39.5]){const r=await p.evaluate(e=>new Promise(res=>{const K=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:k})),t0=performance.now();let up=false;K('KeyD',true);const f=()=>{const q=__game.P,late=performance.now()-t0>12000;if(!up&&q.p.x>e-.25&&q.ground){up=true;K('Space',true)}else if(up&&(q.ground&&q.p.x>e+.6||q.p.y<-1)||late){K('Space',false);K('KeyD',false);return res({x:q.p.x,y:q.p.y,late})}requestAnimationFrame(f)};f()}),e);console.log(!r.late&&r.y>-.1?'ok  ':'FAIL','pit jump from',e,JSON.stringify(r))}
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
 for(const v of [0,1,2]){await at(59.6,{world:2,view:v,un:{...un,blink:true}});await p.evaluate(()=>{__game.P.face=Math.PI/2;__game.P.yaw=-Math.PI/2});await p.waitForTimeout(150);if(v<2)await p.screenshot({path:OUT+'/b'+v+'.png'});await p.keyboard.press('f');await p.waitForTimeout(80);if(v===0)await p.screenshot({path:OUT+'/b2.png'});await p.waitForTimeout(250);const e=await p.evaluate(()=>[__game.P.p.x,__game.P.p.y,__game.S.room]);say(e[0]>66&&e[0]<71&&e[1]>-.1&&e[2]===4,'robot blinks across, view '+v,e)}
 await p.waitForTimeout(700);
 for(const [x,step] of [[88.5,0],[89.7,1]]){await p.evaluate(([x,step])=>{__game.load(5,{world:2,step});__game.P.p.set(x,0,0)},[x,step]);await p.waitForTimeout(700);await p.keyboard.press('f');await p.waitForTimeout(300);const y=await X();say(y<=90,'cannot skip the dragon, step '+step,y)}
 await at(57.5,{world:2,un:{...un,blink:true}});await p.evaluate(()=>{__game.P.face=-Math.PI/2;__game.P.p.set(5.6,0,0)});await p.waitForTimeout(700);await p.keyboard.press('f');await p.waitForTimeout(250);const z=await X();say(z>5,'cannot blink through the log',z)},
async road(){const p=await mk('road'),[say,st]=roadKit(p);
 // getting in: only with depth, and never in the bard's story
 await p.evaluate(()=>{__game.load(4,{view:0,world:1,un:{eye:true,iso:true,who:true,fut:true,blink:true}});__game.P.p.set(68.7,0,0)});await p.waitForTimeout(300);await p.keyboard.press('e');await p.waitForTimeout(600);let q=await st();say(!q.S.drive&&/in front/.test(q.note),'side view cannot get in',q);
 await until(p,'road',['d'],()=>__game.P.p.x>72,'cannot walk past the wreckage',2500,false);
 await p.evaluate(()=>{__game.P.p.set(68.7,0,-1);w0.click();v1.click()});await p.waitForTimeout(1100);await p.keyboard.press('e');await p.waitForTimeout(600);q=await st();say(!q.S.drive&&/horse/.test(q.note),'bard has no car',q);
 await p.keyboard.press('q');await p.waitForTimeout(800);await p.keyboard.press('e');await p.waitForFunction(()=>__game.S.drive,null,{timeout:3000}).catch(()=>{});await p.waitForTimeout(500);q=await st();say(q.S.drive&&q.S.view===1,'iso gets in',q);
 await p.keyboard.press('1');await p.evaluate(()=>w0.click());q=await st();say(q.S.view===1&&q.S.world===1&&await p.evaluate(()=>v0.hidden&&w0.hidden),'no side view or bard while driving',q);
 // hazards
 const run=async(w,s,ms)=>{await p.evaluate(([w,s])=>{__game.S.world=w;__game.road.s=s},[w,s]);await p.keyboard.down('w');let far=0;const t0=Date.now();while(Date.now()-t0<ms){far=Math.max(far,await p.evaluate(()=>__game.road.s));await p.waitForTimeout(30)}await p.keyboard.up('w');return far};
 let f=await run(1,240,6500);say(f<281,'hatchback cannot cross a gap',f);f=await run(2,240,5000);say(f>284,'hover car crosses it',f);f=await run(2,390,4500);say(f<410,'checkpoint stops the hover car',f);f=await run(1,390,4500);say(f>414,'hatchback drives through',f)},
async drive(){const p=await mk('drive'),[say,st]=roadKit(p);await p.click('#ride');
 // the whole road, swapping stories where it has to and views for the tunnel
 const r=await p.evaluate(()=>new Promise(res=>{const g=__game,R=g.road,t0=performance.now(),K=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:k}));g.S.world=1;R.s=131;  // past the opening, so the player keeps the wheel
  let back=0,last=0;const id=setInterval(()=>{const s=R.s,t=(performance.now()-t0)/1000;if(!g.S.drive||t>110){clearInterval(id);for(const k of ['KeyW','KeyS','KeyA','KeyD'])K(k,false);return res({t,s,back,room:g.S.room,drive:g.S.drive})}if(s<last-8)back++;last=s;
  const gap=R.GAPS.some(([a,b])=>s>a-20&&s<b+3),want=gap?2:1;if(g.S.world!==want)K('KeyQ',true);const tn=s>R.TUNNEL[0]-10&&s<R.TUNNEL[1];if((g.S.view===2)!==tn)K(tn?'Digit3':'Digit2',true);
  let lane=-.3;for(const c of R.TRAFFIC)if(c.s>s-4&&c.s-s<26)lane=c.o<0?2.6:-2.6;const a=R.at(s+9,lane).p,dx=a.x-g.P.p.x,dz=a.z-g.P.p.z;let e=Math.atan2(-dx,-dz)-g.P.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));K('KeyA',e>.05);K('KeyD',e<-.05);K('KeyW',true)},25)}));
 say(!r.drive&&r.back===0,'the road by hand, no falls',r);console.log('     drove it in '+r.t.toFixed(0)+' seconds');await p.waitForTimeout(600);q=await st();say(q.S.mkt&&q.S.world===0&&Math.abs(q.p[0]-403)<.5&&q.S.view===1,'arrives at the market, in the bard\'s story',q)},
async title(){const p=await mk('title',{width:900,height:560}),[say]=roadKit(p),st=()=>p.evaluate(()=>({card:__game.road.card,s:__game.road.s,o:__game.road.o,w:__game.S.world,v:__game.P.v.length(),t:document.documentElement.classList.contains('titled')}));
 await p.click('#ride');await p.keyboard.down('w');await p.waitForFunction(()=>__game.road.card>=0,null,{timeout:45000}).catch(()=>{});await p.keyboard.up('w');let q=await st();say(q.t&&q.s<215&&!await p.evaluate(()=>/remember it/.test(intro.textContent)),'title comes up a few seconds in',q);
 // nobody is touching the controls now
 await p.keyboard.press('q');await p.keyboard.press('3');await p.waitForFunction(()=>__game.road.card>1.5,null,{polling:16});const v=await p.evaluate(()=>__game.S.view);q=await st();await p.screenshot({path:OUT+'/title0.png'});say(q.w===1&&v===1,'controls are off',[q,v]);
 await p.waitForFunction(()=>__game.road.card>3.6,null,{polling:16});q=await st();await p.screenshot({path:OUT+'/title1.png'});say(q.w===2&&q.v>9,'the computer drives on, in the other story',q);
 await p.waitForFunction(()=>__game.road.card>7.2,null,{polling:16});q=await st();say(!q.t&&q.card>7,'title clears, computer keeps driving',q);
 const seen=await p.evaluate(()=>new Promise(res=>{const o=[];let low=9;const t0=performance.now(),f=()=>{const g=__game,k=g.S.world+'/'+g.S.view;if(g.S.drive&&o[o.length-1]!==k)o.push(k);if(g.S.drive&&g.road.falling)low=-1;g.S.mkt||performance.now()-t0>80000?res({o,low,m:g.S.mkt,w:g.S.world,v:g.S.view}):requestAnimationFrame(f)};f()}));
 const go=seen.o.join();say(seen.m&&seen.low>0&&seen.w===0&&seen.v===1&&go.includes('1/2')&&go.endsWith('2/1,1/1,2/1,1/1'),'crosses every gap, checkpoint and tunnel itself, then the market',seen);
 say(await p.evaluate(()=>note.textContent.length>5&&!document.getElementById('cut').classList.contains('on')),'fades up on the market');await p.waitForTimeout(7500);say(await p.evaluate(()=>note.hidden&&document.getElementById('say').classList.contains('gone')),'words clear themselves away');
 const p2=await mk('title');await p2.click('#ride');await p2.keyboard.down('w');await p2.waitForFunction(()=>__game.road.card>.5,null,{timeout:45000});await p2.keyboard.press(' ');await p2.waitForTimeout(900);say(await p2.evaluate(()=>__game.S.mkt),'can be skipped')},
async rain(){const p=await mk('rain'),[say]=roadKit(p);await p.click('#ride');await p.waitForTimeout(700);await p.screenshot({path:OUT+'/rain_iso.png'});
 const run=(s,world,ms)=>p.evaluate(([s,world,ms])=>new Promise(res=>{const g=__game,R=g.road;g.S.world=world;R.s=s;const t0=performance.now(),a=[];const f=()=>{g.P.v.set(0,0,0);const t=performance.now()-t0;if(t>ms*.4)a.push(R.wiper.a);if(t<ms)return requestAnimationFrame(f);
  // how much of the glass is wet, inside the wipers' sweep and out of it
  const c=(x,y,w,h)=>{const d=R.glass.getImageData(x,y,w,h).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>40;return n/(w*h)};res({min:Math.min(...a),max:Math.max(...a),wet:R.wiper.wet,swept:c(110,50,60,50),missed:c(0,0,250,14),rain:R.pour.visible})};f()}),[s,world,ms]);
 await p.keyboard.press('3');await p.waitForTimeout(1100);let r=await run(300,1,4500);await p.screenshot({path:OUT+'/rain_eyes.png'});say(r.rain&&r.max-r.min>1,'wipers sweep in the rain',r);say(r.missed>.05&&r.swept<r.missed*.6,'they clear the glass they cross',r);
 r=await run(500,1,4000);say(r.wet<.1&&r.max-r.min<.02,'dry in the tunnel, wipers at rest',r);r=await run(300,2,700);say(!r.rain,'no windscreen rain in the Sentinel\'s car',r)},
async handling(){const p=await mk('handling'),[say]=roadKit(p);await p.click('#ride');
 // full lock at speed, either car, shouldn't cost much pace; nor should leaning on a barrier
 for(const w of [1,2]){const r=await p.evaluate(w=>new Promise(res=>{const g=__game,K=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:k}));g.S.world=w;g.road.s=300;K('KeyW',true);let a=0,t0=performance.now(),st=0,min=99,y=0;const f=()=>{const t=(performance.now()-t0)/1000,v=g.P.v.length();if(st===0&&t>2){a=v;y=g.P.yaw;K('KeyA',true);st=1;t0=performance.now()}else if(st===1){min=Math.min(min,v);if(t>.4){K('KeyA',false);st=2}}else if(st===2&&t>1.6){K('KeyW',false);return res({top:a,min,end:v})}requestAnimationFrame(f)};f()}),w);say(r.min>r.top*.8&&r.end>r.top*.8,'keeps its speed through a hard turn and a scrape, world '+w,r)}
 // nobody steering, straight into traffic and the barriers: it must never get stuck
 const slow=await p.evaluate(()=>new Promise(res=>{const g=__game;g.S.world=1;g.road.s=130;dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));let run=0,worst=0,last=performance.now();const t0=last,f=()=>{const n=performance.now();if(n-t0>2500){run=g.P.v.length()<9?run+n-last:0;worst=Math.max(worst,run)}last=n;n-t0<9000?requestAnimationFrame(f):res(worst)};f()}));say(slow<900,'never gets stuck, even without steering',slow)},
async market(){const p=await mk('market',{width:760,height:480}),say=(c,s,e)=>console.log(c?'ok  ':'FAIL','market',s,c?'':JSON.stringify(e)),st=()=>p.evaluate(()=>({S:__game.S,p:__game.P.p.toArray(),note:note.textContent,act:act.hidden?'':act.textContent,talk:talk.hidden?'':talk.textContent})),at=(x,z)=>p.evaluate(([x,z])=>{__game.P.p.set(x,0,z);__game.P.v.set(0,0,0)},[x,z]);
 await p.click('#shop');await p.waitForTimeout(500);
 // chatter everywhere, dealing only in the bard's story
 for(const w of [1,2,0]){await p.evaluate(w=>document.getElementById('w'+w).click(),w);const o=[];for(const x of [408,417,427]){await at(x,-2.2);await p.waitForTimeout(450);o.push(await st())}say(o.every(q=>q.talk.length>10),'everyone chatters, world '+w,o.map(q=>q.talk));say(o.every(q=>w===0?/Talk/.test(q.act):!q.act),w?'nobody deals, world '+w:'all three deal with the bard\'s stranger',o.map(q=>q.act))}
 await at(408,-2.2);await p.waitForTimeout(300);await p.keyboard.press('e');await p.waitForTimeout(150);let q=await st();say(q.S.deal===1&&/promise/i.test(q.act),'armorer asks for a promise',q);await p.keyboard.press('e');await p.waitForTimeout(150);q=await st();say(q.S.deal===2&&q.S.debt===10,'bow for a debt of ten gold',q);
 const pk=()=>p.evaluate(()=>pack.hidden?'':[...pack.children].map(l=>l.textContent).join());say(await pk()==='Bow,Owe 10','inventory shows the bow and the debt',await pk());for(const [w,n] of [[1,'Handgun'],[2,'Phaser'],[0,'Bow']]){await p.evaluate(w=>document.getElementById('w'+w).click(),w);const k=await pk();say(k===n+',Owe 10','it is a '+n+' here',k)}
 await at(437,-3);await until(p,'market',['w','d'],()=>__game.P.p.x>439,'the rope keeps you off the range',1500,false);
 // the square is real: you can walk out into it, and it's drawn before anything happens there
 await at(427,3);await until(p,'market',['a','s'],()=>__game.P.p.z>12,'walk out into the square',9000);await p.waitForTimeout(300);await p.screenshot({path:OUT+'/square.png'});q=await st();say(q.p[1]>-.05,'solid ground',q);
 await at(436.8,-1.8);await p.keyboard.press('f');await p.waitForTimeout(100);say(await p.evaluate(()=>__game.market.shots.every(s=>s.life<=0)),'no shooting outside Eyes');await p.keyboard.press('3');await p.waitForTimeout(1100);
 // one shot at each target: two by bow, two by handgun, one by phaser
 for(const [i,w] of [[0,0],[1,1],[2,0],[3,1],[4,2]]){await p.evaluate(w=>document.getElementById('w'+w).click(),w);await p.waitForTimeout(800);
  const ok=await p.evaluate(([i,w])=>new Promise(res=>{const g=__game,m=g.market.MARKS[i],K=d=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:'KeyF'})),t0=performance.now();let st=0,t1=0,n=0;const f=()=>{const c=g.cam.position,d=m.x-.1-c.x,t=performance.now();const z=m.n.position.z,y=m.y;  // dot on the bullseye, and only a quick tap
  g.P.yaw=-Math.atan2(d,-(z-c.z));g.P.pitch=Math.atan2(y-c.y,Math.hypot(d,z-c.z));if(st===0&&t-t0>150){K(true);n++;st=1;t1=t}else if(st===1&&t-t1>60){K(false);st=2;t1=t}else if(st===2&&t-t1>700)st=0;  // a nearer target can get in the way: try again
  if(m.hit)return res(n);if(t-t0>12000)return res(false);requestAnimationFrame(f)};f()}),[i,w]);
  await p.screenshot({path:OUT+'/shot'+i+'.png'});say(i<3?ok===1:ok,['bow','handgun','phaser'][w]+' hits target '+(i+1),await st())}
 q=await st();say(q.S.marks===5&&await p.evaluate(()=>__game.market.MARKS.every(m=>m.down>100)),'all five, and they stay down',q);await p.waitForTimeout(3200);q=await st();say(q.S.view===1&&await p.evaluate(()=>!__game.market.armed()),'the range ends itself, back to iso',q);
 await until(p,'market',['a','w'],()=>__game.market.amb.phase===1,'walking back to the tavern starts the scene',9000);say(await p.evaluate(()=>/drink/.test(document.getElementById('say').textContent)),'the narrator says you went for a drink')},
async ambush(){const p=await mk('ambush',{width:760,height:480}),say=(c,s,e)=>console.log(c?'ok  ':'FAIL','ambush',s,c?'':JSON.stringify(e)),st=()=>p.evaluate(()=>{const a=__game.market.amb;return {ph:a.phase,t:a.t,mixed:a.mixed,w:__game.S.world,v:__game.S.view,x:__game.P.p.x,z:__game.P.p.z,yaw:__game.P.yaw,z0:__game.market.FOES[0].n.position.z,talk:talk.hidden?'':talk.textContent,say:document.getElementById('say').textContent,armed:__game.market.armed()}}),t=(ph,s)=>p.waitForFunction(([ph,s])=>__game.market.amb.phase===ph&&__game.market.amb.t>s,[ph,s],{polling:16,timeout:40000});
 await p.click('#shop');await p.evaluate(()=>{__game.S.deal=2;__game.S.marks=5;__game.P.p.set(433,0,-1);w2.click()});await p.waitForTimeout(300);await until(p,'ambush',['a','w'],()=>__game.market.amb.phase===1,'reaching the tavern',8000);
 await t(1,6.4);say(await p.evaluate(()=>/Ale/.test(pack.textContent)&&__game.market.amb.ale===2),'served a mug of ale');await p.screenshot({path:OUT+'/ale.png'});await t(1,10);let q=await st();await p.screenshot({path:OUT+'/amb0.png'});say(/looking for you/.test(q.talk)&&q.w===0,'warned, in the bard\'s story',q);
 await t(2,2.5);await p.keyboard.press('1');await p.keyboard.press('q');await p.keyboard.down('a');await p.waitForTimeout(300);await p.keyboard.up('a');q=await st();await p.screenshot({path:OUT+'/amb1.png'});say(q.v===2&&q.w===0&&Math.abs(q.x-427)<.1&&Math.abs(q.yaw-Math.PI)<.2&&q.armed,'first person, facing the square, locked in place',q);
 await t(2,6.25);await p.screenshot({path:OUT+'/amb2.png'});await t(2,8);q=await st();await p.screenshot({path:OUT+'/amb3.png'});say(q.w===1&&!q.mixed,'police',q);
 // shots knock them back, but don't stop them
 const a=q.z0;await p.keyboard.press('f');await p.waitForTimeout(350);q=await st();say(q.z0>a-.2,'a hit knocks one back',[a,q.z0]);
 await t(2,12.5);q=await st();await p.screenshot({path:OUT+'/amb4.png'});say(q.w===2&&!q.mixed,'sentinel robots',q);
 await t(2,17);q=await st();await p.screenshot({path:OUT+'/amb5.png'});say(q.w===1&&q.mixed&&/All three.*not how I remember it/.test(q.say),'present day, with all three coming',q);
 for(let i=0;i<12;i++){await p.keyboard.press('f');await p.waitForTimeout(250)}await t(2,24.8);q=await st();say(q.z0<-.6,'they keep coming, however often you shoot',q);
 await t(2,25.8);await p.screenshot({path:OUT+'/amb6.png'});await p.waitForFunction(()=>!tbc.hidden,null,{timeout:15000}).catch(()=>{});await p.waitForTimeout(400);say(await p.evaluate(()=>!tbc.hidden&&tbc.textContent.trim()==='Earlier'&&!__game.S.play),'cut to black: Earlier');
 await p.waitForFunction(()=>__game.S.early,null,{timeout:15000}).catch(()=>{});await p.waitForTimeout(2600);const e=await p.evaluate(()=>({hid:tbc.hidden,S:__game.S,ph:__game.market.amb.phase,pack:pack.textContent}));say(e.hid&&e.S.play&&e.S.mkt&&e.S.world===0&&e.S.view===1&&e.S.deal===0&&e.S.debt===0&&e.ph===0&&e.pack==='Gold 0','then the market again, with no weapon or gold',e)},
async early(){const p=await mk('early',{width:760,height:480}),say=(c,s,e)=>console.log(c?'ok  ':'FAIL','early',s,c?'':JSON.stringify(e)),st=()=>p.evaluate(()=>({S:__game.S,note:note.textContent,act:act.hidden?'':act.textContent,pack:[...pack.children].map(l=>l.textContent).join(),talk:talk.hidden?'':talk.textContent}));
 // go to a stall in somebody's story, and press E there if asked to
 const go=async(w,x,z,e)=>{await p.evaluate(([w,x,z])=>{document.getElementById('w'+w).click();__game.P.p.set(x,0,z);__game.P.v.set(0,0,0)},[w,x,z]);await p.waitForTimeout(900);const a=(await st()).act;if(e){await p.keyboard.press('e');await p.waitForTimeout(150)}return {...await st(),was:a}},A=[408,-2.2],G=[417,-2.2],X=[430.4,.4];
 await p.click('#early');await p.waitForTimeout(2300);let q=await st();say(q.pack==='Gold 0'&&!q.S.deal,'starts with nothing',q);
 q=await go(0,...A,true);say(/Not this time/.test(q.note)&&q.S.deal===0,'no credit from the armorer',q);q=await go(0,...G,true);say(/good money for fresh fruit/.test(q.note)&&q.S.gold===0,'the grocer wants fruit',q);
 q=await go(0,...X,true);await p.screenshot({path:OUT+'/early0.png'});say(/their own weapons and armour/.test(q.note),'the stranger has work',q);
 q=await go(2,...G,true);say(q.S.pep===0,'no pepper without gold',q);
 q=await go(1,...G,true);await p.screenshot({path:OUT+'/early1.png'});say(/free bag/.test(q.was)&&q.pack==='Gold 0,Apples','a free bag of apples, in the present',q);q=await go(1,...G,true);say(q.S.bag===1,'one bag at a time',q);
 q=await go(0,...G,true);say(q.pack==='Gold 1','sold for one gold, in the bard\'s story',q);
 // apples alone can't pay for it
 for(let i=0;i<4;i++){await go(1,...G,true);q=await go(0,...G,true)}say(q.S.gold===3&&/Pepper/.test(q.note),'the grocer runs out of use for apples',q);q=await go(0,...A,true);say(q.S.deal===0,'three gold is not ten',q);
 q=await go(2,...G,true);await p.screenshot({path:OUT+'/early2.png'});say(/Buy pepper/.test(q.was)&&q.S.gold===2&&q.S.pep===1,'pepper for one gold, in the future',q);
 q=await go(0,...G,true);say(/Sell the pepper/.test(q.was)&&q.S.gold===12,'worth ten in the past',q);q=await go(0,...A,true);say(q.S.deal===2&&q.S.gold===2&&q.S.debt===0&&/^Bow/.test(q.pack),'the bow, paid for',q);
 q=await go(0,...X,true);say(/find yourself some armour/.test(q.note),'the stranger wants armour too',q);
 // the quick way, and nothing from later leaks in
 await p.evaluate(()=>{__game.P.p.set(427,0,-1)});await p.waitForTimeout(500);say(await p.evaluate(()=>__game.market.amb.phase===0&&!__game.market.armed()),'no ambush this time');
 await p.evaluate(()=>{__game.load(4,{far:true,un:{eye:true,iso:true,who:true,fut:true,blink:true}});__game.market.enter()});await p.waitForTimeout(300);q=await go(0,...X,false);say(!q.act&&!/Gold/.test(q.pack),'no stranger or gold the first time round',q)},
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
const todo=['drive','market','ambush','title',...Object.keys(T).filter(k=>!['drive','market','ambush','title'].includes(k))].filter(k=>!only.length||only.includes(k));
if(!todo.length){print('No such room. Choose from: '+Object.keys(T).join(', '));process.exit(1)}
const worker=async()=>{for(let k;k=todo.shift();)await T[k]().catch(e=>console.log(k,'CRASH',e.message.slice(0,200))).finally(()=>Promise.all((open.get(k)||[]).map(b=>b.close())))};
await Promise.all([worker(),worker(),worker()]);
print(`\n${passed} passed, ${failed} failed`);process.exit(failed?1:0)})()
