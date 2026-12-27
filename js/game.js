{
const $=i=>document.getElementById(i),T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const SIDE=0,ISO=1,EYE=2,BARD=0,WATCH=1,SENT=2;
/* ---------- game state ----------
   room: 0 cell, 1 guards, 2 pit, 3 barriers, 4 broken bridge, 5 yard.  step (yard only): 0 wyrm awake, 1 asleep, 2 turned, 3 across */
const S={view:SIDE,world:BARD,room:0,step:0,key:false,un:{eye:false,iso:false,who:false,fut:false,blink:false},play:false,won:false,drive:false,far:false,mkt:false,deal:0,debt:0,marks:0};
const P={p:V(1.5,0,0),v:V(),yaw:0,pitch:0,face:Math.PI/2,ground:true,stun:0,safe:V(1.5,0,0)};
const HW=.25,TALL=1.3,OX=90;              // OX: where the yard's own coordinates start

/* ---------- level: solid boxes [x0,x1,y0,y1,z0,z1,tag] ---------- */
/* rooms run left to right: [x0,x1,half depth] */
const ROOMS=[[0,10,3],[10,26,4],[26,44,5],[44,56,3]],HIGH=3.6,PIT=[29,41];
const START=[1.5,11.3,27.3,45,57.2,73.3];
const FLOORS=[[-.4,10,-9,0,-3,3],[10,26,-9,0,-4,4],[26,PIT[0],-9,0,-5,5],[PIT[1],44,-9,0,-5,5],[44,56,-9,0,-3,3]];
const STEPS=[[31,33,-9,0,-5,-3.6],[34.8,36.8,-9,0,3.6,5],[38.2,39.8,-9,0,-5,-3.6]];
const BEAM=[4.4,5.1,0,.8,-3,3],DOOR=[9.8,10.2,0,3.6,-3,3],WALL=[47.8,48.2,0,3.6,-3,3],SHUT=[51.8,52.2,0,3.6,-3,3],SEAL=[55.8,56.2,0,3.6,-3,3];
const DIV=[10,26,44,48,52,56];            // cross walls, each with a doorway 2 wide
/* room walls and door jambs only matter when there is depth */
const DEEP=[[-.4,0,0,9,-3,3]];
ROOMS.forEach(([a,b,h])=>DEEP.push([a,b,-9,9,-h-.4,-h],[a,b,-9,9,h,h+.4]));
DIV.forEach(x=>DEEP.push([x-.2,x+.2,0,9,-6,-1],[x-.2,x+.2,0,9,1,6]));
const G=[56,60,-9,0,-3,3],A=[66,90,-9,0,-5,5],B=[100,105,-9,0,-3,3],STONE=[86.5,87.5,0,1.9,-1.5,-.9],
 GATE=[102.8,103.2,0,3.6,-3,3],ARM0=[94.7,95.3,-.6,0,-19,-9],ARM1=[90.4,99.6,-.6,0,-14.4,-13.6],LEFT=[-.4,0,0,9,-9,9];
let turned=false;
const gateOpen=()=>S.world===SENT;      // the last gate only opens for a machine
const solids=()=>S.mkt?mktSolids():[...FLOORS,...STEPS,G,A,B,WRECK,LEFT,BEAM,STONE,turned?ARM1:ARM0,...(S.key?[]:[DOOR]),...[[WALL,SEAL],[SHUT,SEAL],[]][S.world],...(gateOpen()?[]:[GATE]),...(flat()?[]:DEEP)];
const flat=()=>S.view===SIDE;            // side view: depth does not exist
const hit=(b,p=P.p)=>p.x+HW>b[0]&&p.x-HW<b[1]&&p.y+TALL>b[2]&&p.y<b[3]-.01&&(flat()||(p.z+HW>b[4]&&p.z-HW<b[5]));
const under=(p=P.p)=>solids().filter(b=>Math.abs(p.y-b[3])<.03&&p.x+HW>b[0]&&p.x-HW<b[1]&&(flat()||(p.z+HW>b[4]&&p.z-HW<b[5])));

let seed=7;const rnd=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*seed/2147483647};
/* ---------- rendering basics ---------- */
const R=new T.WebGLRenderer({canvas:$('c'),antialias:true});R.autoClear=false;
/* ---------- the two older stories are drawn like a mid-90s console ----------
   uW: which world. Bard and watchman get wobbling vertices, coarse surface texture and light that dies in a few metres.
   They are drawn small, then blown up through GRADE. The Sentinel's world skips all of it. */
const NL=8,U={uW:{value:0},uSnap:{value:new T.Vector2(160,120)},uWall:{value:null},uFloor:{value:null},uL:{value:[...Array(NL)].map(()=>new T.Vector4(0,0,0,0))},uLC:{value:new T.Color()},uAmb:{value:new T.Color()},uOut:{value:new T.Color()}};
const kind=m=>m.isShaderMaterial||m.isMeshMatcapMaterial||m.isLineBasicMaterial?'n':m.isMeshBasicMaterial?(m.map&&m.blending!==T.AdditiveBlending&&!m.userData.lit?'m':'n'):'l';
T.Material.prototype.customProgramCacheKey=function(){return 'ps'+kind(this)+(this.isMeshBasicMaterial?1:0)+(this.vertexColors?'v':'')};
T.Material.prototype.onBeforeCompile=function(sh){if(this.isShaderMaterial)return;const k=kind(this);Object.assign(sh.uniforms,U);
 sh.vertexShader='uniform float uW;uniform vec2 uSnap;varying vec3 vOP,vON,vWP;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vOP=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vON=normal;vWP=(modelMatrix*vec4(position,1.)).xyz;
  if(uW<1.5&&gl_Position.w>0.){vec2 q=gl_Position.xy/gl_Position.w;gl_Position.xy=floor(q*uSnap+.5)/uSnap*gl_Position.w;
   ${this.isMeshBasicMaterial?'/* keep painted marks above the wobbling surface they lie on */vec4 lift=projectionMatrix*(mvPosition+vec4(0.,0.,.09,0.));if(lift.w>0.)gl_Position.z=lift.z/lift.w*gl_Position.w;':''}}`);
 if(k!=='n')sh.fragmentShader=`uniform float uW;uniform sampler2D uWall,uFloor;uniform vec4 uL[${NL}];uniform vec3 uLC,uAmb,uOut;varying vec3 vOP,vON,vWP;\n`+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  if(uW<1.5){
   ${k==='l'?'vec3 an=abs(vON);vec3 gr=an.y>max(an.x,an.z)?texture2D('+(this.vertexColors?'uWall':'uFloor')+',vOP.xz*.31).rgb:texture2D(uWall,(an.x>an.z?vOP.zy:vOP.xy)*.31).rgb;diffuseColor.rgb*=gr*2.;':''}
   vec3 li=mix(uAmb,uOut,smoothstep(55.8,57.,vWP.x));
   for(int i=0;i<${NL};i++){vec3 d=vWP-uL[i].xyz;li+=uLC*uL[i].w/(1.+.34*dot(d,d));}
   diffuseColor.rgb*=min(li,vec3(1.9));}`)};
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.1,400);
scene.fog=new T.Fog(0,1,2);
const hemi=new T.HemisphereLight(0xffffff,0x888888,.7),sun=new T.DirectionalLight(0xffffff,.6);sun.position.set(-3,9,5);scene.add(hemi,sun);
const W=[new T.Group(),new T.Group(),new T.Group()];scene.add(...W);
const LOOK=[{top:0x0d0e12,bot:0x5b4f3a,fog:0x1f1c18,sky:0xc9c0ac,gnd:0x4a4540,sun:0xe0cfa2,si:.5,hi:.85,sea:0x1d1d1f,dim:0x050506},
            {top:0x0a0e0d,bot:0x4c4a30,fog:0x1b1e18,sky:0xd9dcc6,gnd:0x54564a,sun:0xffd9a0,si:.4,hi:.85,sea:0x20241f,dim:0x050705},
            {top:0x070a1e,bot:0x6b2a5c,fog:0x2a1c46,sky:0x8ea6ee,gnd:0x6a2360,sun:0xff86c8,si:.42,hi:.72,sea:0xffffff,dim:0x090b1a}];
const bgU={a:{value:new T.Color()},b:{value:new T.Color()},s:{value:0}};
const bg=new T.Scene(),bgCam=new T.Camera();
{const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:bgU,depthTest:false,depthWrite:false,
 vertexShader:'varying float h;void main(){h=uv.y;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:'varying float h;uniform vec3 a,b;uniform float s;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(.15,1.05,h+s)),1.);}'}));m.frustumCulled=false;bg.add(m);}
const mats={},M=(c,o={})=>mats[c+JSON.stringify(o)]||(mats[c+JSON.stringify(o)]=new T.MeshLambertMaterial({color:c,flatShading:true,side:T.DoubleSide,...o}));
const glow=c=>mats['g'+c]||(mats['g'+c]=new T.MeshBasicMaterial({color:c}));
const add=(par,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const m=new T.Mesh(geo,typeof mat==='number'?M(mat):mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);par.add(m);return m};
const box=(par,w,h,d,c,x,y,z,rx,ry,rz)=>add(par,new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
const cone=(par,r,h,n,c,x,y,z,rx,ry,rz)=>add(par,new T.ConeGeometry(r,h,n),c,x,y,z,rx,ry,rz);
const cyl=(par,a,b,h,n,c,x,y,z,rx,ry,rz)=>add(par,new T.CylinderGeometry(a,b,h,n),c,x,y,z,rx,ry,rz);
const bar=(par,p,q,r,c)=>{const d=q.clone().sub(p),m=cyl(par,r,r,d.length(),5,c,...p.clone().add(q).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m};
const red=0xb3202c,dark=0x7d1626,gold=0xf4b63f;

const label=(lines,bgc,fg,font)=>{const c=document.createElement('canvas');c.width=512;c.height=768;const g=c.getContext('2d');g.fillStyle=bgc;g.fillRect(0,0,512,768);g.fillStyle=fg;g.textAlign='center';lines.forEach(([t,y,s])=>{g.font=`700 ${s}px ${font}`;g.fillText(t,256,y)});return [new T.CanvasTexture(c),g]};
/* painted textures, decals and additive light */
const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return new T.CanvasTexture(c)};
const decal=(par,t,w,h,x,y,z,rx=0,ry=0,rz=0,o={})=>add(par,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:T.DoubleSide,...o}),x,y,z,rx,ry,rz);
const coarse=(t,n,levels=20,cut=true)=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');g.drawImage(t.image,0,0,n,n);const d=g.getImageData(0,0,n,n);for(let i=0;i<d.data.length;i++)d.data[i]=i%4===3?(cut?(d.data[i]>110?255:0):d.data[i]):Math.round(d.data[i]/255*levels)/levels*255;g.putImageData(d,0,0);const q=new T.CanvasTexture(c);q.magFilter=q.minFilter=T.NearestFilter;q.generateMipmaps=false;return q};
const gritTex=draw=>{const t=coarse(tex(64,64,draw),64,18);t.wrapS=t.wrapT=T.RepeatWrapping;return t};
/* mid-grey is neutral: these multiply whatever colour the surface already has */
const speck=(g,n,cs,a,b)=>{for(let i=0;i<n;i++){g.fillStyle=cs[i%cs.length];g.globalAlpha=rnd(a,b);const q=rnd()<.7?1:2;g.fillRect(Math.floor(rnd(0,64)),Math.floor(rnd(0,64)),q,q)}g.globalAlpha=1};
const blot=(g,n,cs,a)=>{for(let i=0;i<n;i++){g.fillStyle=cs[i%cs.length];g.globalAlpha=a;const x=rnd(0,64),y=rnd(0,64),w=rnd(4,15),h=rnd(3,11);for(const ox of [-64,0,64])for(const oy of [-64,0,64]){g.beginPath();g.ellipse(x+ox,y+oy,w,h,rnd(0,3),0,7);g.fill()}}g.globalAlpha=1};
const slabs=(g,cells,line,hi)=>{for(const [x,y,w,h,v] of cells){g.fillStyle=`rgba(${v>0?'255,240,210':'0,0,0'},${Math.abs(v)})`;g.fillRect(x,y,w,h);g.fillStyle=hi;g.fillRect(x+1,y+1,w-2,1);g.fillRect(x+1,y+1,1,h-2);g.fillStyle=line;g.fillRect(x+w-1,y,1,h);g.fillRect(x,y+h-1,w,1)}};
const GRIT=[
 [gritTex(g=>{g.fillStyle='#7b766c';g.fillRect(0,0,64,64);blot(g,16,['#4b473f','#99917f','#55584a','#3f3a38'],.4);speck(g,420,['#3a352f','#a39b87','#5f5a50','#4b4e40'],.2,.5)}),
  gritTex(g=>{g.fillStyle='#7d776b';g.fillRect(0,0,64,64);blot(g,12,['#4d483f','#8f8875','#4c5540'],.4);slabs(g,[[0,0,30,20,.1],[30,0,34,20,-.14],[0,20,18,24,-.2],[18,20,26,24,.05],[44,20,20,24,-.06],[0,44,36,20,.02],[36,44,28,20,-.18]],'rgba(8,7,6,.85)','rgba(230,215,180,.22)');speck(g,380,['#3a352f','#a0977f','#4f5540'],.2,.5)})],
 [gritTex(g=>{g.fillStyle='#7c7b6d';g.fillRect(0,0,64,64);blot(g,14,['#48463a','#8f8d78','#5c4a35','#33342c'],.38);for(let i=0;i<9;i++){g.fillStyle='rgba(32,24,14,.34)';g.fillRect(Math.floor(rnd(0,64)),0,Math.floor(rnd(1,4)),64)}speck(g,420,['#33322b','#9c9982','#5e4a36'],.2,.5)}),
  gritTex(g=>{g.fillStyle='#75746a';g.fillRect(0,0,64,64);blot(g,16,['#37362e','#8c8a78','#4a3626','#23241f'],.42);slabs(g,[[0,0,32,32,.05],[32,0,32,32,-.12],[0,32,32,32,-.16],[32,32,32,32,.02]],'rgba(6,6,5,.8)','rgba(220,220,190,.12)');speck(g,460,['#2c2b25','#96937e','#4d3b2a'],.2,.5)})]];
const softT=tex(64,64,g=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.35,'rgba(255,255,255,.4)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)});
const halo=(par,c,w,h,x,y,z,rx=0,ry=0,op=.5)=>decal(par,softT,w,h,x,y,z,rx,ry,0,{color:c,opacity:op,blending:T.AdditiveBlending,fog:false});
/* smooth moulded parts, for the machines */
const shell=(c,e=0x2c3550)=>mats['s'+c]||(mats['s'+c]=new T.MeshPhongMaterial({color:c,emissive:e,specular:0x8fb8ff,shininess:70}));
const ball=(p,c,x,y,z,w,h,d)=>{const m=add(p,new T.SphereGeometry(1,24,18),c,x,y,z);m.scale.set(w,h,d);return m};
const pill=(p,c,rad,len,x,y,z,rx=0,ry=0,rz=0)=>{const q=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;q.push(new T.Vector2(Math.sin(a)*rad,-len/2-Math.cos(a)*rad))}for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;q.push(new T.Vector2(Math.max(0,Math.cos(a)*rad),len/2+Math.sin(a)*rad))}return add(p,new T.LatheGeometry(q,18),c,x,y,z,rx,ry,rz)};
/* a curved strip of a sphere facing forward: visors and eye bands */
const band=(p,c,rad,x,y,z,wide,t0,t1)=>add(p,new T.SphereGeometry(rad,24,8,Math.PI/2-wide/2,wide,t0,t1-t0),c,x,y,z);
const HOT=0xff2e88,CY=0x35e6ff,AM=0xff9a3c;
/* a ledge: coloured top slab over a body */
const ledge=(w,b,top,body)=>{const x=(b[0]+b[1])/2,z=(b[4]+b[5])/2,wx=b[1]-b[0],wz=b[5]-b[4],h=b[3]-b[2];
 box(w,wx,.35,wz,top,x,b[3]-.175,z);box(w,wx-.02,h-.35,wz-.02,body,x,(b[3]-.35+b[2])/2,z)};
for(const b of [G,A,B]){ledge(W[0],b,0x4a5140,0x2c2a2e);ledge(W[1],b,0x85847b,0x4b4a45);ledge(W[2],b,0x3a4668,0x161b30)}

/* ---------- the dungeon (bard) / custody block (watchman) ---------- */
const cuts=[],lid=[];                     // pieces that step aside for the outside views
{const SK=[{top:0x67645f,body:0x232226,wall:0x4a4847,trim:0x353336,mass:0x141317,beam:0x4a3527,cap:0xa39a84,cot:0x6a5a44},
  {top:0x8b8778,body:0x3f3d37,wall:0x8d8f78,trim:0x59604f,mass:0x1d1d1a,beam:0x7a4a2e,cap:0xc9a53a,cot:0x4d5b5c},
  {top:0x3a4668,body:0x161b30,wall:0x263052,trim:0x182040,mass:0x090b1a,beam:0x4b5a86,cap:0x4b6aa0,cot:0x2c3a60}];
 W.forEach((w,i)=>{const c=SK[i];
  for(const b of FLOORS)ledge(w,b,c.top,c.body);for(const b of STEPS)ledge(w,b,c.cap,c.wall);
  box(w,.4,HIGH+.4,6.4,c.wall,-.2,HIGH/2-.2,0);
  for(const [a,b,h] of ROOMS){const m=(a+b)/2,l=b-a;box(w,l,HIGH,.4,c.wall,m,HIGH/2,-h-.2);box(w,l,9,.4,c.mass,m,-4.5,-h-.2);box(w,l,.3,.12,c.trim,m,.15,-h+.05);box(w,l,.3,.12,c.trim,m,HIGH-.15,-h+.05);
   lid.push(box(w,l,HIGH+9,.4,c.wall,m,HIGH/2-4.5,h+.2),box(w,l,.3,h*2,c.trim,m,HIGH+.15,0));
   for(let x=a+2;x<b-1;x+=4){
    if(i===0){cyl(w,.05,.03,.5,5,0x33261f,x,1.9,-h+.22,.35);cone(w,.12,.34,5,glow(0xff9a3c),x,2.3,-h+.32);cone(w,.06,.2,5,glow(0xffe39a),x,2.24,-h+.4);halo(w,0xff7a2a,3.6,3.4,x,2.2,-h+.07,0,0,.42)}
    else if(i===1){const dead=(x%3)<1;box(w,1.2,.12,.16,dead?0x6b6a5e:glow(0xf0f3d2),x,2.9,-h+.1,0,0,dead?.16:0);if(!dead)halo(w,0xd9e6a0,3.4,2.4,x,2.5,-h+.07,0,0,.3)}
    else{const c=x%8<4?CY:HOT;box(w,.07,2.3,.07,glow(c),x,1.8,-h+.08);halo(w,c,2.2,3.6,x,1.8,-h+.07,0,0,.5);halo(w,c,2.4,2,x,.02,-h+1,-Math.PI/2,0,.4)}}}
  /* rock around the cutaway */
  if(i===2)for(const [a,b,h] of ROOMS)box(w,b-a,.05,.05,glow(0x2b7fd0),(a+b)/2,.33,-h+.12);
  w.userData.mass=[box(w,96,18,.2,c.mass,8,HIGH+9,-5.6),box(w,40,40,.2,c.mass,-20.4,0,-3.3)];
  for(const x of DIV){const h=ROOMS.reduce((q,[a,b,z])=>x>=a&&x<=b?Math.max(q,z):q,0),l=h-1;
   cuts.push({m:box(w,.4,HIGH,l,c.trim,x,HIGH/2,-1-l/2),k:'far'},{m:box(w,.4,HIGH,l,c.trim,x,HIGH/2,1+l/2),k:'near'},{m:box(w,.4,HIGH-2.3,2,c.trim,x,(HIGH+2.3)/2,0),k:'top'})}
  if(i){box(w,.7,.8,6,c.beam,4.75,.4,0)}else{const m=cyl(w,.4,.4,6,9,c.beam,4.75,.4,0,Math.PI/2)}
  /* the cot */
  box(w,1.9,.12,.9,c.cot,1.4,.5,-2.5);for(const x of [.55,2.25])box(w,.1,.5,.8,c.trim,x,.25,-2.5);box(w,.45,.14,.7,i===2?glow(0x9fe6ff):0x9a9384,.75,.62,-2.5);
 })}
const cellDoor=W.map((w,i)=>{const g=new T.Group();g.position.set(10,0,-1);w.add(g);if(i===2)for(let k=0;k<7;k++)box(g,.05,2.3,.05,glow(HOT),0,1.15,.15+k*.28);else if(i)box(g,.14,2.3,2,0x4d5a54,0,1.15,1);else for(let k=0;k<6;k++)cyl(g,.045,.045,2.3,6,0x2a1a2c,0,1.15,.17+k*.33);for(const y of [.5,1.7])box(g,.1,.1,2,i?0x343b37:0x2a1a2c,.02,y,1);box(g,.22,.3,.24,0xf4b63f,0,1.1,1.8);return g});
/* the key hangs on the one wall an outside view never shows */
const keyG=new T.Group();scene.add(keyG);keyG.position.set(7,1.35,2.86);
add(keyG,new T.TorusGeometry(.13,.04,8,16),glow(0xffd75e),0,.1,0);box(keyG,.06,.4,.05,glow(0xffd75e),0,-.2,0);box(keyG,.14,.06,.05,glow(0xffd75e),.08,-.36,0);box(keyG,.12,.06,.05,glow(0xffd75e),.07,-.26,0);box(keyG,.06,.06,.14,0x3a2230,0,.26,.06);
/* two walls the witnesses disagree about */
for(let y=0;y<6;y++)for(let k=0;k<4;k++)box(W[0],y%2?.34:.42,.36,.47,(y+k)%3?0x57534f:0x67625c,48,.19+y*.385,-.75+k*.5);
{const g=new T.Group();g.position.set(48,0,-1);W[1].add(g);g.rotation.y=1.25;box(g,.1,2.25,1.9,0x3f9a6b,0,1.12,.95);box(g,.16,.1,1.2,0xe8eeea,0,1.05,.95)}
{const [t]=label([['EXIT',470,250]],'#1f8f55','#fff','Arial,sans-serif');const m=add(W[1],new T.PlaneGeometry(1.2,.6),new T.MeshBasicMaterial({map:t}),47.77,2.75,0,0,-Math.PI/2);t.repeat.set(1,.42);t.offset.set(0,.23);cuts.push({m,k:'top'})}
for(let k=0;k<11;k++)for(let y=0;y<5;y++)box(W[0],.05,.42,.1,(k+y)%2?0x6d6b49:0x4a5140,52+Math.sin(k*2+y)*.08,2.05-y*.42,-.92+k*.184,0,k,.15);
for(let y=0;y<9;y++)box(W[1],y%2?.1:.18,.26,2,0x7a6a5a,52,.13+y*.256,0);box(W[1],.26,.24,.24,0xf2b705,51.85,.7,0);

/* guards pace the second room: x or z back and forth */
const GUARDS=[{x:15,z:0,ax:'x',r:2.6,s:.9,o:0},{x:20,z:0,ax:'z',r:3.1,s:1.15,o:0},{x:23,z:0,ax:'z',r:3.1,s:1.15,o:2.4}].map(g=>{const n=new T.Group();scene.add(n);
 const c=[0,1,2].map(i=>{const q=new T.Group();n.add(q);const a=[0x5e5c5e,0x2b3340,0x39456e][i],b=[0x39363a,0x1d222c,0x1a2140][i];
  if(i===2){const sh=shell(0x4a5a8c),jt=shell(0x1a2140);const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.17,.65,0);q.add(l);pill(l,jt,.08,.25,0,-.14,0);pill(l,sh,.12,.2,0,-.36,0);ball(l,sh,0,-.58,.06,.14,.08,.2);return l});
   ball(q,sh,0,1.12,0,.42,.44,.3);ball(q,jt,0,.76,0,.27,.16,.22);pill(q,glow(CY),.025,.3,0,1.2,.29,0,0,Math.PI/2);for(const s of [-1,1]){ball(q,sh,s*.46,1.32,0,.17,.17,.17);pill(q,jt,.07,.2,s*.5,1.06,0);pill(q,sh,.1,.18,s*.5,.82,.04)}
   ball(q,sh,0,1.72,0,.23,.26,.24);band(q,glow(HOT),.25,0,1.72,0,2.5,1.35,1.62);ball(q,glow(0xfff0a0),-.5,.62,.1,.08,.08,.08);return {q,legs}}
  const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.17,.65,0);q.add(l);box(l,.24,.65,.28,b,0,-.32,0);return l});
  box(q,.75,.75,.45,a,0,1.05,0);box(q,.4,.4,.4,i===1?0xc98d66:a,0,1.66,0);
  if(i===2){box(q,.42,.1,.42,glow(HOT),0,1.7,.03);box(q,.3,.06,.02,glow(CY),0,1.2,.24);box(q,.8,.05,.5,glow(CY),0,.7,0)}else if(i){box(q,.34,.42,.06,0xd8d2bd,0,1.65,.22);for(const s of [-1,1])box(q,.08,.07,.02,0x0a0a0a,s*.08,1.7,.255);for(let k=0;k<3;k++)box(q,.02,.06,.02,0x2a2620,-.05+k*.05,1.53,.255);box(q,.02,.2,.02,0x7a2a1c,.1,1.62,.255);box(q,.46,.14,.46,0x23241f,0,1.9,-.02);box(q,.2,.12,.02,0xf2d24b,-.2,1.2,.24)}else{box(q,.32,.08,.05,0x1d1020,0,1.68,.2);cone(q,.1,.45,5,red,0,2.05,-.05);box(q,.62,.14,.5,0xb3202c,0,.72,0)}
  cyl(q,i?.05:.03,.03,i?.8:2.2,5,i?0x7a5a3a:0x7b4a34,.5,i?1:1.1,.2,i?Math.PI/2:0);if(!i)cone(q,.09,.35,4,0xe8e0ee,.5,2.35,.2);box(q,.16,.2,.16,glow(0xfff0a0),-.48,.95,.25);return {q,legs}});
 add(n,new T.RingGeometry(.72,.82,28),new T.MeshBasicMaterial({color:0xff5a3c,transparent:true,opacity:.85,side:T.DoubleSide}),0,.02,0,-Math.PI/2);return {...g,n,c}});

const [F,K,N]=W.map(w=>{const g=new T.Group();g.position.x=OX;w.add(g);return g});
const nest=(p,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};


/* bard scenery */
for(let i=0;i<90;i++){const on=rnd()<.7,x=on?rnd(-17.6,-.3):rnd(10.3,14.8),e=on?2:0;cone(F,.05,rnd(.15,.38),4,rnd()<.5?0x6d6b49:0x3b4030,x,.12,rnd()<.6?rnd(-2.9,-2.4)-e:rnd(2.5,2.9)+e)}
for(const [x,h] of [[-5.6,2.6],[-3.4,1.2],[-1.2,1.9]]){cyl(F,.26,.3,h,8,0x8c867a,x,h/2,-4.6);box(F,.75,.16,.75,0x746e62,x,.08,-4.6)}
box(F,.8,.2,.8,0x746e62,-5.6,2.7,-4.6);
halo(F,0xffb060,30,30,9,5,-89,0,0,.55);add(F,new T.CircleGeometry(4.5,96),new T.MeshBasicMaterial({color:0xffdf9e,fog:false}),9,5,-88);add(F,new T.CircleGeometry(4.2,96),new T.MeshBasicMaterial({color:0x17161a,fog:false}),9.12,5.05,-87.5);
for(let i=0;i<15;i++)cone(F,rnd(5,10),rnd(10,24),5,0x43434a,-62+i*10,-6,rnd(-75,-55),0,rnd(0,3));
for(let i=0;i<13;i++)cone(F,rnd(6,11),rnd(8,20),5,0x3a3a41,-60+i*11,-8,rnd(48,70),0,rnd(0,3));
{const g=new T.Group();g.position.set(26,-5,-46);F.add(g);for(const [x,h,r] of [[0,17,2],[-4,11,1.6],[4,13,1.7],[8,8,1.4]]){cyl(g,r,r*1.1,h,8,0x25242a,x,h/2,0);cone(g,r*1.35,r*2.6,8,0x18171c,x,h+r*1.3,0)}box(g,13,6,2,0x25242a,2,3,0)}
/* watchman scenery */
const estateT=[0,1,2].map(k=>tex(128,256,g=>{g.fillStyle=['#77756a','#6c6a61','#807a6b'][k];g.fillRect(0,0,128,256);for(let y=0;y<16;y++)for(let x=0;x<7;x++){const q=rnd();g.fillStyle=q<.1?'#e8c56a':q<.3?'#8a6b48':q<.75?'#3b3d3a':'#565750';g.fillRect(7+x*17,8+y*16,11,9)}for(let i=0;i<14;i++){g.fillStyle='rgba(40,34,26,.16)';g.fillRect(rnd(0,128),rnd(0,120),rnd(3,9),rnd(60,140))}}));
const estate=i=>mats['e'+i%3]||(mats['e'+i%3]=new T.MeshBasicMaterial({map:coarse(estateT[i%3],96)}));
box(K,.22,.02,9.9,0xf2b705,-.2,.006,0);box(K,.22,.02,5.9,0xf2b705,10.2,.006,0);
for(const x of [-5.6,-3.4,-1.2])cyl(K,.3,.3,.85,12,x<-4?0x3c5a63:0x8a452b,x,.42,-4.5);
box(K,2.2,.1,.7,0x8c6a45,-3.5,.95,-4.5);
for(let i=0;i<16;i++){const h=rnd(5,15);box(K,rnd(3,7),h,6,estate(i),-66+i*10,h/2-9,rnd(-75,-55))}
for(let i=0;i<13;i++){const h=rnd(6,17);box(K,rnd(4,8),h,6,estate(i+1),-60+i*11,h/2-9,rnd(48,70))}
for(const [x,y,c] of [[22,-6,0xa95a46],[29,-6,0x4e7f94],[25,-3.4,0x7b8a4f]])box(K,6.4,2.5,2.6,c,x,y,-40);
{const g=new T.Group();g.position.set(-26,-8,-44);K.add(g);for(const s of [-1,1])bar(g,V(s*2.4,0,0),V(0,24,0),.16,0x4c4f4a);for(const y of [14,18]){box(g,9,.25,.25,0x4c4f4a,0,y,0)}}
/* far below: fog, a dead estate, and a city that never goes dark */
const streets=tex(256,256,g=>{g.fillStyle='#070a1c';g.fillRect(0,0,256,256);for(let i=0;i<8;i++){g.fillStyle=i%2?'#ff2e8855':'#35e6ff44';g.fillRect(i*32,0,2,256);g.fillRect(0,i*32,256,2)}for(let i=0;i<420;i++){g.fillStyle=['#ff9a3c','#35e6ff','#ff2e88','#ffe6a8'][i%4];g.globalAlpha=rnd(.25,.9);g.fillRect(rnd(0,32)*8,rnd(0,64)*4,2,2)}});streets.wrapS=streets.wrapT=T.RepeatWrapping;streets.repeat.set(16,12);
const SEA=[F,K,N].map((w,i)=>add(w,new T.BoxGeometry(400,.1,300),i===2?new T.MeshBasicMaterial({map:streets}):new T.MeshLambertMaterial({color:0xffffff}),0,-9.4,0));

const [Fs,Ks,Ns]=[F,K,N].map(g=>nest(g,4.4,0,0)),[Fb,Kb,Nb]=[F,K,N].map(g=>nest(g,-5.8,-4,-12.6));
/* standing stone / control box, its working face turned away from both outside views */
box(Fs,1,1.9,.6,0x6e6b66,-7.4,.95,-1.2);cone(Fs,.62,.4,4,0x6e6b66,-7.4,2.05,-1.2,0,Math.PI/4).scale.z=.7;
{const [t]=label([['ONLY IN',190,70],['SLEEP',275,84],['WILL THE',400,60],['WYRM TURN',480,66],['ring the bell',620,46]],'#4a2c4f','#ffd27a','Georgia,serif');
 add(Fs,new T.PlaneGeometry(.86,1.3),new T.MeshBasicMaterial({map:t}),-7.4,1.05,-1.51,0,Math.PI)}
box(Ks,1,1.9,.6,0x4d5a54,-7.4,.95,-1.2);box(Ks,1.1,.08,.7,0x343b37,-7.4,1.93,-1.2);
const [panTex,panG]=label([],'#223033','#fff','Arial,sans-serif');
const drawPanel=()=>{const g=panG,ok=S.step>0;g.fillStyle='#223033';g.fillRect(0,0,512,768);g.textAlign='center';g.fillStyle='#e8eeea';g.font='700 62px Arial';g.fillText('CRANE SLEW',256,110);
 g.fillStyle=ok?'#57d38c':'#ff5a45';g.beginPath();g.arc(256,250,62,0,7);g.fill();g.font='700 54px Arial';g.fillText(S.step>1?'TURNED':ok?'FREE':'LOAD FAULT',256,390);g.fillStyle='#e8eeea';g.font='500 40px Arial';(ok?['Pull lever','to swing jib']:['Jib is being held','by something heavy']).forEach((t,i)=>g.fillText(t,256,460+i*50));panTex.needsUpdate=true};
add(Ks,new T.PlaneGeometry(.86,1.3),new T.MeshBasicMaterial({map:panTex}),-7.4,1.05,-1.51,0,Math.PI);
const lever=new T.Group();lever.position.set(-7.4,.55,-1.54);Ks.add(lever);cyl(lever,.03,.03,.4,6,0xdddddd,0,.15,-.1,-.5);add(lever,new T.SphereGeometry(.07,8,6),0xd3362b,0,.33,-.2);
/* light leaking round the working face: a clue visible from outside */
box(Fs,.5,.02,.7,glow(0xffd27a),-7.4,.012,-1.9);const leak=box(Ks,.5,.02,.7,new T.MeshBasicMaterial({color:0xff6a52}),-7.4,.012,-1.9);

/* bell / siren */
const bell=new T.Group();bell.position.set(-2.2,6,8.4);Fb.add(bell);
cyl(bell,.18,.42,.6,10,0xf4b63f,0,-.45,0);cyl(bell,.46,.46,.07,10,0xd98f22,0,-.76,0);add(bell,new T.SphereGeometry(.1,8,6),0x7b3b20,0,-.85,0);
for(const s of [-1,1])box(Fb,.13,2.1,.13,0x33261f,-2.2+s*.7,5.05,8.4);box(Fb,1.8,.16,.24,0x33261f,-2.2,6.12,8.4);
cyl(Kb,.06,.06,1.7,6,0x4a4138,-2.2,4.85,8.4);cone(Kb,.36,.6,12,0x8d7d6c,-1.95,5.7,8.4,0,0,Math.PI/2);box(Kb,.3,.3,.3,0x4a4138,-2.35,5.7,8.4);bar(Kb,V(-2.4,5.5,8.4),V(-2.7,4.7,8.6),.02,0x222222);

/* gate */
for(const z of [-1.9,1.9]){cyl(F,.35,.42,3.9,8,0x8c867a,13,1.95,z);box(K,.5,3.7,.4,0x56524a,13,1.85,z)}
box(F,.8,.5,6,0x746e62,13,3.95,0);box(F,.6,.25,6.6,0xb3202c,13,4.32,0);box(K,.6,.5,6,0x56524a,13,3.9,0);
for(const z of [-2.5,2.5]){box(F,.35,3.6,1,0x2c2a2e,13,1.8,z);box(K,.35,3.6,1,0x4b4a45,13,1.8,z)}
const doors=[-1,1].map(s=>{const g=new T.Group();g.position.set(13,0,s*1.6);F.add(g);box(g,.18,3.6,1.6,0x3d2a24,0,1.8,-s*.8);for(const y of [.8,1.8,2.8])box(g,.24,.12,1.6,0xf4b63f,0,y,-s*.8);return [g,s]});
for(let i=0;i<12;i++)box(K,i%2?.16:.24,.3,3.4,0x7a6a5a,13,.15+i*.3,0);box(K,.12,.3,.26,0xf2b705,12.8,1,0);
for(const w of [F,K]){box(w,.7,.5,.7,w===F?0x746e62:0x8c6a45,14.3,.25,0);cyl(w,.16,.2,.42,6,glow(0xfff0a0),14.3,.75,0);cone(w,.24,.2,6,0x3a2230,14.3,1.05,0);box(w,.42,.05,.42,0x3a2230,14.3,.53,0)}

/* wyrm and crane share one pivot angle */
const piv=[new T.Group(),new T.Group(),new T.Group()];piv.forEach((g,i)=>{g.position.set(5,0,-14);[F,K,N][i].add(g)});
const [D,J,E]=piv,wine=0x5c2a2a,soot=0x1f191c,horn=0x9a8a6c;
cyl(F,.5,1.5,9,6,0x2c2a2e,5,-5.1,-14);
for(let i=0;i<14;i++){const z=-4.6+i*.55,s=Math.min(1,.22+i*.085)*(i>10?.85:1);box(D,.85*s+.05,.62*s,.62,i%2?wine:0x4a2326,0,-.31*s,z);box(D,.6*s,.12,.6,horn,0,-.62*s,z);if(i%3===1)box(D,.87*s+.06,.05,.1,glow(0xff6a1f),0,-.4*s,z+.2);if(i%2)cone(D,.08,.3,4,horn,0,.1,z)}
cone(D,.3,.6,4,soot,0,-.1,-4.85,-Math.PI/2);
for(const s of [-1,1])for(const z of [-.9,1]){box(D,.25,.8,.3,soot,s*.5,-.75,z);cone(D,.08,.25,4,horn,s*.5,-1.2,z+.15,1.6)}
const wings=[-1,1].map(s=>{const g=new T.Group();g.position.set(s*.4,-.12,.3);D.add(g);
 const pts=[[0,0,0],[2.4*s,.2,.7],[3.9*s,-.1,-.6],[3*s,0,-1.4],[2.2*s,-.05,-1.1],[1.5*s,0,-1.9],[.6*s,0,-1.5]],v=[];for(let i=1;i<6;i++)v.push(...pts[0],...pts[i],...pts[i+1]);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.computeVertexNormals();add(g,geo,0x5b2626);
 for(const i of [1,3,5])bar(g,V(),V(...pts[i]),.05,soot);bar(g,V(...pts[1]),V(...pts[2]),.05,soot);return [g,s]});
const neck=[...Array(7)].map((_,i)=>{const g=new T.Group();D.add(g);const s=.85-i*.05;box(g,.75*s,.6*s,.55,i%2?wine:0x4a2326,0,0,0);cone(g,.08,.28,4,horn,0,.38*s,0);return g});
const head=new T.Group();D.add(head);box(head,.6,.42,.7,wine,0,.05,.1);box(head,.44,.24,.6,wine,0,.02,.65);const jaw=box(head,.4,.1,.6,horn,0,-.16,.6);
for(const s of [-1,1]){cone(head,.09,.6,5,horn,s*.2,.4,-.25,-.8);box(head,.06,.06,.06,soot,s*.12,.16,.9)}
const eyes=[-1,1].map(s=>box(head,.05,.13,.16,glow(0xffee88),s*.31,.12,.25));
/* crane */
const Y=0xb5862a,St=0x5a4334;
for(const x of [-.6,.6])for(const z of [-.6,.6])bar(K,V(5+x,-9.4,-14+z),V(5+x,-1,-14+z),.07,Y);
for(let y=-9;y<-1.2;y+=1.3)for(const s of [-1,1]){bar(K,V(4.4,y,-14+s*.6),V(5.6,y+1.3,-14+s*.6),.04,Y);bar(K,V(5+s*.6,y,-14.6),V(5+s*.6,y+1.3,-13.4),.04,Y)}
cyl(K,.75,.75,.3,14,St,5,-.95,-14);
box(J,.8,.08,9.2,St,0,-.04,0);for(const x of [-.4,.4])box(J,.09,.12,9.2,Y,x,-.07,0);box(J,.1,.1,9.2,Y,0,-.6,0);
for(let z=-4.6;z<4.5;z+=.92)for(const x of [-.4,.4]){bar(J,V(x,-.08,z),V(0,-.6,z+.46),.035,Y);bar(J,V(0,-.6,z+.46),V(x,-.08,z+.92),.035,Y)}
for(const s of [-1,1]){bar(J,V(s*.4,0,.3),V(s*.1,2.4,0),.06,Y);bar(J,V(s*.4,0,-.3),V(s*.1,2.4,0),.06,Y);bar(J,V(s*.1,2.4,0),V(s*.4,0,4.4),.02,0x222222);bar(J,V(s*.1,2.4,0),V(s*.4,0,-4.3),.02,0x222222)}
box(J,1,1.1,1.2,0x9aa6a2,0,-1.15,-3.9);box(J,.8,.9,.9,Y,.85,-.6,.7);box(J,.6,.5,.92,0x9ed0dc,.96,-.5,.72);
bar(J,V(0,-.6,4),V(0,-2.4,4),.02,0x222222);add(J,new T.TorusGeometry(.18,.05,6,12,4.4),St,0,-2.6,4);
const lamp=add(J,new T.SphereGeometry(.17,10,8),new T.MeshBasicMaterial({color:0xff3b2a}),0,2.5,0);

/* ===== the bard's kingdom, long dead ===== */
const gothic=(x,z,k)=>{const g=nest(F,x,-7,z);for(const [a,h,w] of [[0,24,2.6],[-4.5,15,2],[4.2,18,2.2],[8.5,11,1.8],[-8.5,9,1.6]]){box(g,w*k,h*k,w*k,0x25242a,a*k,h*k/2,0);cone(g,w*.72*k,w*2.6*k,4,0x18171c,a*k,(h+w*1.3)*k,0,0,Math.PI/4);if(a%2===0||a>4)box(g,.35*k,1.4*k,.1,glow(0xff9a3c),a*k,h*.72*k,w*k/2+.05)}box(g,19*k,7*k,1.6*k,0x25242a,0,3.5*k,-.4)};
gothic(-6,-50,.8);gothic(24,-48,1);
const tree=(p,x,z,h)=>{const g=nest(p,x,0,z),b=(a,r,n)=>{for(let i=0;i<n;i++){const e=a.clone().add(V(rnd(-1,1)*r*8,rnd(.35,.9)*r*12,rnd(-.4,.4)*r*8));bar(g,a,e,r*.5,0x1f1b1c);if(n>2)b(e,r*.6,2)}};const t=V(rnd(-.3,.3),h,0);bar(g,V(),t,.1,0x1f1b1c);b(t,.09,3)};
tree(F,-16.8,-4.6,1.7);tree(F,-2.2,-4.7,1.5);tree(F,11.2,-2.7,1.6);
for(const [x,z] of [[-14.6,4.6],[-12.9,4.5],[-10.4,4.7],[-4.4,4.5],[-2.9,4.6],[-15.2,-4.7],[14.4,-2.6]]){box(F,.5,.7,.13,0x5f5c57,x,.33,z,rnd(-.15,.15),0,rnd(-.18,.18));if(rnd()<.6){box(F,.05,1.05,.05,0x8b8a8c,x+.45,.5,z,0,0,.12);box(F,.3,.05,.06,0x4a3527,x+.4,.86,z,0,0,.12)}}
const pyre=nest(F,-17,0,3.6);for(let i=0;i<7;i++)bar(pyre,V(Math.cos(i)*.45,0,Math.sin(i)*.45),V(rnd(-.08,.08),.45,rnd(-.08,.08)),.045,0x8b8474);
const pyreF=[0,1,2].map(i=>cone(pyre,.17-i*.04,.75-i*.14,5,glow([0xff6a1f,0xff9a3c,0xffe39a][i]),0,.45-i*.05,i*.04));halo(pyre,0xff7a2a,4.6,4.6,0,.04,0,-Math.PI/2,0,.55);halo(pyre,0xff7a2a,3,3,0,.7,.1,0,0,.4);
/* chains and bones in the cells */
for(const [x,z] of [[3.4,-2.9],[13,-3.9],[18.5,-3.9],[45,-2.9]])for(let k=0;k<7;k++)box(W[0],k%2?.03:.09,.13,k%2?.09:.03,0x2a282b,x,HIGH-.1-k*.13,z);
for(let i=0;i<26;i++){const q=ROOMS[i%4],x=rnd(q[0]+.6,q[1]-.6);if(x>28.5&&x<41.5)continue;box(W[0],rnd(.15,.4),rnd(.08,.22),rnd(.15,.35),i%3?0x4f4c49:0x9a9384,x,.06,-q[2]+rnd(.2,.6),0,rnd(0,3))}
/* a fallen arch blocks the way out */
const heap=par=>{for(let i=0;i<22;i++){const y=rnd(0,2.1);box(par,rnd(.35,.6),rnd(.3,.5),rnd(.35,.7),i%3?0x57534f:0x3f3c3b,56+rnd(-.15,.15),.2+y,rnd(-.8,.8),rnd(-.5,.5),rnd(0,3),rnd(-.5,.5))}};heap(W[0]);

/* rough stone courses over every bard wall */
const courses=(g,w,h,rows,cols,paintOne,mortar)=>{const bh=h/rows,bw=w/cols;for(let y=0;y<rows;y++)for(let x=-1;x<cols+1;x++){const o=y%2?bw/2:0;paintOne(g,x*bw+o,y*bh,bw,bh,(((x+cols)%cols)*7+y*13)%11)}g.strokeStyle=mortar;g.lineWidth=8;for(let y=0;y<=rows;y++){g.beginPath();g.moveTo(0,y*bh);g.lineTo(w,y*bh);g.stroke();for(let x=0;x<=cols;x++){const o=y%2?bw/2:0;g.beginPath();g.moveTo(x*bw+o,y*bh);g.lineTo(x*bw+o,(y+1)*bh);g.stroke()}}};
const rep=(t,x,y)=>{const c=t.clone();c.needsUpdate=true;c.magFilter=t.magFilter;c.minFilter=t.minFilter;c.generateMipmaps=t.generateMipmaps;c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(x,y);return c};
const stoneT=tex(256,256,(g,w,h)=>courses(g,w,h,6,3,(g,x,y,a,b,k)=>{g.fillStyle=k%3?`rgba(10,9,12,${.05+k*.022})`:`rgba(190,178,158,${.05+k*.01})`;g.fillRect(x,y,a,b);g.fillStyle='rgba(214,200,176,.1)';g.fillRect(x+5,y+5,a-10,6)},'rgba(8,7,8,.9)'));
const brickT=tex(256,256,(g,w,h)=>courses(g,w,h,8,3,(g,x,y,a,b,k)=>{g.fillStyle=['#7d3f2c','#8a4a33','#6d3527','#93553c','#5d3026','#84452f'][k%6];g.fillRect(x,y,a,b);g.fillStyle='rgba(255,220,190,.08)';g.fillRect(x+2,y+2,a-4,3)},'#4c443a'));
const paper=(w,t,op,a,b,h,front)=>{const m=decal(w,rep(coarse(t,64,20,false),(b-a)/3.2,HIGH/3.2),b-a,HIGH,(a+b)/2,HIGH/2,front?h-.012:-h+.012,0,front?Math.PI:0,0,{opacity:op});m.renderOrder=-1;if(front)lid.push(m)};
for(const [a,b,h] of ROOMS){paper(W[0],stoneT,1,a,b,h,0);paper(W[0],stoneT,1,a,b,h,1)}
{const m=decal(W[0],rep(coarse(stoneT,64,20,false),1.9,1.1),6,HIGH,.012,HIGH/2,0,0,Math.PI/2);m.renderOrder=-1}
for(const [x,l,z] of [[-12,24,5.02],[12.5,5,3.02],[-32,4,3.02]]){decal(F,rep(coarse(stoneT,64,20,false),l/3.2,2.7),l,8.6,x,-4.7,z).renderOrder=-1}
/* bones: skulls, scattered limbs, heaps, and those who never left */
const bone=M(0xb8ad92),boneD=M(0x8a806a),smoothB=mats.sk=new T.MeshLambertMaterial({color:0xc4b99d}),pit=glow(0x0c0a0c);
const skull=(p,x,y,z,ry=0,k=1,rz=0)=>{const g=nest(p,x,y,z);g.rotation.set(0,ry,rz);g.scale.setScalar(k);ball(g,smoothB,0,.13,0,.125,.12,.145);box(g,.13,.07,.1,bone,0,.035,.07);for(const s of [-1,1])ball(g,pit,s*.05,.12,.122,.034,.038,.03);cone(g,.018,.035,3,pit,0,.07,.135);return g};
const limb=(p,x,y,z,ry,l=.4,rz=0)=>{const g=nest(p,x,y,z);g.rotation.set(0,ry,rz);cyl(g,.022,.022,l,5,bone,0,0,0,0,0,Math.PI/2);for(const s of [-1,1])ball(g,smoothB,s*l/2,0,0,.036,.036,.05)};
const heapB=(p,x,z,n)=>{for(let i=0;i<n;i++){const e=rnd(0,.45);limb(p,x+rnd(-e,e)*1.5,.04+(.45-e)*rnd(.2,.8),z+rnd(-e,e),rnd(0,3),rnd(.25,.45),rnd(-.4,.4))}skull(p,x,.24,z,rnd(-.5,.7),1);skull(p,x-.4,.02,z+.2,.7,.95,.3);skull(p,x+.36,.03,z+.16,-.2,.9)};
/* a skeleton slumped against a wall, wrists still chained */
const captive=(p,x,z)=>{const g=nest(p,x,0,z);cyl(g,.03,.03,.62,5,bone,0,.42,.05,-.12);for(let i=0;i<5;i++){const m=add(g,new T.TorusGeometry(.17-i*.012,.018,5,14),bone,0,.72-i*.085,.1,Math.PI/2+.15);m.scale.y=.75}box(g,.26,.1,.14,boneD,0,.1,.08);skull(g,.05,.78,.13,.25,1.05,-.3);
 for(const s of [-1,1]){bar(g,V(s*.18,.7,.08),V(s*.42,1,.02),.022,bone);bar(g,V(s*.42,1,.02),V(s*.46,1.32,0),.02,bone);for(let k=0;k<5;k++)box(g,.05,.1,.03,0x3a3739,s*.46,1.4+k*.11,-.02,0,k%2?1.57:0);bar(g,V(s*.1,.08,.1),V(s*.2,.2,.5),.026,bone);bar(g,V(s*.2,.2,.5),V(s*.17,.03,.88),.022,bone)}};
captive(W[0],6.6,-2.82);captive(W[0],13.2,-3.82);captive(W[0],43,-4.82);captive(W[0],50.6,-2.82);
heapB(W[0],3.2,-2.45,8);heapB(W[0],18.6,-3.4,12);heapB(W[0],27.4,-4.3,9);heapB(W[0],45.2,-2.4,9);heapB(W[0],54.6,-2.4,8);heapB(F,-13.6,-4.5,7);heapB(F,-1.2,4.2,9);heapB(F,12,2.2,7);
for(const [x,z,q] of [[8.6,2.2,2.4],[11.5,3.3,2.6],[24.6,3.2,2.2],[42.3,3.8,3],[46.6,2.3,2.6],[-17,4.4,0],[-5.2,-4.1,.4]])x<0?skull(F,x,0,z,q):skull(W[0],x,0,z,q);
/* ossuary shelves */
for(const [x,z] of [[21,-4],[37,-5]]){box(W[0],2.5,1.15,.06,0x0d0c0f,x,1.35,z+.04);for(const y of [.76,1.32])box(W[0],2.6,.08,.24,0x57534f,x,y,z+.13);for(let i=0;i<8;i++)for(const y of [.8,1.36])if(rnd()<.88)skull(W[0],x-1.05+i*.3,y,z+.15,rnd(-.3,.3),.95)}

/* bats stream through the tunnels, dipping for each doorway */
const BN=16,batM=new T.MeshBasicMaterial({color:0x0b090c,side:T.DoubleSide});
const batW=s=>{const g=new T.BufferGeometry(),q=[[0,0,.1],[s*.3,.05,.13],[s*.5,0,-.02],[s*.32,0,-.06],[s*.24,0,-.16],[s*.12,0,-.08],[0,0,-.12]],v=[];for(let i=1;i<6;i++)v.push(...q[0],...q[i],...q[i+1]);g.setAttribute('position',new T.Float32BufferAttribute(v,3));return g};
const bats=[...Array(BN)].map((_,i)=>{const g=nest(W[0],0,0,0);ball(g,batM,0,0,0,.055,.055,.12);for(const s of [-1,1])cone(g,.022,.07,3,batM,s*.03,.06,.09);const w=[-1,1].map(s=>add(g,batW(s),batM));for(const s of [-1,1])ball(g,glow(0xff5a2a),s*.022,.015,.115,.009,.009,.009);return {g,w,f:i<9?0:1,lag:(i<9?i:i-9)*rnd(.5,.75)+rnd(0,.3),dz:rnd(-1.5,1),dy:rnd(-.35,.35),o:rnd(0,6)}});

/* ===== the watchman's estate, falling apart ===== */
/* plaster fallen away in ragged patches, red brick showing */
const patch=(k)=>tex(256,256,(g,w,h)=>{courses(g,w,h,9,3.5|0,(g,x,y,a,b,q)=>{g.fillStyle=['#7d3f2c','#8a4a33','#6d3527','#93553c','#5d3026','#84452f'][(q+k)%6];g.fillRect(x,y,a,b)},'#4c443a');
 const edge=(gr)=>{g.beginPath();for(let i=0;i<=26;i++){const a=i/26*6.283,q=(i%26),R=(78+((q*37+k*53)%31)-(q%3)*9)*gr;g[i?'lineTo':'moveTo'](128+Math.cos(a)*R*1.18,128+Math.sin(a)*R)}g.closePath()};
 g.globalCompositeOperation='destination-in';g.fillStyle='#000';edge(1);g.fill();g.globalCompositeOperation='source-over';g.lineWidth=7;g.strokeStyle='#c2bda6';edge(.99);g.stroke();g.lineWidth=5;g.strokeStyle='rgba(20,16,10,.6)';edge(.94);g.stroke()});
const patches=[0,1,2].map(k=>coarse(patch(k),72));
{let k=0;for(const [a,b,h] of ROOMS)for(let x=a+1.7;x<b-1;x+=rnd(2.7,3.8)){const w=rnd(1.8,3.2);decal(W[1],patches[k%3],w,rnd(1.7,2.5),x,rnd(1,2.3),-h+.022,0,0,k%2?3.14:0).renderOrder=-1;const m=decal(W[1],patches[(k+1)%3],w,rnd(1.6,2.4),x+1,rnd(1,2.2),h-.022,0,Math.PI);m.renderOrder=-1;lid.push(m);k++}}
for(let i=0;i<3;i++)decal(W[1],patches[i],2,1.9,.014,1+i*.5,-2+i*1.9,0,Math.PI/2).renderOrder=-1;
for(const [x,l,z] of [[-12,24,5.012],[12.5,5,3.012],[-32,4,3.012]])decal(K,rep(coarse(brickT,64,20,false),l/3.4,2.6),l,8.6,x,-4.7,z).renderOrder=-1;
/* sweating pipes under the ceiling */
for(const [a,b,h] of ROOMS){const l=b-a-.4,m=(a+b)/2;cyl(W[1],.1,.1,l,8,0x6f4a34,m,3.25,-h+.24,0,0,Math.PI/2);cyl(W[1],.05,.05,l,6,0x5b5a50,m,3.02,-h+.16,0,0,Math.PI/2);for(let x=a+1;x<b;x+=2.6)cyl(W[1],.14,.14,.14,8,0x8a452b,x,3.25,-h+.24,0,0,Math.PI/2)}
const grime=tex(256,128,g=>{for(let i=0;i<34;i++){const x=rnd(0,256),h=rnd(30,125),q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(38,28,16,.5)');q.addColorStop(1,'rgba(38,28,16,0)');g.fillStyle=q;g.fillRect(x,0,rnd(3,15),h)}});
const crack=tex(128,128,g=>{g.strokeStyle='rgba(25,22,18,.8)';for(let k=0;k<5;k++){let x=64,y=64,a=rnd(0,6.3);g.lineWidth=2;g.beginPath();g.moveTo(x,y);for(let i=0;i<7;i++){a+=rnd(-.7,.7);x+=Math.cos(a)*10;y+=Math.sin(a)*10;g.lineTo(x,y)}g.stroke()}});
const puddle=tex(128,64,g=>{g.fillStyle='rgba(28,34,34,.62)';for(let i=0;i<6;i++){g.beginPath();g.ellipse(rnd(40,88),rnd(24,40),rnd(14,36),rnd(8,20),0,0,7);g.fill()}});
for(const [a,b,h] of ROOMS){for(let x=a+2;x<b;x+=4)decal(W[1],grime,4,2.2,x,2.4,-h+.03);for(let x=a+1.6;x<b;x+=3.4)if(x<28||x>42){decal(W[1],rnd()<.5?crack:puddle,1.7,1.4,x,.012,rnd(-h+1,h-1),-Math.PI/2)}}
for(let i=0;i<20;i++){const q=ROOMS[i%4],x=rnd(q[0]+.6,q[1]-.6);if(x>28.5&&x<41.5)continue;i%3?box(W[1],rnd(.1,.35),.03,rnd(.1,.3),[0xb9b19c,0x8a452b,0x4f6f78][i%3],x,.03,rnd(-q[2]+.4,q[2]-.4),0,rnd(0,3)):add(W[1],new T.IcosahedronGeometry(.3),0x1c1c1e,x,.22,-q[2]+.4).scale.y=.8}
/* welded-up exit */
box(W[1],.16,2.4,2,0x6a5648,56,1.15,0);for(const y of [.5,1.2,1.9])box(W[1],.3,.16,2.1,0x8a452b,56,y,0,y===1.2?.14:-.08);
/* yard: chain-link, sodium lamp, dumped things */
const linkT=tex(256,128,g=>{g.strokeStyle='rgba(150,146,134,.9)';g.lineWidth=1.6;g.beginPath();for(let i=-128;i<256;i+=13){g.moveTo(i,0);g.lineTo(i+128,128);g.moveTo(i+128,0);g.lineTo(i,128)}g.stroke();g.globalCompositeOperation='destination-out';g.beginPath();g.ellipse(170,92,30,44,.3,0,7);g.fill()});
for(let x=-16;x<-1;x+=4){decal(K,linkT,4,2.2,x,1.1,-4.92);cyl(K,.05,.05,2.4,6,0x4a4138,x-2,1.2,-4.92)}cyl(K,.05,.05,2.4,6,0x4a4138,-2,1.2,-4.92);
cyl(K,.07,.1,5,6,0x4a4138,-17,2.5,-4.6);box(K,1.1,.1,.2,0x4a4138,-16.5,5,-4.6);box(K,.5,.1,.22,glow(0xffb347),-16.1,4.92,-4.6);const sodium=[halo(K,0xffa030,3.4,3.4,-16.1,4.8,-4.4,0,0,.6),halo(K,0xffa030,6,5,-15.8,.03,-3.4,-Math.PI/2,0,.4)];
for(const [x,z] of [[-17.2,4.5],[-16.6,4.7],[-4.6,4.6],[-4,4.4],[14.4,2.5]])add(K,new T.IcosahedronGeometry(.36),0x1c1c1e,x,.26,z).scale.y=.8;
for(const [x,y,z] of [[-3,.12,4.4],[-3,.34,4.35],[11,.12,-2.6],[-15,.12,4.6]])add(K,new T.TorusGeometry(.3,.12,6,14),0x232323,x,y,z,Math.PI/2);
for(const [x,z] of [[-16,1.6],[-4.6,2.6],[-1.6,-2.2],[-5.2,-3.1],[12,1.4]]){decal(K,puddle,2.8,1.8,x,.012,z,-Math.PI/2);decal(K,crack,2,2,x+1.2,.014,z-1.2,-Math.PI/2)}
for(const [x,w] of [[-12,23.9]])decal(K,grime,w,5,x,-2.9,5.02);decal(K,grime,4.9,5,12.5,-2.9,3.02);
{const g=nest(K,31,-9,-38);cyl(g,1.5,2,24,12,0x66594b,0,12,0);for(const y of [18,21])cyl(g,1.66,1.7,1,12,0x8a452b,0,y,0)}
const smoke=[...Array(7)].map((_,i)=>{const m=decal(K,softT,6,6,31,16,-38,0,0,0,{color:0x3a3934,opacity:.5});m.userData=i;return m});

/* the broken bridge: stumps reaching out from both sides */
for(const [x0,s] of [[60,1],[66,-1]]){for(let i=0;i<9;i++){const z=-1.6+i*.4,l=rnd(.15,.75);box(W[0],l,.3,.38,i%2?0x57534f:0x67625c,x0+s*l/2,-.2,z);const m=rnd(.1,.6);box(W[1],m,.22,.4,0x85847b,x0+s*m/2,-.16,z);if(i%2)bar(W[1],V(x0+s*m,-.16,z),V(x0+s*(m+rnd(.3,.7)),rnd(-.5,.1),z+rnd(-.2,.2)),.018,0x8a452b)}
 for(const z of [-1.9,1.9]){box(W[0],.4,1.1,.4,0x67625c,x0-s*.3,.55,z);cone(W[0],.3,.35,4,0x57534f,x0-s*.3,1.27,z,0,Math.PI/4);cyl(W[1],.05,.05,1.1,6,0x8a452b,x0-s*.3,.55,z);box(W[2],.2,.9,.2,0x26305a,x0-s*.3,.45,z);box(W[2],.22,.06,.22,glow(AM),x0-s*.3,.8,z)}}
skull(W[0],60-.3,1.36,1.9,1.2,1);skull(W[0],59.4,0,-2.3,.8);limb(W[0],58.9,.04,-2.4,.6,.4);
for(const z of [-2.2,2.2]){box(W[1],.08,.5,1.3,0xc9a53a,59.2,.85,z);for(const o of [-.5,.5])box(W[1],.07,.9,.07,0x4a4138,59.2,.45,z+o)}
/* the pieces that fell */
for(let i=0;i<8;i++)box(W[i%2],rnd(.6,1.4),rnd(.3,.6),rnd(.8,1.6),i%2?0x6b695f:0x3f3c3b,rnd(61,65),-8.9+rnd(0,.5),rnd(-2,2),rnd(-.5,.5),rnd(0,3),rnd(-.5,.5));

/* ===== the Sentinel's city ===== */
const cityT=[0,1,2,3].map(k=>tex(128,256,g=>{g.fillStyle=['#0c1130','#10163a','#130f33','#0a1530'][k];g.fillRect(0,0,128,256);for(let y=0;y<42;y++)for(let x=0;x<16;x++)if(rnd()<.34){g.globalAlpha=rnd(.3,1);g.fillStyle=['#ffcf7a','#35e6ff','#ff9a3c','#ff5fa8'][Math.floor(rnd(0,k%2?4:2.9))];g.fillRect(2+x*8,3+y*6,5,2.4)}g.globalAlpha=1;g.fillStyle=k%2?'#ff2e88':'#35e6ff';g.fillRect(k%2?0:125,0,3,256)}));
const city=i=>mats['c'+i%4]||(mats['c'+i%4]=new T.MeshBasicMaterial({map:cityT[i%4]}));
for(let i=0;i<30;i++){const near=i%2,x=-62+i*5.2,h=near?rnd(8,19):rnd(17,34),w=rnd(3.5,6);box(N,w,h,5,city(i),x,h/2-9.4,near?rnd(-54,-46):rnd(-82,-70));if(i%4===0){cyl(N,.05,.05,5,4,0x2a3354,x,h-7,-50);box(N,.3,.3,.3,glow(0xff3b2a),x,h-4.6,-50)}}
for(let i=0;i<16;i++){const h=rnd(10,26);box(N,rnd(4,8),h,6,city(i+1),-60+i*9,h/2-9.4,rnd(48,70))}
for(let i=0;i<9;i++){const h=rnd(12,30);box(N,6,h,rnd(4,8),city(i),rnd(42,64),h/2-9.4,-40+i*10)}
/* giant screens and signs */
const ad=(a,b,c,d)=>tex(256,384,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,0,w,h);d(g,w,h);g.fillStyle='#fff';g.font='900 46px "Arial Black",Arial,sans-serif';g.textAlign='center';g.fillText(c,w/2,h-34);g.fillStyle='rgba(0,0,0,.2)';for(let y=0;y<h;y+=5)g.fillRect(0,y,w,2)});
const eyeAd=ad('#ff2e88','#3a0d55','WE SEE',(g,w)=>{g.fillStyle='#fff';g.beginPath();g.moveTo(24,160);g.quadraticCurveTo(w/2,40,w-24,160);g.quadraticCurveTo(w/2,280,24,160);g.fill();g.fillStyle='#35e6ff';g.beginPath();g.arc(w/2,160,52,0,7);g.fill();g.fillStyle='#0b1024';g.beginPath();g.arc(w/2,160,25,0,7);g.fill()});
const moonAd=ad('#0b6b8f','#0a1530','DREAM+',(g,w)=>{g.fillStyle='#ffe6a8';g.beginPath();g.arc(w/2,150,84,0,7);g.fill();g.fillStyle='#0b5f82';g.beginPath();g.arc(w/2+38,128,72,0,7);g.fill()});
const noodle=ad('#ff9a3c','#7a1c3a','NOODLE',(g,w)=>{g.fillStyle='#fff';g.beginPath();g.arc(w/2,150,86,0,Math.PI);g.fill();g.strokeStyle='#ffe6a8';g.lineWidth=9;for(let i=0;i<5;i++){g.beginPath();g.moveTo(66+i*30,150);g.bezierCurveTo(46+i*30,110,90+i*30,95,66+i*30,60);g.stroke()}});
for(const [t,x,y,z,k,c] of [[eyeAd,2,5.2,-43,1.25,HOT],[moonAd,-13,4.4,-43,1,CY],[noodle,19,3.5,-43,.95,AM]]){box(N,6.4*k,9.4*k,.4,0x0b1024,x,y,z-.3);decal(N,t,6*k,9*k,x,y,z,0,0,0,{fog:false,color:0xa8a8b4});halo(N,c,17*k,19*k,x,y,z-.6,0,0,.42)}
const sign=(t,c)=>tex(256,96,g=>{g.font='900 60px "Arial Black",Arial,sans-serif';g.textAlign='center';g.shadowColor=c;g.shadowBlur=18;g.strokeStyle=c;g.lineWidth=4;g.strokeText(t,128,70);g.fillStyle='#fff';g.globalAlpha=.85;g.fillText(t,128,70)});
for(const [t,c,x,z] of [['CELL 9','#35e6ff',3.8,-2.9],['SECTOR','#ff2e88',14,-3.9],['SHAFT','#ff9a3c',28,-4.9],['WAKE','#ff2e88',54.1,-2.9]])decal(W[2],sign(t,c),2.4,.9,x,2.9,z);
/* a window onto the city, so the first sight of it comes indoors */
const view=tex(512,256,g=>{const q=g.createLinearGradient(0,0,0,256);q.addColorStop(0,'#0a0e2a');q.addColorStop(1,'#b0407c');g.fillStyle=q;g.fillRect(0,0,512,256);for(let i=0;i<22;i++){const x=i*24-8,h=rnd(60,220);g.fillStyle=i%2?'#121a40':'#0a1030';g.fillRect(x,256-h,rnd(20,34),h);for(let k=0;k<26;k++){g.fillStyle=['#ffcf7a','#35e6ff','#ff5fa8'][k%3];g.fillRect(x+rnd(2,20),256-rnd(0,h-6),4,2)}}});
for(const [x,w] of [[46,2.8],[50,2.8],[24.8,1.6],[42.6,2.2]]){const z=x<26?-3.9:x<44?-4.9:-2.9;box(W[2],w+.16,1.56,.08,0x0b1024,x,1.75,z-.02);decal(W[2],view,w,1.4,x,1.75,z+.04)}
/* the door that reads hands */
{const g=nest(W[2],56,0,0);for(const s of [-1,1]){box(g,.46,2.3,.07,glow(CY),0,1.15,s*.98);halo(g,CY,2.4,3.4,-.25,1.2,s*.9,0,Math.PI/2,.45)}box(g,.46,.07,2,glow(CY),0,2.3,0)}
/* neon along the ledges, wet reflections, awning, vents */
for(const [b,h] of [[G,3],[A,5],[B,3]]){const x=(b[0]+b[1])/2-OX,l=b[1]-b[0];for(const s of [-1,1])box(N,l,.06,.06,glow(s>0?HOT:CY),x,-.12,s*(h+.02));for(const e of [b[0],b[1]])if(e>56)box(N,.06,.06,h*2,glow(AM),e-OX,-.12,0);halo(N,HOT,l*1.1,4.5,x,.012,h-1.6,-Math.PI/2,0,.34);halo(N,CY,l*1.1,4.5,x,.014,-h+1.6,-Math.PI/2,0,.34);box(N,l,.05,.05,glow(0x2b7fd0),x,-3.2,h+.02);for(let k=0;k<l*1.5;k++)box(N,.3,.12,.03,glow(k%3?0xffcf7a:0x35e6ff),x-l/2+rnd(.3,l-.3),rnd(-8,-1),h+.02)}
for(const [t,c,x,z,h] of [['HOTEL','#ff2e88',-16.6,-4.7,2.6],['RAMEN','#ff9a3c',-4.4,-4.7,2.1],['OPEN','#35e6ff',-1.6,-4.7,2.7]]){cyl(N,.05,.05,h,5,0x2a3354,x,h/2,z);decal(N,sign(t,c),2.4,.9,x,h+.1,z+.08);halo(N,parseInt(c.slice(1),16),3.6,2.4,x,h+.1,z+.02,0,0,.5);halo(N,parseInt(c.slice(1),16),2.6,3,x,.016,z+1.2,-Math.PI/2,0,.6)}
{const g=nest(N,-3.2,0,-4.4);box(g,1.7,.9,.8,0x26305a,0,.45,0);box(g,1.9,.08,1.1,0xb0305c,0,1.95,.1,.18);for(const s of [-.8,.8])box(g,.06,1.9,.06,0x2a3354,s,.95,-.3);box(g,1.5,.05,.05,glow(AM),0,1.8,.5)}
/* emitter, relic case, orbital core */
cyl(Nb,.09,.16,1.5,8,0x4b5a86,-2.2,4.75,8.4);for(const y of [5.4,5.65,5.9])add(Nb,new T.TorusGeometry(.3-(y-5.4)*.3,.035,6,18),glow(CY),-2.2,y,8.4,Math.PI/2);halo(Nb,CY,2.2,2.2,-2.2,5.6,8.4,0,0,.5);
box(Ns,1,1.9,.6,0x33406e,-7.4,.95,-1.2);for(const x of [-7.89,-6.91])for(const z of [-1.5,-.9])box(Ns,.05,1.9,.05,glow(CY),x,.95,z);box(Ns,1.06,.06,.66,glow(CY),-7.4,1.92,-1.2);box(Ns,.5,.02,.7,glow(CY),-7.4,.012,-1.9);
{const [t]=label([['RELIC 0417',140,66],['CONTROL BOX',260,58],['c. 2020',340,58],['lever fused',500,50],['do not touch',570,50]],'#0b1024','#35e6ff','Arial,sans-serif');add(Ns,new T.PlaneGeometry(.86,1.3),new T.MeshBasicMaterial({map:t}),-7.4,1.05,-1.51,0,Math.PI)}
/* last gate: a field that knows a machine when it sees one */
for(const z of [-1.9,1.9]){box(N,.6,4,.5,0x26305a,13,2,z);box(N,.64,4,.07,glow(CY),13,2,z)}for(const z of [-2.5,2.5])box(N,.35,3.6,1,0x161b30,13,1.8,z);box(N,.7,.5,6,0x26305a,13,4.1,0);box(N,.74,.08,6,glow(HOT),13,3.85,0);
const field=[...Array(9)].map((_,i)=>box(N,.05,.05,3.3,glow(HOT),13,.25+i*.42,0));
box(N,.7,.5,.7,0x26305a,14.3,.25,0);const core=add(N,new T.OctahedronGeometry(.28),glow(0xfff0a0),14.3,.95,0);halo(N,AM,2.4,2.4,14.3,.9,0,0,0,.6);
/* dragon-class gantry: same spine, same length, laser eye */
cyl(N,.5,1.1,9,8,0x1a2140,5,-5.1,-14);for(let y=-8;y<-1;y+=1.6)cyl(N,.62+(-y)*.055,.62+(-y)*.055,.08,8,glow(y%3<-1.5?CY:HOT),5,y,-14);
for(let i=0;i<11;i++){const z=-4.4+i*.62,k=i<2?.55:1;box(E,.8*k,.4,.54,i%2?0x46548a:0x37436f,0,-.2,z);box(E,.5*k,.2,.3,0x1a2140,0,-.5,z)}for(const s of [-1,1]){box(E,.05,.06,6.6,glow(CY),s*.41,-.08,-1.2);box(E,.05,.06,6.6,glow(HOT),s*.41,-.32,-1.2)}
const rotor=[-1,1].map(s=>{const g=nest(E,s*1.25,-.25,.2);cyl(g,.75,.6,.22,14,0x26305a);add(g,new T.TorusGeometry(.76,.05,6,24),glow(CY),0,0,0,Math.PI/2);box(g,1.3,.05,.12,0xd4dcec,0,.14,0);box(E,.7,.16,.3,0x26305a,s*.6,-.25,.2);return g});
const eneck=neck.map((_,i)=>{const g=nest(E,0,0,0);box(g,.62,.42,.42,i%2?0x46548a:0x26305a);box(g,.66,.06,.06,glow(CY),0,.1,0);return g});
const ehead=nest(E,0,0,0);box(ehead,.62,.5,.8,0xd4dcec,0,.02,.25);box(ehead,.5,.16,.1,0x0b1024,0,.05,.68);const lens=box(ehead,.4,.09,.06,glow(HOT),0,.05,.74);
/* flying cars: some pass behind, some along the canyon below the bridge */
const cars=[...Array(24)].map((_,i)=>{const across=i%4!==3,dir=i%2?1:-1,g=nest(N,0,0,0),c=[0x33406e,0x7a2348,0x2b5a6e,0xb0b8cc][i%4];const k=nest(g,0,0,0);k.scale.setScalar(across?1.25:.8);
 box(k,1.9,.32,.9,c,0,0,0);box(k,.95,.28,.76,0x0b1024,-.1,.28,0);box(k,.08,.14,.8,glow(0xfff6d8),.97,.02,0);box(k,.08,.1,.8,glow(0xff3030),-.97,.04,0);box(k,1.5,.05,.7,glow(CY),0,-.2,0);halo(k,0xfff0c0,2.6,1.1,1.9,0,0,0,0,.6);halo(k,CY,2.6,1.3,0,-.45,0,0,0,.4);
 g.rotation.y=across?(dir>0?0:Math.PI):dir*Math.PI/2;return {g,across,dir,v:rnd(4,10),o:rnd(0,120),y:across?rnd(-3,8.5):rnd(-7.4,-5.2),d:across?rnd(-40,-20):rnd(1.4,8.6)}});
const beams=[-24,8,34].map(x=>{const g=nest(N,x,-9,-58);const m=add(g,new T.CylinderGeometry(2.6,.2,34,10,1,true),new T.MeshBasicMaterial({color:0x9fd8ff,transparent:true,opacity:.09,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),0,17,0);return g});

/* ---------- damp and vermin, in the bard's and watchman's stories ---------- */
const damp=nest(scene,0,0,0);
const wetT=tex(128,128,g=>{const q=g.createRadialGradient(64,64,4,64,64,62);q.addColorStop(0,'rgba(8,10,12,.75)');q.addColorStop(.6,'rgba(12,14,15,.5)');q.addColorStop(1,'rgba(12,14,15,0)');g.fillStyle=q;g.fillRect(0,0,128,128);g.fillStyle='rgba(200,215,220,.28)';g.beginPath();g.ellipse(50,46,20,7,-.5,0,7);g.fill()});
const drips=[];for(const [a,b,h] of ROOMS)for(let x=a+1.3;x<b-.8;x+=rnd(1.5,2.5)){const z=rnd(-h+.7,h*.55),over=x>PIT[0]-.2&&x<PIT[1]+.2;const drop=ball(damp,glow(0xb9d3da),x,0,z,.026,.075,.026),ring=add(damp,new T.RingGeometry(.8,1,20),new T.MeshBasicMaterial({color:0xb9d3da,transparent:true,depthWrite:false,side:T.DoubleSide}),x,.03,z,-Math.PI/2);
 if(!over)decal(damp,wetT,rnd(.9,1.6),rnd(.8,1.3),x,.018,z,-Math.PI/2);
 for(let k=0;k<3;k++)cuts.push({m:cone(W[0],.07-k*.015,rnd(.22,.55)*(k?.6:1),6,0x4a4847,x+(k?rnd(-.22,.22):0),HIGH-.16,z+(k?rnd(-.15,.15):0),Math.PI),k:'top'});
 cuts.push({m:decal(W[1],wetT,1.6,1.4,x,HIGH-.01,z,Math.PI/2),k:'top'});
 drips.push({drop,ring,x,z,over,T:rnd(1.3,3.4),o:rnd(0,3),n:-1})}
const RUNS=[[.7,9.2,3],[10.8,25.2,4],[10.8,25.2,4],[26.6,28.5,5],[44.6,47.3,3],[48.7,51.4,3],[52.6,55.3,3],[73,89,5],[67,89,5],[1,9,3],[12,25,4]];
const fur=shell(0x2b2422,0x0a0807);fur.shininess=8;
const rats=RUNS.map(([a,b,h],i)=>{const g=nest(damp,0,0,0),k=nest(g,0,0,0);k.scale.setScalar(1.25);ball(k,fur,0,.1,-.02,.09,.085,.17);ball(k,fur,0,.095,.17,.055,.05,.09);for(const s of [-1,1]){ball(k,shell(0x7a5650,0x150b0a),s*.045,.15,.13,.03,.03,.012);ball(k,glow(0xffc46a),s*.03,.115,.225,.01,.01,.01)}
 const tail=nest(k,0,.07,-.17);bar(tail,V(),V(0,.02,-.17),.012,0x7a5650);bar(tail,V(0,.02,-.17),V(.04,-.03,-.34),.008,0x7a5650);
 const side=i%3===1&&i<9?1:-1;return {g,k,tail,a,b,z:side*(h-.3),x:rnd(a,b),to:rnd(a,b),wait:rnd(0,2),h:Math.PI/2}});
const vermin=dt=>{const t=clock,in_=S.play&&S.world!==SENT;
 for(const d of drips){const q=(t+d.o)/d.T,n=Math.floor(q),e=(q-n)*d.T,y=HIGH-.35-9*e*e,fl=d.over?-9:0;d.drop.visible=y>fl+.05;d.drop.position.y=y;const hit=Math.sqrt((HIGH-.35)/9),a=(e-hit)/.45;d.ring.visible=!d.over&&a>0&&a<1;if(d.ring.visible){d.ring.scale.setScalar(.06+a*.3);d.ring.material.opacity=.8*(1-a)}
  if(a>0&&d.n!==n){d.n=n;if(in_&&!d.over&&Math.abs(d.x-P.p.x)<5)tone(1300+d.T*260,.09,'sine',.022*(1-Math.abs(d.x-P.p.x)/5),620)}}
 for(const r of rats){const dx=r.x-P.p.x,near=Math.abs(dx)<1.9&&(flat()||Math.abs(r.z-P.p.z)<2.2);if(near&&!r.scared){r.scared=true;r.wait=0;r.to=dx>0?r.b:r.a;if(Math.abs(r.to-r.x)<1)r.to=dx>0?r.a:r.b;if(in_)tone(2300,.07,'triangle',.025,3100)}if(!near&&Math.abs(dx)>3)r.scared=false;
  if(r.wait>0){r.wait-=dt;r.k.rotation.x=Math.sin(t*2+r.a)>.4?-.35:0;r.tail.rotation.y=Math.sin(t*2)*.3}
  else{const d=r.to-r.x,v=(r.scared?5.2:2.7)*dt;if(Math.abs(d)<=v){r.x=r.to;r.wait=rnd(.4,2.6);r.to=rnd(r.a,r.b)}else{r.x+=Math.sign(d)*v;r.h=Math.sign(d)*Math.PI/2}r.k.rotation.x=0;r.k.position.y=Math.abs(Math.sin(t*24))*.03;r.tail.rotation.y=Math.sin(t*22)*.35}
  r.g.position.set(r.x,0,r.z);r.g.rotation.y=r.h}
 for(const b of bats){const dir=b.f?-1:1,q=(t*5.2+b.f*37-b.lag)%74,x=b.f?62-q:q-6,nearD=DIV.reduce((m,d)=>Math.min(m,Math.abs(d-x)),9),k=Math.min(1,Math.max(0,(nearD-.5)/2.4)),e=k*k*(3-2*k);
  b.g.position.set(x,1.85+e*.85+b.dy*(.4+e*.6)+Math.sin(t*3+b.o)*.12,(b.dz+Math.sin(t*1.3+b.o)*.5)*(.35+e*.75));b.g.rotation.set(0,dir*Math.PI/2+Math.sin(t*2+b.o)*.15,Math.sin(t*2.3+b.o)*.25);const f=Math.sin(t*22+b.o)*.85;b.w[0].rotation.z=f*-1;b.w[1].rotation.z=f}};

/* the breath gathers in its mouth before it comes */
const maw=[halo(head,0xffa030,2,2,0,0,1.05,0,0,1),halo(ehead,HOT,1.8,1.8,0,.05,.95,0,0,1)];for(const m of [...maw]){const x=m.clone();x.rotation.y=Math.PI/2;m.parent.add(x);maw.push(x)}
/* where light comes from in the older worlds */
const LIT=[[],[]];for(const [a,b,h] of ROOMS)for(let x=a+2;x<b-1;x+=4){LIT[0].push([x,2.3,-h+.7,1.5]);if(!((x%3)<1))LIT[1].push([x,2.7,-h+.7,1.45])}
LIT[0].push([73,.9,3.6,1.7],[OX-10.7,1.2,0,0]);LIT[1].push([OX-16.1,4.4,-4.2,2.2],[OX-10.7,1,0,0],[OX+13,3.6,1.2,1.2]);
const lightUp=w=>{const l=LIT[w],fx=P.p.x+(S.view===SIDE?2:0),hot=l.find(q=>q[0]===OX-10.7);hot[2]=LANE[lane.hot];hot[3]=S.step===0&&lane.burning?2.6:0;
 const ax=P.p.x-Math.sin(P.yaw)*9,az=P.p.z-Math.cos(P.yaw)*9,far=q=>S.drive?Math.hypot(q[0]-ax,q[2]-az):Math.abs(q[0]-fx),n=(S.drive?ROADLIT[w]:l).slice().sort((a,b)=>far(a)-far(b)).slice(0,NL-1);
 U.uL.value.forEach((v,i)=>{if(i===NL-1)return S.drive?v.set(P.p.x-Math.sin(P.yaw)*4.5,P.p.y+1.7,P.p.z-Math.cos(P.yaw)*4.5,2.6):v.set(P.p.x,P.p.y+1.35,P.p.z+(S.view===EYE?0:1.1),S.view===EYE?.8:1.55);const q=n[i];if(!q)return v.set(0,0,0,0);const f=calm?1:w?(Math.sin(clock*31+q[0]*7)*Math.sin(clock*2.3+q[0])>.7?.45:1):1+.13*Math.sin(clock*9+q[0]*3)+.08*Math.sin(clock*23+q[0]);v.set(q[0],q[1],q[2],q[3]*f)});
 U.uLC.value.set(w?0xe9e6bc:0xffb068);U.uAmb.value.set(w?0x56584c:0x4c4850);U.uOut.value.set(w?0xc2c2aa:0xc9bfae)};

/* the stranger, dressed by each witness */
const hero=new T.Group();scene.add(hero);
const cloth=[0,1,2].map(w=>{const g=new T.Group();hero.add(g);const skin=0xe5a97e;
 if(w===2){const chrome=(a,b,c,d)=>new T.MeshMatcapMaterial({matcap:tex(256,256,g=>{const q=g.createLinearGradient(0,0,0,256);q.addColorStop(0,a);q.addColorStop(.42,b);q.addColorStop(.62,c);q.addColorStop(.8,c);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(0,0,256,256);
    const e=g.createRadialGradient(128,128,84,128,128,128);e.addColorStop(0,'rgba(0,0,0,0)');e.addColorStop(.75,'rgba(255,60,150,.3)');e.addColorStop(1,'rgba(120,235,255,.7)');g.fillStyle=e;g.fillRect(0,0,256,256);const k=g.createRadialGradient(88,66,0,88,66,46);k.addColorStop(0,'rgba(255,255,255,1)');k.addColorStop(.25,'rgba(255,255,255,.6)');k.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=k;g.fillRect(0,0,256,256)})});
  const sh=chrome('#b4dcff','#3f86f2','#163a9c','#1a0f3c'),jt=chrome('#8a96ac','#39435c','#0c1020','#120a1e'),sv=chrome('#ffffff','#a9bcd2','#3a4a66','#241a3c');
  const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.1,.66,0);g.add(l);ball(l,sh,s*.012,-.13,.01,.092,.17,.105);ball(l,jt,0,-.31,.015,.055,.06,.06);ball(l,sv,0,-.305,.055,.04,.05,.03);ball(l,sh,0,-.44,-.012,.07,.145,.085);pill(l,jt,.035,.06,0,-.57,0);ball(l,sh,0,-.62,.05,.062,.045,.135);return l});
  ball(g,jt,0,.68,0,.15,.09,.11);ball(g,sh,0,.65,.06,.07,.07,.06);for(let y=0;y<3;y++)for(const s of [-1,1])ball(g,sv,s*.042,.765+y*.062,.085-y*.002,.044,.033,.035);ball(g,jt,0,.82,-.005,.125,.14,.09);
  ball(g,sh,0,1.02,-.01,.225,.165,.135);for(const s of [-1,1]){ball(g,sh,s*.098,1.035,.07,.112,.088,.075);ball(g,sh,s*.115,1.14,-.02,.12,.055,.08);ball(g,sh,s*.13,.93,-.03,.07,.12,.09)}ball(g,glow(CY),0,.965,.125,.022,.03,.012);ball(g,jt,0,1.0,-.12,.05,.16,.04);
  pill(g,jt,.052,.07,0,1.2,0);ball(g,sh,0,1.375,-.012,.098,.125,.115);ball(g,sv,0,1.33,.035,.074,.1,.085);ball(g,jt,0,1.27,.055,.045,.03,.045);for(const s of [-1,1]){ball(g,glow(CY),s*.034,1.365,.112,.022,.009,.012);ball(g,jt,s*.094,1.36,-.01,.02,.045,.045)}ball(g,sh,0,1.45,-.01,.028,.06,.11);
  const arm=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.27,1.1,0);g.add(l);ball(l,sh,s*.012,0,0,.098,.095,.1);ball(l,sh,s*.022,-.14,0,.06,.105,.068);ball(l,jt,s*.026,-.25,0,.042,.045,.045);ball(l,sh,s*.03,-.36,.02,.062,.11,.066);pill(l,sv,.05,.02,s*.03,-.46,.03);ball(l,jt,s*.03,-.53,.04,.052,.058,.058);return l});return {g,legs,arm}}
 const legs=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.11,.42,0);g.add(l);box(l,.15,.42,.18,w?0x2b3a44:0x3a2230,0,-.21,0);box(l,.17,.1,.27,0x1d1a1f,0,-.38,.04);return l});
 /* baggy hoodie, hood up over a beanie, face in shadow: nobody could tell you who this was */
 if(w){const hd=0x7d8d98,hs=0x5a6872;box(g,.52,.58,.36,hd,0,.7,0);box(g,.54,.09,.38,hs,0,.43,0);box(g,.34,.18,.05,hs,0,.56,.19);for(const s of [-1,1])box(g,.02,.2,.02,0xe8e4d4,s*.07,.84,.19);
  box(g,.4,.12,.36,hs,0,.99,0);box(g,.24,.2,.2,0x5c4436,0,1.09,.06);box(g,.44,.44,.2,hd,0,1.15,-.1);for(const s of [-1,1])box(g,.08,.4,.24,hd,s*.18,1.13,.06);box(g,.3,.07,.22,hd,0,1.38,.0);box(g,.29,.13,.3,0xb04a2a,0,1.245,.05);box(g,.3,.05,.32,0x8a3820,0,1.185,.05);
  box(g,.09,.09,.26,0x222222,.34,.5,.16);box(g,.1,.1,.03,glow(0xfff6d0),.34,.5,.3)}
 else{cyl(g,.03,.03,.1,4,0x2a282b,-.36,.62,.16);box(g,.13,.18,.13,glow(0xffc060),-.36,.48,.16);box(g,.17,.04,.17,0x2a282b,-.36,.59,.16);cyl(g,.17,.36,.66,7,0xefe6cf,0,.68,0);box(g,.3,.29,.26,skin,0,1.07,.02);cone(g,.27,.44,7,0xd6ccb6,0,1.24,-.04);box(g,.5,.09,.3,red,0,.94,0);box(g,.15,.55,.05,red,.1,.68,-.26,.25)}
 for(const s of [-1,1]){box(g,.05,.05,.02,0x1d1a1f,s*.07,1.08,.16)}
 const arm=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.27,.88,0);g.add(l);box(l,w?.17:.12,.44,w?.2:.14,w?0x7d8d98:0xe0d6bc,0,-.2,0);return l});
 return {g,legs,arm}});
const blob=add(scene,new T.CircleGeometry(.3,20),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.28,depthWrite:false}),0,0,0,-Math.PI/2);

/* weather */
const rain=(()=>{const v=[];for(let i=0;i<260;i++){const x=rnd(-14,14),y=rnd(-8,10),z=rnd(-14,14);v.push(x,y,z,x-.04,y+.5,z)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));const m=new T.LineSegments(g,new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.38}));m.frustumCulled=false;scene.add(m);return m})();
let rainOn=false,breathOn=false;
const embers=[...Array(54)].map((_,q)=>{const ash=q%3>0,m=box(F,ash?.09:.05,.02,ash?.07:.05,glow(ash?0xa8a296:0xff8a3c),0,0,0);m.userData=[rnd(-17,18),rnd(0,9),rnd(-12,5),rnd(0,6),q%3>0];return m});

/* three lanes across the yard: wyrm-fire in one story, shorting crane rails in the other */
const LANE=[-3.33,0,3.33],ZONE=[-15,-6.5],ORDER=[0,1,2,1],WARN=1.25,BEAT=2.55;  // sweeps back and forth: aim and inhale for WARN, then burn
const lane={hot:0,next:1,burning:false,warn:0,beat:-1,roar:false};
const lanes=LANE.map((z,i)=>{const mid=(ZONE[0]+ZONE[1])/2,len=ZONE[1]-ZONE[0];
 const warn=add(scene,new T.PlaneGeometry(len,3.1),new T.MeshBasicMaterial({color:0xff4a1f,transparent:true,opacity:.4,depthWrite:false}),OX+mid,.02+i*.001,z,-Math.PI/2);
 for(const s of [-1,1])box(K,len,.05,.09,0x55605d,mid,.03,z+s*.8);for(let q=0;q<9;q++)box(K,.14,.03,2,0x8c6a45,ZONE[0]+.4+q*.96,.015,z);
 const fl=new T.Group(),sp=new T.Group(),la=new T.Group();F.add(fl);K.add(sp);N.add(la);for(const y of [.25,.8,1.35])for(const o of [-1.1,0,1.1])box(la,len,.05,.05,glow(HOT),mid,y,z+o);for(const e of ZONE)for(const o of [-1.1,0,1.1])box(N,.12,1.6,.12,0x26305a,e,.8,z+o);halo(la,HOT,len*1.15,4,mid,.03,z,-Math.PI/2,0,.8);
 for(let q=0;q<22;q++){const x=ZONE[0]+.3+q*len/22,zz=z+rnd(-1.2,1.2);cone(fl,rnd(.3,.5),rnd(1.1,1.9),5,glow(q%3?0xff6a1f:0xffc23d),x,.7,zz)}
 for(let q=0;q<26;q++)box(sp,rnd(.3,.7),.05,.05,glow(q%2?0xffffff:0x9fe6ff),ZONE[0]+rnd(.2,len-.2),rnd(.1,1.2),z+rnd(-.9,.9),rnd(0,3),rnd(0,3),rnd(-1,1));
 const rim=nest(scene,OX+mid,.05,z),rimM=new T.MeshBasicMaterial({color:0xffd257});for(const q of [-1,1]){box(rim,len,.05,.1,rimM,0,0,q*1.55);box(rim,.1,.05,3.2,rimM,q*len/2,0,0)}
 return {warn,rim,rimM,len,fl,sp,la,z}});
const breath=add(scene,new T.CylinderGeometry(.7,.12,1,7,1,true),glow(0xff8a2f));

/* ---------- sound ---------- */
let ac=null,mute=false;
const tone=(f,d,type='sine',vol=.15,to=f)=>{if(!ac||mute)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)};
const chime=()=>[262,524,629,786,1310].forEach((f,i)=>tone(f,3.2-i*.4,'sine',.12/(1+i*.6)));

/* ---------- words ---------- */
/* who says what, by room. The bard: ballad verse, heavy on alliteration. The watchman: a grumbling statement to the police. The Sentinel: log entries */
const LINES=[["In a donjon full deep was the stranger cast, and no door was there to it.",
  "Three warders there walked, with wakeful eyes, and would let no wight pass.",
  "Then gaped there a pit, grim and groundless, with stones strewn about it.",
  "Then a wall, all of stone, and never a way through. This I swear.",
  "Fallen lay the bridge. There lives no man of mother born might leap it.",
  "Beyond lay a great wyrm, and with its breath it burned all the yard.",
  "The stranger smote the bell, and the wyrm waxed heavy, and slept.",
  "And sleeping it stirred, and stretched its long back from brink to brink.",
  "On the last gate was a rune: that no living hand should lift the latch.",
  "A cart stood there, and a nag long dead. How the stranger fared on, I wot not.",
  "",
  "So came the stranger to market, and got there a bow, for ten gold owing.",
  "Then dry was the stranger's throat, and to the tavern they went, to drink.",
  "Then came knights, all in iron, with sword and shield. And the stranger stood alone.",
  "Hear now what went before. Bowless the stranger came, with never a penny.",
  "Ten gold the stranger paid for that bow. So have I ever sung it."],
 ["Cell two. The key's meant to be on the hook. It's never on the hook.",
  "I had Terry, Col and the new lad on that corridor. Don't ask me what they were doing.",
  "That's only the drain. There's steps, for the council, when they bother.",
  "That's a fire door, that. We prop it open so people can smoke.",
  "The walkway? Came down in the storm. I rang them about it twice.",
  "It was the crane. It's had a short on it since August, it spits all over.",
  "Power went about ten to two. I'd got the kettle on, that's how I know.",
  "Then the jib came round on its own. There was a fair bit of wind.",
  "That gate had a padlock on it. I put it on myself.",
  "They've had my car. XR2i, that. I'd only washed it Sunday.",
  "They'll have been doing seventy on that flyover. In that rain. On my tyres.",
  "The market, that'll be where they got the gun. You want to talk to the surplus bloke.",
  "Then they've gone in the Crane and ordered a pint. With the whole town out looking.",
  "Your lot turned up then. Shields, batons, vans, everything.",
  "This is before all that. They were just hanging round the stalls, after free apples.",
  "They paid for it, did they? Nobody told me that."],
 ["Cell 9. Sealed three hundred and twelve years. Occupied.",
  "Patrol: three units. Escapes logged: none.",
  "Maintenance shaft. No light. The machine entered it.",
  "Door 4 opens to registered hands. It opened.",
  "Span missing. Machine on near side, 02:13:04. Machine on far side, 02:13:04.",
  "Gantry DRAGON-6 active. Sweeping the dock with cutting lasers.",
  "Audio, 02:15. A bell. Gantry offline.",
  "Gantry arm rotated. Machine crossed on the arm.",
  "Gate 6 admits machines only. One was presented.",
  "One hover car taken from the depot. Driver: none recorded.",
  "Route: the old flyover. Condemned. Vehicle did not slow down.",
  "Phaser issued at the market. Fee: ten. Status: unpaid.",
  "Machine entered a bar. It has no mouth.",
  "Recovery units sent: all.",
  "Earlier entry. Same machine. Weapons: none. Credit: 0.",
  "Fee: ten. Status: paid. Record amended. Cause unknown."]];
const scenePos=()=>S.early?(S.deal>1?15:14):S.mkt?(amb.phase===2?13:S.marks>4?12:11):S.drive?10:S.room===4&&S.far?9:S.room<5?S.room:5+S.step;
const HINTS=[()=>!S.un.eye?["Walk right with D or the right arrow. Jump the log with Space, then try the door."]:S.key?["The door is open. In Isometric, walk down and to the right to go through it."]:["From the side, one wall of this room is always missing. Go into Eyes, turn round and look at it.","The key is on the wall near the door, opposite the bed. Walk up to it and press E."],
 ()=>["In Isometric you can move in every direction. Wait for a guard to pass, then walk around behind them."],
 ()=>["In Isometric these stones are too far apart to jump. What happens to that distance when you look from the side?"],
 ()=>S.un.who?S.un.fut?["The Sentinel comes from a time when this way out is still working. Choose the Sentinel."]:["Each barrier exists in only one story. Swap with Q in front of it, walk through, then swap for the next one."]:["Walk up to the wall."],
 ()=>["No jump will cover this gap, in any view. Only one version of you doesn't need to jump.","Be the Sentinel's robot, face the far side near the edge, and Blink. A ring shows where you'll land."],
 ()=>["From the side, every lane is the same lane, so use Isometric. Amber fills a lane before it burns. The fire sweeps across and back, one lane at a time, so follow along behind it.","The bell stands at the back of the yard. Only the bard remembers that it rings."],
 ()=>["Walk around the standing stone and look at the side that faces away from you. You need Eyes for that.","A stone can\'t turn anything. In the watchman\'s story it\'s a control box."],
 ()=>["The arm now spans the gap, but far away in the distance. You crossed the pit the same way."],
 ()=>["In the bard's story there's a rune on the gate. Look at it.","No living hand can open it. In whose story is your hand not a living one?"]];
HINTS.push(()=>["The way on is blocked, so take the road. Only the watchman and the Sentinel remember anything you could drive.","From the side you can only ever stand in front of a car. Use Isometric or Eyes, walk up to it and press E."],
 ()=>["The hatchback grips the road but needs one. The hover car floats over gaps, but it slides, and the checkpoints are shut in its time.","Isometric shows you the bends and the gaps. Eyes shows you what's inside the tunnel."]);
HINTS.push(()=>S.deal<2?["Only the bard remembers you stopping here. In the bard's story, walk up to the armorer's stall and press E.","No gold? The armorer will take a promise. Talk to them again."]:S.marks<5?["The range is to the right, past the tavern. Stand at the rope, switch to Eyes and shoot all five targets.","Bow: hold the mouse button or F to draw, then let go. The handgun and the phaser fire straight away. Two of the targets move."]:["You've done all you can here."],
 ()=>["Go back to the left and walk up to the tavern."],()=>["Shoot. It won't stop them."]);
HINTS.push(()=>S.jam?["It has your gold and you can see the pepper. Give it a kick."]:S.pep?["You have pepper. Somebody in the bard's story would pay a lot for that."]:S.gold>=10?["You have ten gold. The armorer will talk to you now."]:S.sold?["Apples won't get you to ten gold. Something cheap in one century can be precious in another.","Pepper is worth ten gold to the bard's grocer. In the Sentinel's story there's a machine that sells it, in the far corner of the square: right, and away from the stalls."]:S.bag?["The bard's grocer is short of fresh fruit. You have fruit."]:["The bard's grocer pays for fresh fruit. The watchman's greengrocer knows where there's some going free.","The arcade is off the left side of the square. It's only shut in the watchman's story. Walk in as somebody else, then switch."],
 ()=>["You have a weapon. Go and see the stranger at the tavern, in the bard's story."]);
const NAMES=['The bard','The watchman','The Sentinel'];
let noteT=0,hintN=0;
let sayT=0,saidT='';
/* words never stay long: a few seconds, a little more for longer lines */
const note=(t,s=5)=>{s=Math.min(s+1,2.6+t.length/17);$('note').textContent=t;$('note').hidden=!t;noteT=s};
/* what you're carrying. The same thing goes by a different name in each story */
const ICON={key:'<circle cx="11" cy="16" r="6"/><path d="M17 16h12M25 16v5M29 16v4"/>',bow:'<path d="M9 3c13 5 13 21 0 26"/><path d="M9 3v26" stroke-width="1.2"/><path d="M4 16h24M24 12l4 4-4 4"/>',gun:'<path d="M3 9h26v6H17l-2 4h-4l-1 9H4l2-13H3z" fill="currentColor" stroke-width="1"/>',
 phaser:'<path d="M3 13c0-4 5-5 11-5l15 3v3l-15 2-2 3 1 8H6l1-10c-3 0-4-2-4-4z"/><path d="M13 12h9"/>',gold:'<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="5" fill="currentColor"/>',apples:'<path d="M6 13h20l-2 16H8z"/><circle cx="12" cy="9" r="4" fill="currentColor"/><circle cx="20" cy="9" r="4" fill="currentColor"/>',pepper:'<path d="M10 12h12l2 17H8z"/><path d="M10 12c0-9 12-9 12 0z" fill="currentColor"/><path d="M13 20h.1M19 20h.1M16 24h.1"/>',coin:'<circle cx="16" cy="16" r="11"/><path d="M10 16h12"/>',ale:'<path d="M7 11h14v17H7zM21 14h5v9h-5"/><path d="M7 11c-2-5 4-7 6-4 3-4 9-2 8 4z" fill="currentColor"/>',mug:'<path d="M7 9h14v19H7zM21 13h5v9h-5"/>'};
let packed='';
const pack=()=>{const l=[];if(S.key&&S.room===0)l.push(['key','Key']);if(S.deal>1)l.push([['bow','gun','phaser'][S.world],['Bow','Handgun','Phaser'][S.world]]);if(S.debt)l.push(['coin','Owe '+S.debt]);if(S.early){l.push(['gold','Gold '+S.gold]);if(S.bag)l.push(['apples','Apples']);if(S.pep)l.push(['pepper','Pepper'])}if(amb.phase===1&&amb.ale>1)l.push(amb.ale===2?['ale','Ale']:['mug','Empty']);
 const k=l.join('|');if(k===packed)return;const had=packed.split('|');packed=k;$('pack').hidden=!l.length;$('pack').innerHTML=l.map(i=>`<li class="${had.includes(i.join())?'':'got'}"><svg viewBox="0 0 32 32" aria-hidden="true">${ICON[i[0]]}</svg>${i[1]}</li>`).join('')};
const hud=()=>{document.documentElement.classList.toggle('watch',S.world===WATCH);document.documentElement.classList.toggle('sent',S.world===SENT);
 $('say').children[0].textContent=amb.mixed?'All three':NAMES[S.world];$('say').children[1].textContent='“'+(amb.mixed?'That\'s not how I remember it.':LINES[S.world][scenePos()])+'”';{const t=$('say').textContent;if(t!==saidT){saidT=t;sayT=2.5+t.length/22;$('say').classList.remove('gone')}}
 [0,1,2].forEach(i=>$('v'+i).setAttribute('aria-pressed',S.view===i));[0,1,2].forEach(i=>$('w'+i).setAttribute('aria-pressed',S.world===i));$('aim').hidden=S.view!==EYE||!S.play||S.drive;document.documentElement.classList.toggle('drive',S.drive);$('mph').hidden=!S.drive;$('v0').hidden=S.drive;
 pack();$('v1').hidden=!S.un.iso;$('v2').hidden=!S.un.eye;$('w1').hidden=$('sep').hidden=!S.un.who;$('w0').hidden=!S.un.who||S.drive;$('w2').hidden=!S.un.fut;$('bar').hidden=!S.un.eye};
const unlock=(k,ids,text)=>{if(S.un[k])return;S.un[k]=true;hud();note(text,14);tone(523,.5,'triangle',.1);tone(784,.9,'triangle',.08);ids.forEach(i=>$(i).classList.add('new'))};
const touch=matchMedia('(pointer:coarse)').matches,by=(key,name)=>touch?'Tap '+name:'Press '+key;
const goStep=n=>{if(n>S.step){S.step=n;hintN=0;drawPanel();hud()}};
const enter=n=>{if(n>S.room){S.room=n;hintN=0;hud();if(n===5)note(['Across the gulf, something vast lifts its head.','The crane rails ahead are spitting sparks.','Something is guarding the dock.'][S.world],6)}};
/* caught, burned or fallen: back to the start of the obstacle */
const back=(x,t)=>{P.p.set(x,0,0);P.v.set(0,0,0);P.safe.copy(P.p);P.face=Math.PI/2;fy=0;P.stun=.35;tone(150,.45,'square',.09,50);if(t)note(t,5);const f=$('flash');f.classList.remove('go2');void f.offsetWidth;f.classList.add('go2')};

/* ---------- switching ---------- */
let bank=0;
const Q=()=>{const q=new T.Quaternion(),m=new T.Matrix4();
 if(S.view===EYE)return q.setFromEuler(new T.Euler(P.pitch,P.yaw,bank,'YXZ'));
 return q.setFromRotationMatrix(m.lookAt(S.view===SIDE?V(0,0,1):V(1,1,1),V(),V(0,1,0)))};
const aspect=()=>innerWidth/innerHeight;
/* the yard is wider than the rooms: pull back so the wyrm is in the picture */
const ramp=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
let Z=0;                                  // close-up, for checking the art
const goal=()=>{if(Z&&S.view!==EYE)return {H:Z,l:Math.log(Math.tan(.005)),ox:0,oy:.75,oz:0,q:Q()};if(S.view===EYE)return {H:.07,l:Math.log(Math.tan(S.drive?.66:amb.phase===2?.5:.62)),ox:0,oy:1.15,oz:0,q:Q()};
 const a=aspect();if(S.drive){const e=roadAt(rs+2+Math.min(5,Math.hypot(P.v.x,P.v.z)*.22)).p.sub(P.p);return {H:Math.min(40,Math.max(27,27/a)),l:Math.log(Math.tan(.005)),ox:e.x,oy:.5,oz:e.z,q:Q()}}
 const y=ramp(68,73,P.p.x)*(1-ramp(96,102,P.p.x)),n=Math.min(1,a/1.5),l=Math.log(Math.tan(.005)),q=Q();
 return S.view===SIDE?{H:Math.min(24,Math.max(12,18/a))+4*y,l,ox:2.4*Math.min(1,a)+4*y*n+(a<1?3:0)*ramp(56,58,P.p.x)*(1-ramp(64,67,P.p.x)),oy:1.2+y,oz:0,q}:{H:(Math.min(28,Math.max(15,20/a))+5*y)*(amb.phase===1?.62:1),l,ox:5.6*y*n,oy:1.2-1.1*y,oz:-6.2*y*n,q}};
let from=null,was=SIDE,vt=1,now=goal(),fy=0,wt=1;
/* if a switch leaves you inside something, slide to the nearest standing room */
const unstick=()=>{if(!solids().some(b=>hit(b)))return;const o=P.p.clone();for(let d=.1;d<4;d+=.1)for(const [x,z] of flat()?(S.step>1?[[d,0]]:[[d,0],[-d,0]]):[[-d,0],[d,0],[0,d],[0,-d]]){P.p.set(o.x+x,o.y,o.z+z);if(!solids().some(b=>hit(b))&&under().length)return}P.p.copy(P.safe)};
const setView=(v,auto)=>{if((cineT>=0||amb.phase)&&!auto)return;if(S.drive&&v===SIDE)return note('Not while you\'re driving. With no depth, there\'s no road ahead.',3);if(!S.play||cutting||v===S.view||(v===EYE&&!S.un.eye)||(v===ISO&&!S.un.iso))return;$('v'+v).classList.remove('new');was=S.view;from={...now,q:now.q.clone()};vt=calm?1:0;vdur=.95;if(v===EYE){P.yaw=P.face+Math.PI;P.pitch=-.05}
 if(v!==EYE&&document.pointerLockElement)document.exitPointerLock();
 S.view=v;if(!S.drive)unstick();
 if(v===EYE&&S.room===0&&!S.key)note(touch?'Drag to look around. Which wall could you never see before?':'Click, then move the mouse to look around (or use the arrow keys). Which wall could you never see before?',9);tone(220+v*90,.25,'triangle',.08,330+v*90);hud()};
let oldW=BARD;
const known=w=>w===BARD||(w===WATCH?S.un.who:S.un.fut);
const setWorld=(w,auto)=>{if((cineT>=0||amb.phase)&&!auto)return;if(S.drive&&w===BARD)return note('The bard has no word for this.',3);if(!S.play||cutting||w===S.world||!known(w))return;for(const i of [0,1,2])$('w'+i).classList.remove('new');oldW=S.world;S.world=w;wt=calm?1:0;if(!S.drive)unstick();
 if(S.room===3)note(['','The same night, as the watchman tells it.','Far in the future. Here, you\'re a robot.'][w],5);
 [[180,90],[420,840],[880,1760]].forEach(([a,b],i)=>i===w&&tone(a,.5,i===2?'square':'sine',i===2?.04:.1,b));hud()};
const nextWorld=()=>{let w=S.world;do w=(w+1)%3;while(!known(w)||S.drive&&w===BARD);setWorld(w)};

/* ---------- acting: you can only touch what you can see ---------- */
const THINGS=[{at:V(408,1.1,-2.9),r:2.1,on:()=>S.mkt&&!cutting&&!amb.phase,say:()=>S.world!==BARD?null:S.early?S.deal<2&&S.gold>=10?'Buy the bow for ten gold':'Talk to the armorer':['Talk to the armorer','Promise to pay ten gold','Talk to the armorer'][S.deal],go(){S.early?buyBow():deal()}},
 {at:V(417,1.1,-2.9),r:2.1,on:()=>S.mkt&&!amb.phase,say:()=>S.early?trade().say:S.world!==BARD?null:'Talk to the grocer',go(){if(S.early)return trade().go();note(S.deal>1?'“Thou hast sworn ten gold to that one? God help thee. The last to do so is yet in the stocks.”':'“No coin, no neeps. Try the armorer, who will sometimes lend upon an oath.”',7)}},
 /* the shutter, the heap, the machine */
 {at:V(396,1.1,14),r:3,on:()=>S.early&&!amb.phase&&P.p.x>396,say:()=>S.world===WATCH?'Try the shutter':null,go(){tone(140,.3,'square',.07,70);note('Locked. Through the bars you can see a heap of apples at the far end.',6)}},
 {at:V(373.5,.8,12.2),r:3.4,on:()=>S.early&&!amb.phase,say:()=>S.world!==WATCH?null:S.bag?'Look at the apples':'Fill a bag with apples',go(){if(S.bag)return note('One bag is as much as you can carry.',4);S.bag=1;hintN=0;tone(330,.25,'triangle',.1,440);hud();note('A bag of apples, a bit past their best. They cost nothing here.',6)}},
 {at:V(455,1.1,17.6),r:2.4,on:()=>S.early&&!amb.phase,say:()=>S.world!==SENT?null:S.jam?'Kick the machine':S.gold&&!S.pep&&!S.spice?'Buy pepper for one gold':'Look at the vending machine',go(){machine()}},
 {at:V(427,1.1,-2.9),r:2.5,on:()=>S.mkt&&!amb.phase,say:()=>S.world!==BARD?null:'Talk to the innkeeper',go(){if(S.early)return note('“No coin, no ale. Seekest thou work? Ask the hooded one, yonder.”',7);note('“The wyrm? Ring a bell and it sleepeth like a babe. But thou must go nigh it to ring it.”',8)}},
 {at:V(430.4,1.1,-.9),r:1.9,on:()=>S.early&&!amb.phase,say:()=>S.world!==BARD?null:'Talk to the stranger',go(){S.met=true;note(S.deal<2?'“There is ever work for one with their own arms and armour. Thou hast neither. Come again when thou hast.”':'“A bow. Good. Now get thee some armour, and I\'ll tell thee the work.” (That\'s as far as this story goes, for now.)',9)}},
 {at:V(68.7,.9,-2.6),r:2.3,on:()=>S.room===4&&!S.drive,say:()=>['Look at the cart','Get in the car','Get in the hover car'][S.world],go(){
  if(S.world===BARD)return note('The horse is dead. Somebody else might remember a better ride.');
  if(flat())return note('From the side, all you can do is stand in front of it. Switch to a view with depth to get in.',6);
  tone(70,.5,'sawtooth',.08,120);cutTo(beginDrive)}},
 {at:V(7,1.2,2.9),r:1.7,n:V(0,0,-1),on:()=>!S.key,say:()=>'Take the key',go(){S.key=true;hintN=0;chime();unlock('iso',[],'');setView(ISO);note('New view: Isometric. '+(touch?'Use the stick':'Use WASD')+' to walk in any direction.',12);hud()}},
 {at:V(82,1,-4.2),r:1.7,say:()=>['Ring the bell','Try the siren','Try the emitter'][S.world],go(){
  if(S.world===SENT)return note('A tone emitter, silent for centuries. Someone older might remember how to sound it.');
  if(S.world===WATCH)return note('A shift siren. Its wire was cut years ago.');
  chime();bellT=3;if(S.step<1){goStep(1);note('Across the gulf, the wyrm lowers its head.')}}},
 {at:V(87,1,-1.5),r:1.6,n:V(0,0,-1),say:()=>S.world===BARD?'Read the stone':S.world===SENT?'Read the label':S.step===1?'Pull the lever':'Check the controls',go(){
  if(S.world===SENT)return note('A museum piece. The lever fused long ago. It must have worked once.');
  if(S.world===BARD)return note('“Ere the wyrm will turn, it must sleep. Ring thou the bell.”',6);
  if(S.step<1){tone(90,.4,'square',.06);return note('The motor strains, then trips. Something heavy is holding the jib.')}
  if(S.step>1)return note('The jib has already turned.');
  goStep(2);swing=calm?1:0;tone(48,4,'sawtooth',.14,70);note('Something very large is moving behind you.',6)}},
 {at:V(102.8,1,0),r:1.5,wide:true,say:()=>['Look at the rune','Try the gate',null][S.world],go(){note(S.world?'Padlocked. The watchman is quite sure about that.':'The rune is a hand with no lines on its palm. No living hand would fit it.',7)}}];
let bellT=0,swing=-1,near=null;
const camPos=V();
const look=()=>{near=null;let blind=false;for(const t of THINGS){const d=t.at.clone().sub(P.p);d.y-=P.p.y<t.at.y?Math.min(1,d.y):0;if(flat()||t.wide)d.z=0;if(d.length()>t.r||!t.say()||(t.on&&!t.on()))continue;
  const to=camPos.clone().sub(t.at).normalize();if(t.n&&t.n.dot(to)<.15){blind=true;continue}
  if(S.view===EYE&&to.negate().dot(V(0,0,-1).applyQuaternion(cam.quaternion))<.55)continue;near=t}
 const b=$('act');if(near){b.textContent=near.say()+(touch?'':' (E)');b.hidden=false}else b.hidden=true;
 if(blind&&!near&&S.step<2&&S.view!==EYE&&S.room===5&&$('note').hidden)note('There\'s something on the far side. You can\'t touch what you can\'t see.',3)};
const act=()=>{if(S.play&&near)near.go()};

/* ---------- input ---------- */
const keys={},stick={x:0,y:0};
const release=()=>{for(const k in keys)keys[k]=false};
addEventListener('keydown',e=>{if(cineT>=0&&!e.repeat&&(wheel?['Escape']:['Space','Enter','Escape']).includes(e.code)){e.preventDefault();return skipCine()}if(!S.play||e.ctrlKey||e.metaKey||e.altKey)return;const c=e.code;if(c==='Space'||c.startsWith('Arrow'))e.preventDefault();keys[c]=true;if(e.repeat)return;
 if(c==='Digit1')setView(0);if(c==='Digit2')setView(1);if(c==='Digit3')setView(2);if(c==='KeyQ')nextWorld();if(c==='KeyE')act();if(c==='KeyF')S.mkt&&S.deal>1&&S.view===EYE?fireDown():blink();if(c==='Space')jump()});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyF')fireUp();if(e.code==='Space'&&S.play)e.preventDefault()});addEventListener('blur',release);
let want=0,late=0;                        // a jump pressed slightly early or late still counts
const jump=()=>{if(S.play&&!S.drive&&!amb.phase)want=.14};
const tryJump=dt=>{want-=dt;late=P.ground?.1:late-dt;if(want>0&&late>0&&P.stun<=0){want=late=0;P.v.y=6;P.ground=false;tone(240,.15,'triangle',.06,420)}};
const turn=(x,y)=>{if(S.drive)return;P.yaw-=x;P.pitch=Math.max(-1.35,Math.min(1.35,P.pitch-y))};
let drag=null;const cv=$('c');
cv.addEventListener('pointerdown',e=>{cv.focus();if(S.view!==EYE||!S.play||S.drive)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};if(e.pointerType==='mouse'&&e.button===0&&S.mkt&&S.deal>1)fireDown();if(e.pointerType==='mouse')try{const r=cv.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(_){}});
addEventListener('pointermove',e=>{if(S.view!==EYE||!S.play)return;if(document.pointerLockElement)turn(e.movementX*.0025,e.movementY*.0025);else if(drag&&drag.id===e.pointerId){turn((e.clientX-drag.x)*.006,(e.clientY-drag.y)*.006);drag.x=e.clientX;drag.y=e.clientY}});
for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(e.pointerType==='mouse'||e.target===$('shoot'))fireUp();if(drag&&drag.id===e.pointerId)drag=null});
{const s=$('stick'),k=s.firstElementChild;const mv=e=>{const r=s.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;const l=Math.max(1,Math.hypot(x,y));stick.x=x/l;stick.y=y/l;k.style.transform=`translate(${stick.x*36}px,${stick.y*36}px)`};
 s.addEventListener('pointerdown',e=>{s.setPointerCapture(e.pointerId);mv(e)});s.addEventListener('pointermove',e=>{if(s.hasPointerCapture(e.pointerId))mv(e)});
 for(const n of ['pointerup','pointercancel'])s.addEventListener(n,()=>{stick.x=stick.y=0;k.style.transform=''})}
$('jump').addEventListener('pointerdown',jump);$('shoot').addEventListener('pointerdown',e=>{e.preventDefault();fireDown()});$('skipc').addEventListener('click',()=>skipCine());$('blink').addEventListener('pointerdown',()=>blink());
const tap=(id,f)=>$(id).addEventListener('click',()=>{f();cv.focus()});
[0,1,2].forEach(i=>tap('v'+i,()=>setView(i)));[0,1,2].forEach(i=>tap('w'+i,()=>setWorld(i)));tap('act',act);
tap('hint',()=>{const h=HINTS[scenePos()]();note(h[hintN++%h.length],9)});tap('snd',()=>{mute=!mute;$('snd').textContent=mute?'Sound off':'Sound on'});

/* ---------- blink: the robot's short teleport ----------
   straight ahead, up to REACH, over gaps but never through anything solid, and only onto firm ground */
const REACH=7.5,camLag=V();let cool=0;
const blinkTo=()=>{const fx=flat()?Math.sign(Math.sin(P.face))||1:S.view===EYE?-Math.sin(P.yaw):Math.sin(P.face),fz=flat()?0:S.view===EYE?-Math.cos(P.yaw):Math.cos(P.face),bs=solids(),q=V();let best=null;
 for(let d=.25;d<=REACH;d+=.25){q.set(P.p.x+fx*d,P.p.y+.02,P.p.z+fz*d);if(bs.some(b=>hit(b,q)))break;if(d<1.5)continue;
  const g=bs.find(b=>q.x>b[0]+.25&&q.x<b[1]-.25&&(flat()||(q.z>b[4]+.25&&q.z<b[5]-.25))&&b[3]<=P.p.y+.05&&b[3]>P.p.y-1.4);if(g)best={p:V(q.x,g[3],q.z),b:g}}
 return best};
const jammed=t=>S.step<2&&t.b!==A&&t.p.x>A[1];
const mark=nest(scene,0,0,0);add(mark,new T.RingGeometry(.3,.38,28),new T.MeshBasicMaterial({color:CY,side:T.DoubleSide,fog:false}),0,.035,0,-Math.PI/2);const markG=halo(mark,CY,1.7,1.7,0,.03,0,-Math.PI/2,0,.6);const markP=add(mark,new T.CylinderGeometry(.3,.3,1.2,20,1,true),new T.MeshBasicMaterial({color:CY,transparent:true,opacity:.16,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}),0,.62,0);
const ghosts=[...Array(7)].map(()=>{const g=nest(scene,0,0,0);const m=halo(g,CY,1,1.9,0,.7,0,0,0,0),n=halo(g,HOT,1,1.9,0,.7,0,0,Math.PI/2,0);return {g,m,n,a:0}});
const canBlink=()=>S.play&&!S.drive&&!(S.mkt&&S.deal>1&&S.view===EYE)&&S.world===SENT&&S.un.blink;
const blink=()=>{if(!canBlink()||cool>0||P.stun>0)return;const t=blinkTo();
 if(!t){tone(200,.15,'square',.05,120);return note('Nothing to land on within range. Face solid ground and get closer.',3)}
 if(jammed(t)){tone(120,.3,'square',.06,60);return note('The gantry is jamming the jump. It has to be turned aside first.',4)}
 const o=P.p.clone();ghosts.forEach((g,i)=>{g.g.position.copy(o).lerp(t.p,i/6);g.a=.35+.65*i/6});P.p.copy(t.p);P.v.set(0,0,0);P.ground=true;fy=S.view===EYE?t.p.y:fy;if(S.view!==EYE&&!calm)camLag.add(o.sub(t.p).setY(0));
 cool=.55;tone(1500,.22,'sawtooth',.05,180);tone(300,.35,'sine',.09,1500)};
const blinkFx=dt=>{cool=Math.max(0,cool-dt);camLag.multiplyScalar(Math.exp(-dt*7));ghosts.forEach(g=>{g.a=Math.max(0,g.a-dt*2.2);g.g.visible=g.a>0;g.m.material.opacity=g.a;g.n.material.opacity=g.a*.7});
 const t=canBlink()&&P.stun<=0?blinkTo():null;markOn=!!t&&!jammed(t);if(markOn){mark.position.copy(t.p);markG.material.opacity=.45+.25*Math.sin(clock*6)}$('blink').hidden=!canBlink()};
let markOn=false;

/* ---------- the road ----------
   After the bridge you drive. It's one elevated road, told by two witnesses: a hot hatch in the watchman's story, a hover car
   in the Sentinel's. The bard has no word for either. Side view is off: with no depth you'd only ever be in front of a car.
   s: distance along the road.  o: distance to the right of its middle.  Heading PI/4 is straight up the isometric screen. */
const RW=5.4,EDGE=4.35,ROADEND=960,GAPS=[[262,280],[690,708],[782,800]],GATES=[410],TUNNEL=[440,560];
const PATH=(()=>{const k=[[0,0],[60,0],[100,.75],[130,.75],[185,-.75],[215,-.75],[250,0],[300,0],[340,.9],[360,.9],[395,0],[460,0],[490,.6],[510,.6],[545,0],[570,0],[610,-1],[640,-1],[675,0],[810,0],[840,.8],[855,.8],[900,-.4],[940,0],[1100,0]],o=[];let x=1200,z=600,j=0;
 for(let i=0;i<=1040;i++){while(i>k[j+1][0])j++;const [a,p]=k[j],[b,q]=k[j+1],t=(i-a)/(b-a),h=Math.PI/4-(p+(q-p)*t*t*(3-2*t));o.push({x,z,h,y:1.3*Math.sin(i/38)*Math.sin(i/171)});x-=Math.sin(h);z-=Math.cos(h)}return o})();
const roadAt=(s,o=0)=>{const i=Math.max(0,Math.min(PATH.length-2,Math.floor(s))),f=s-i,a=PATH[i],b=PATH[i+1],h=a.h+(b.h-a.h)*f;return {h,p:V(a.x+(b.x-a.x)*f+Math.cos(h)*o,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f-Math.sin(h)*o)}};
const inGap=s=>GAPS.find(([a,b])=>s>a&&s<b);
const roadG=[null,nest(W[1],0,0,0),nest(W[2],0,0,0)],ROADLIT=[[],[],[]];
/* thousands of small painted boxes, joined into a few meshes */
const batches={},paintMat={lit:new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}),glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})},tint=new T.Color();
const quad=(w,m,s,a,b,c,d,col)=>{const k=[w,m,Math.floor(s/80)].join(),q=batches[k]||(batches[k]={w,m,v:[],n:[],c:[],o:a.clone()});const n=b.clone().sub(a).cross(d.clone().sub(a)).normalize();tint.set(col);for(const p of [a,b,c,a,c,d]){q.v.push(p.x-q.o.x,p.y-q.o.y,p.z-q.o.z);q.n.push(n.x,n.y,n.z);q.c.push(tint.r,tint.g,tint.b)}};
const slab=(w,m,s,c,a,b,h,yaw,col,lift=0)=>{const cs=Math.cos(yaw),sn=Math.sin(yaw),P_=(x,y,z)=>V(c.x+x*cs+z*sn,c.y+y+lift,c.z-x*sn+z*cs),X=a/2,Z_=b/2,Y=h/2,p=[P_(-X,-Y,Z_),P_(X,-Y,Z_),P_(X,Y,Z_),P_(-X,Y,Z_),P_(-X,-Y,-Z_),P_(X,-Y,-Z_),P_(X,Y,-Z_),P_(-X,Y,-Z_)];
 for(const f of [[0,1,2,3],[5,4,7,6],[1,5,6,2],[4,0,3,7],[3,2,6,7],[4,5,1,0]])quad(w,m,s,p[f[0]],p[f[1]],p[f[2]],p[f[3]],col)};
const strip=(w,m,s,l,a,b,y,col)=>{const e=(q,o)=>{const p=roadAt(q,o).p;p.y+=y;return p};quad(w,m,s,e(s,a),e(s,b),e(s+l,b),e(s+l,a),col)};
const upright=(w,m,s,l,o,a,b,col)=>{const e=(q,y)=>{const p=roadAt(q,o).p;p.y+=y;return p};quad(w,m,s,e(s,a),e(s+l,a),e(s+l,b),e(s,b),col)};
const bake=gs=>{for(const k in batches){const q=batches[k],b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(q.v,3));b.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));b.setAttribute('color',new T.Float32BufferAttribute(q.c,3));const m=new T.Mesh(b,paintMat[q.m]);m.position.copy(q.o);gs[q.w].add(m);delete batches[k]}};
{for(const w of [1,2]){const A_=[0,0x404246,0x2b3358][w];
 for(let s=0;s<1030;s+=2){if(inGap(s+1))continue;strip(w,'lit',s,2,-RW,RW,0,A_);strip(w,'lit',s,2,-RW,RW,-1.1,w===1?0x3c3b36:0x141a30);
  for(const q of [-1,1]){upright(w,'lit',s,2,q*RW,-1.1,w===1?.55:.2,w===1?(s%8<4?0xa7a598:0x8d8b7e):0x3a4668);if(w===2){upright(w,'glow',s,2,q*(RW+.02),.06,.16,s>TUNNEL[0]-20&&s<TUNNEL[1]?AM:q>0?CY:HOT);strip(w,'glow',s,2,q*(RW-.35),q*(RW-.2),.02,q>0?0x1c7f9c:0x8c2258)}else strip(w,'lit',s,2,q*(RW-.45),q*(RW-.28),.02,0xdcdac4)}
  if(s%8<4)strip(w,w===1?'lit':'glow',s,2,-.09,.09,.02,w===1?0xe9e7d2:0x55619a)}
 for(let s=20;s<1000;s+=40)if(!inGap(s)){const p=roadAt(s).p;p.y-=8.5;slab(w,'lit',s,p,2.4,2.4,15,PATH[s].h,w===1?0x4b4a43:0x1b2342)}
 /* street lights */
 for(let s=12,i=0;s<1010;s+=22,i++){if(inGap(s)||s>TUNNEL[0]-3&&s<TUNNEL[1]+3)continue;const q=i%2?1:-1,a=roadAt(s,q*(RW+.35)),t=roadAt(s,q*(RW-1.1)).p;
  slab(w,'lit',s,a.p,.14,.14,6,a.h,w===1?0x59594f:0x2f3a66,3);slab(w,'lit',s,a.p.clone().add(t).multiplyScalar(.5),1.5,.12,.1,a.h,w===1?0x59594f:0x2f3a66,6);slab(w,'glow',s,t,.7,.26,.1,a.h,w===1?0xffc777:0xbfeaff,5.9);
  if(w===1){ROADLIT[1].push([t.x,t.y+4,t.z,3.6]);halo(roadG[1],0xffa040,3.4,3.4,t.x,t.y+5.8,t.z,0,PATH[s].h,.4)}else halo(roadG[2],i%2?CY:HOT,8,8,t.x,t.y+.04,t.z,-Math.PI/2,0,.3)}
 /* the tunnel: a lid that hides the road from above */
 for(let s=TUNNEL[0];s<TUNNEL[1];s+=2){strip(w,'lit',s,2,-RW-.7,RW+.7,5.1,w===1?0x77766a:0x27315a);strip(w,'lit',s,2,-RW,RW,4.5,w===1?0x4c4b43:0x161d38);
  for(const q of [-1,1]){upright(w,'lit',s,2,q*RW,.2,4.5,w===1?(s%4?0x8d8b78:0x7b7a68):0x222b50);upright(w,'lit',s,2,q*(RW+.7),-1.1,5.1,w===1?0x5a594f:0x1c2446);if(s%12<4)upright(w,'glow',s,2,q*(RW-.06),2.9,3.1,w===1?0xffb861:q>0?CY:HOT)}
  if(w===1&&s%12===0){const p=roadAt(s+2).p;ROADLIT[1].push([p.x,p.y+3.4,p.z,2.4])}
  if(s%14===0){const p=roadAt(s,s%28?2.6:-2.8);slab(w,'lit',s,p.p,1.8,1.4,.8,p.h,w===1?0x6b6a5c:0x35427a,5.5)}}
 for(const s of TUNNEL){const p=roadAt(s);slab(w,'lit',s,p.p,RW*2+2,.6,1.2,p.h,w===1?0x99977f:0x3a4a86,5.2);if(w===2)slab(w,'glow',s,p.p,RW*2+2.1,.7,.1,p.h,AM,4.7)}
 /* checkpoints: shut in the future, open in the present */
 for(const s of GATES){for(const q of [-1,1]){const p=roadAt(s,q*(RW+.2));slab(w,'lit',s,p.p,.7,.9,3.4,p.h,w===1?0xb9b6a2:0x4b5a86,1.7)}
  if(w===1){const p=roadAt(s,-RW+.1);for(let i=0;i<8;i++)slab(1,'lit',s,p.p.clone().add(V(Math.cos(p.h)*i*.12,1.4+i*.62,-Math.sin(p.h)*i*.12)),.16,.16,.62,p.h,i%2?0xe8e4d4:0xc2281e);const k=roadAt(s-2,RW+1.4);slab(1,'lit',s,k.p,1.7,2,2.6,k.h,0x8a8872,1.1);slab(1,'glow',s,k.p,1.74,1.3,.7,k.h,0xf3e3a4,1.6)}
  else for(let i=0;i<5;i++){const p=roadAt(s);slab(2,'glow',s,p.p,RW*2,.08,.09,p.h,HOT,.45+i*.6)}}
 /* where the road has come down */
 for(const [a,b] of GAPS)for(const [s,d] of [[a,1],[b,-1]])for(let i=0;i<7;i++){const p=roadAt(s+d*rnd(-.1,1.3),-4.5+i*1.5);slab(w,'lit',s-1,p.p,rnd(.9,1.5),rnd(.7,2),.8,p.h+rnd(-.3,.3),A_,-.5);if(i%3===1)slab(w,'lit',s-1,p.p,.06,2,.06,p.h+rnd(-.4,.4),0x7a4a2e,-.7)}
 /* the city. Anything that would hide the road from the isometric camera is cut down until it doesn't */
 for(let s=-10;s<1040;s+=8)for(const q of [-1,1])for(const f of [0,1]){if(rnd()<.22)continue;const a=roadAt(Math.max(0,s),q*(f?rnd(27,44):rnd(13,20))),bw=rnd(6,11),bd=rnd(6,11),R_=Math.max(bw,bd)*.72;let top=w===1?rnd(-7,15):rnd(-6,30),ok=true;
  for(let i=0;i<PATH.length;i+=2){const dx=PATH[i].x-a.p.x,dz=PATH[i].z-a.p.z;if(dx*dx+dz*dz<(R_+RW+1.2)**2){ok=false;break}const t=-(dx+dz)*Math.SQRT1_2,l=Math.abs(dx-dz)*Math.SQRT1_2;if(l<R_+RW+1&&t>0)top=Math.min(top,(t-R_-RW-1)/1.42)}
  if(!ok||top<-13)continue;const c=V(a.p.x,(top-16)/2,a.p.z),hh=top+16,S_=Math.max(0,s),col=w===1?[0x6d6a5c,0x5b5a50,0x74503c,0x807c69][Math.floor(rnd(0,4))]:[0x1a2348,0x141b3a,0x232c58,0x2a2050][Math.floor(rnd(0,4))];slab(w,'lit',S_,c,bw,bd,hh,0,col);slab(w,'lit',S_,V(c.x,top+.25,c.z),bw+.3,bd+.3,.5,0,w===1?0x4a493f:0x2c3868);
  for(let y=top-1.6;y>Math.max(-15,top-(f?14:24));y-=w===1?2.2:1.7)for(const [ax,n] of [[0,bw],[1,bd]])for(let u=-n/2+1.2;u<n/2-.8;u+=w===1?1.9:1.5)for(const z of [-1,1]){if(rnd()>(w===1?.17:.34))continue;const ww=w===1?.45:.4,g_=w===1?[0xd9b45a,0x9fb088,0xe8d9a0][Math.floor(rnd(0,3))]:[CY,HOT,AM,0xffe6a8,0x5a6fd0][Math.floor(rnd(0,5))],h=w===1?.55:.22;
   const e=(uu,yy)=>ax?V(c.x+z*(bw/2+.05),y+yy,c.z+u+uu):V(c.x+u+uu,y+yy,c.z+z*(bd/2+.05));quad(w,'glow',S_,e(-ww,-h),e(ww,-h),e(ww,h),e(-ww,h),g_)}
  if(w===2&&rnd()<.4){const cc=[CY,HOT,AM][Math.floor(rnd(0,3))];for(const [x,z] of [[1,1],[1,-1],[-1,1]])slab(2,'glow',S_,V(c.x+x*bw/2,top-3,c.z+z*bd/2),.14,.14,6,0,cc)}
  if(w===1&&rnd()<.35)slab(1,'lit',S_,V(c.x+1,top+1.2,c.z-1),1.8,1.8,1.6,0,0x55544a)}}
 bake(roadG);
 const st=streets.clone();st.needsUpdate=true;st.repeat.set(44,44);const mid=PATH[480];box(roadG[1],1100,.1,1100,0x26281f,mid.x,-16,mid.z);box(roadG[2],1100,.1,1100,new T.MeshBasicMaterial({map:st}),mid.x,-16,mid.z);
 /* words painted on the road, and hung above it */
 const words=(w,s,a,b,fg)=>{const t=tex(256,256,g=>{g.fillStyle=fg;g.textAlign='center';g.font='700 92px "Arial Narrow",Arial,sans-serif';g.fillText(a,128,112,246);g.fillText(b,128,214,246)}),p=roadAt(s),m=add(roadG[w],new T.PlaneGeometry(7,9),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),p.p.x,p.p.y+.05,p.p.z);m.rotation.order='YXZ';m.rotation.set(-Math.PI/2+Math.atan((PATH[s+1].y-PATH[s].y)),p.h,0);
  const u=tex(256,64,g=>{g.fillStyle=w===1?'#17473a':'#0b1130';g.fillRect(0,0,256,64);g.fillStyle=fg;g.textAlign='center';g.font='700 40px Arial,sans-serif';g.fillText(a+' '+b,128,46,240)}),k=roadAt(s+4),n=add(roadG[w],new T.PlaneGeometry(6.4,1.6),new T.MeshBasicMaterial({map:u,side:T.DoubleSide}),k.p.x,k.p.y+5.4,k.p.z,0,k.h);n.material.userData.lit=true;for(const q of [-1,1]){const l=roadAt(s+4,q*(RW+.3));box(roadG[w],.18,6.2,.18,w===1?0x59594f:0x2f3a66,l.p.x,l.p.y+3.1,l.p.z)}};
 for(const [a] of GAPS){words(1,a-(a===782?16:34),'ROAD','OUT','#ffc22e');if(a!==782)words(2,a-34,'HOVER','ONLY','#35e6ff')}
 for(const a of GATES){words(1,a-34,'GATE','OPEN','#e9e7d2');words(2,a-34,'GATE','SHUT','#ff5fa8')}
 for(const w of [1,2])words(w,TUNNEL[0]-14,'TUNNEL','AHEAD',w===1?'#e9e7d2':'#ff9a3c');
}

/* ---------- the cars. They face +z, like the hero ---------- */
const side=(par,pts,wide,c)=>{const h=new T.Shape();pts.forEach(([z,y],i)=>i?h.lineTo(z,y):h.moveTo(z,y));return add(par,new T.ExtrudeGeometry(h,{depth:wide,bevelEnabled:false}),c,wide/2,0,0,0,-Math.PI/2)};
const hatch=(par,paint_=0xd3201f,hot=true)=>{const g=nest(par,0,0,0),blk=0x34343a,gl=0x2c3a42,wheels=[];
 side(g,[[-1.7,.24],[-1.86,.36],[-1.88,.66],[-1.78,.96],[.78,.9],[1.55,.75],[1.82,.58],[1.84,.34],[1.6,.22]],1.66,paint_);
 side(g,[[-1.7,.94],[-1.42,1.43],[.12,1.43],[.98,.88]],1.42,gl);side(g,[[-1.7,.94],[-1.42,1.45],[-.98,1.45],[-1.02,.94]],1.47,paint_);
 box(g,1.44,.07,1.62,paint_,0,1.45,-.64);for(const q of [-1,1]){box(g,.05,.5,.1,paint_,q*.715,1.19,-.18);const a=box(g,.05,.06,1.02,paint_,q*.7,1.16,.55);a.rotation.x=.57;box(g,.2,.13,.12,blk,q*.9,.98,.62)}
 const rw=box(g,1.2,.4,.03,gl,0,1.21,-1.6);rw.rotation.x=.5;box(g,1.3,.05,.3,blk,0,1.49,-1.5);
 box(g,1.72,.24,.2,blk,0,.4,1.82);box(g,1.72,.24,.2,blk,0,.42,-1.86);for(const z of [1.925,-1.965])box(g,1.6,.035,.012,0x3a78d8,0,.5,z);
 for(const q of [-1,1]){box(g,.05,.1,1.5,blk,q*.84,.28,0);box(g,.02,.03,3,0x3a78d8,q*.838,.62,0);box(g,.34,.15,.05,glow(0xfff3c8),q*.56,.63,1.8);box(g,.26,.24,.04,glow(0xe02818),q*.64,.74,-1.87);
  if(hot)for(const x of [.36,.62])cyl(g,.1,.1,.08,10,glow(0xfff8dc),q*x,.38,1.94,Math.PI/2);
  for(const z of [1.12,-1.14]){cyl(g,.39,.39,.06,12,blk,q*.815,.36,z,0,0,Math.PI/2);const k=nest(g,q*.76,.31,z);const sp=nest(k,0,0,0);cyl(sp,.31,.31,.24,12,0x18181a,0,0,0,0,0,Math.PI/2);for(let i=0;i<3;i++)box(sp,.26,.44,.09,0xb9bcc0,0,0,0,i*Math.PI/3);wheels.push({k,sp,front:z>0})}}
 box(g,.5,.12,.02,glow(0xf2efe0),0,.36,1.935);box(g,.5,.12,.02,glow(0xe8c23a),0,.6,-1.9);box(g,.62,.02,.62,gl,0,1.49,-.35);
 return {g,wheels}};
const hover=(par,c=0xe6e9f6)=>{const g=nest(par,0,.32,0),b=shell(c,0x2a3154),d=shell(0x1a2140),v=shell(0x27365e,0x101a3a);
 ball(g,b,0,.34,0,.86,.3,2.05);ball(g,d,0,.2,-.1,.9,.2,1.9);ball(g,v,0,.56,.1,.56,.36,1.02);ball(g,b,0,.6,-.85,.42,.26,.9);
 for(const q of [-1,1]){pill(g,b,.2,1.1,q*.88,.24,-.75,Math.PI/2);ball(g,glow(HOT),q*.88,.24,-1.5,.15,.15,.06);halo(g,HOT,1.3,1.3,q*.88,.24,-1.58,0,0,.7);pill(g,b,.15,.55,q*.8,.2,1.02,Math.PI/2);ball(g,glow(0xdffaff),q*.5,.36,1.72,.16,.05,.1);const f=box(g,.05,.5,.6,b,q*.66,.72,-1.45);f.rotation.x=-.4;f.rotation.z=-q*.25;box(g,.06,.04,1.7,glow(CY),q*.89,.33,.1)}
 pill(g,glow(HOT),.03,.9,0,.52,-1.72,0,0,Math.PI/2);halo(g,CY,3.2,5.2,0,-.24,0,-Math.PI/2,0,.75);return {g,wheels:[]}};
const carG=nest(scene,0,0,0),cars_=[null,hatch(carG),hover(carG)];
/* parked by the wreckage, waiting for you. In the bard's story it's a cart */
const PARK=V(68.7,0,-3.1);
{for(const [w,f] of [[1,hatch],[2,hover]]){const n=nest(W[w],PARK.x,0,PARK.z);n.rotation.y=Math.PI/2+.12;f(n)}
 const c=nest(W[0],PARK.x,0,PARK.z),wd=0x7a5a3a,bn=0xcfc4a4;box(c,2.2,.12,1.3,wd,-.5,.62,0,0,0,.14);for(const q of [-1,1]){box(c,2.2,.4,.08,wd,-.5,.9,q*.62,0,0,.14);add(c,new T.TorusGeometry(.5,.06,5,12),wd,-.9,.5,q*.75);for(let i=0;i<3;i++)box(c,.05,.95,.05,wd,-.9,.5,q*.75,0,0,i*Math.PI/3)}add(c,new T.TorusGeometry(.5,.06,5,12),wd,.4,.07,1.3,Math.PI/2);
 for(let i=0;i<6;i++)add(c,new T.TorusGeometry(.26,.03,4,8,Math.PI*1.2),bn,1+i*.17,.2,.1,0,Math.PI/2,0);box(c,1.3,.07,.07,bn,1.4,.42,.1);box(c,.46,.2,.2,bn,2.2,.14,.35,0,.5,0)}
/* the wreckage across the way on */
const WRECK=[71.2,71.8,0,3.6,-5,5];
for(let i=0;i<26;i++){const z=-4.7+(i%13)*.78,y=.35+Math.floor(i/13)*.6;box(W[0],rnd(.6,1),rnd(.5,.8),rnd(.7,1.1),i%3?0x57534f:0x67625c,71.5+rnd(-.12,.12),y,z,rnd(-.2,.2),rnd(-.4,.4),rnd(-.2,.2));if(i<13)box(W[2],.3,.3,2.4,i%2?0x3a4668:0x4b5a86,71.5+rnd(-.2,.2),.25+rnd(0,1.1),z*.85,rnd(-.5,.5),0,0)}
box(W[1],1.1,1.5,6.2,0x7a4a2e,71.5,.75,-1.8);for(let k=0;k<15;k++)box(W[1],1.16,1.4,.08,0x5e3822,71.5,.75,-4.7+k*.42);for(let k=0;k<4;k++)box(W[1],.12,.3,.8,k%2?0xc2281e:0xe8e4d4,71.4,.9,1.8+k*.8);for(const z of [1.7,4.6])box(W[1],.5,1.1,.1,0x59594f,71.4,.55,z);
for(let k=0;k<3;k++)box(W[2],.1,.06,9.6,glow(k%2?HOT:AM),71.5,.5+k*.45,0);

/* ---------- traffic: [start, lane, speed (negative comes towards you), where it stops] ---------- */
const TRAFFIC=[[95,-2.5,8,250],[185,2.5,-9,60],[212,-2.5,6,250],[330,-2.5,8,396],[385,2.5,-9,292],[478,-2.5,7,555],[545,2.5,-8,430],[590,-2.5,8,672],[665,2.5,-9,565],[832,-2.5,9,930],[905,2.5,-9,812],[918,-2.5,6,955]].map(([s,o,v,end],i)=>{const n=nest(scene,0,0,0),a=nest(n,0,0,0),b=nest(n,0,0,0),c=[0x8f9a8c,0x4a5f7c,0xb8b29c][i%3];
 if(i%3===1){box(a,1.8,1.7,3.2,0xc9c6b4,0,1.2,-.4);box(a,1.75,1,1,0xc9c6b4,0,.8,1.6);box(a,1.6,.6,.1,0x2c3a42,0,1.55,1.24);for(const q of [-1,1]){for(const z of [1.2,-1.4])cyl(a,.36,.36,.24,9,0x18181a,q*.8,.36,z,0,0,Math.PI/2);box(a,.3,.2,.06,glow(0xfff3c8),q*.62,.75,2.12);box(a,.2,.4,.06,glow(0xe02818),q*.75,.9,-2.02)}}else hatch(a,c,false);
 hover(b,[0x8a5cff,0xff8a5c,0x5cc8ff][i%3]);n.scale.setScalar(1.25);return {n,k:[null,a,b],s0:s,s,o,o0:o,v,end,u:0,go:false}});

/* ---------- behind the wheel ---------- */
const cabin=nest(scene,0,0,0),cab=[null,nest(cabin,0,0,0),nest(cabin,0,0,0)];let wheel_;
let hands_,yoke_,fresh_,dials_,panel_;
const strut=(p,a,b,w,c,d=w)=>{const v=b.clone().sub(a),m=box(p,w,v.length(),d,c,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m};
const canvasOn=(p,w,h,pw,ph,x,y,z,rx=0,ry=0,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new T.CanvasTexture(c);t.minFilter=T.LinearFilter;t.generateMipmaps=false;add(p,new T.PlaneGeometry(pw,ph),new T.MeshBasicMaterial({map:t,fog:false,...o}),x,y,z,rx,ry);return {t,g:c.getContext('2d'),n:0}};
{/* the hatchback. You sit on the right */
 const g=cab[1],b=0x3b3b41,d=0x26262b,rd=0x64120f;
 box(g,1.62,.03,1.25,rd,-.37,-.62,-1.8,.07);box(g,.8,.03,1.2,0x721612,-.37,-.598,-1.8,.07);for(const x of [-.78,.04])box(g,.018,.012,1.2,0x35090a,x,-.578,-1.8,.07);box(g,1.9,.05,.16,0x111114,-.37,-.56,-1.16);
 box(g,2.6,.3,.44,b,-.42,-.61,-.88);box(g,2.6,.035,.05,d,-.42,-.452,-.67);box(g,1,.012,.3,d,-1,-.452,-.88);
 /* binnacle */
 box(g,.56,.03,.09,d,0,-.285,-.765);for(const q of [-1,1])box(g,.035,.2,.09,d,q*.265,-.385,-.765);box(g,.52,.2,.03,0x0c0c0e,0,-.39,-.8);dials_=canvasOn(g,256,104,.49,.19,0,-.392,-.735,-.12);
 /* the middle: vents, radio */
 box(g,.36,.3,.12,d,-.5,-.55,-.64,-.3);for(const q of [-.585,-.415]){box(g,.13,.06,.03,0x0c0c0e,q,-.46,-.6,-.3);for(let i=0;i<3;i++)box(g,.12,.006,.01,0x4a4a50,q,-.478+i*.018,-.58,-.3)}
 const rt=tex(128,32,k=>{k.fillStyle='#0a140c';k.fillRect(0,0,128,32);k.fillStyle='#7dff8a';k.font='700 25px monospace';k.fillText('88.4 FM',10,25)});add(g,new T.PlaneGeometry(.24,.055),new T.MeshBasicMaterial({map:rt,fog:false}),-.5,-.545,-.575,-.3);
 /* door, mirrors, pillars, roof */
 box(g,.1,.62,1.4,b,.8,-.62,-.5);box(g,.13,.04,1.4,d,.79,-.305,-.5);box(g,.32,.2,.12,rd,1.06,-.2,-1.2,0,-.25);add(g,new T.PlaneGeometry(.26,.14),glow(0x3b464c),1.03,-.2,-1.13,0,-.25);box(g,.12,.03,.03,rd,.88,-.27,-1.17);
 strut(g,V(.82,-.32,-1.1),V(.6,.7,-.62),.085,d);strut(g,V(-1.62,-.38,-1.1),V(-1.36,.7,-.62),.085,d);box(g,3,.12,.5,d,-.4,.63,-.5);box(g,.52,.03,.17,b,.04,.535,-.7,.25);
 box(g,.04,.14,.03,d,-.38,.5,-.83);box(g,.34,.12,.04,d,-.38,.41,-.82,.05,.12);const mt=tex(64,20,k=>{const q=k.createLinearGradient(0,0,0,20);q.addColorStop(0,'#1c201d');q.addColorStop(1,'#3a3f36');k.fillStyle=q;k.fillRect(0,0,64,20);k.fillStyle='#e8dfa8';k.fillRect(38,10,3,3);k.fillRect(46,10,3,3)});add(g,new T.PlaneGeometry(.3,.085),new T.MeshBasicMaterial({map:mt,fog:false}),-.378,.41,-.797,.05,.12);
 fresh_=nest(g,-.38,.35,-.81);box(fresh_,.004,.08,.004,0xc8c8c0,0,-.04,0);for(const [y,r] of [[-.1,.035],[-.135,.05]])cone(fresh_,r,.06,3,0x2f8a4a,0,y,0).scale.z=.2;
 wheel_=nest(g,0,-.47,-.6);wheel_.rotation.x=-.35;add(wheel_,new T.TorusGeometry(.255,.017,7,26),0x1c1c1f);for(const q of [-1,1])strut(wheel_,V(0,-.09,0),V(q*.245,-.05,0),.04,0x2c2c31,.016);strut(wheel_,V(0,-.09,0),V(0,-.25,0),.045,0x2c2c31,.016);cyl(wheel_,.055,.055,.03,10,0x26262b,0,-.1,.01,Math.PI/2);
 /* gloves and hoodie sleeves */
 hands_=nest(g,0,-.47,-.6);hands_.rotation.x=-.35;for(const q of [-1,1]){const a=.2,x=q*.255*Math.cos(a),y=.255*Math.sin(a);box(hands_,.075,.09,.07,0x3a3a40,x,y,.012,0,0,q*.35);for(let i=0;i<3;i++)box(hands_,.05,.02,.03,0x4a4a52,x-q*.012,y+.03-i*.027,.052,0,0,q*.2);strut(hands_,V(x+q*.01,y-.05,.03),V(q*.36,-.3,.3),.1,0x93a4ae);strut(hands_,V(x+q*.008,y-.04,.026),V(x+q*.022,y-.075,.052),.108,0x73828b)}}
{/* the hover car: a canopy ring, a dark curved dash, a yoke */
 const h=cab[2],dk=new T.MeshPhongMaterial({color:0x141a36,emissive:0x090d1e,specular:0x26305c,shininess:28}),md=new T.MeshPhongMaterial({color:0x2a3564,emissive:0x0f1530,specular:0x34407a,shininess:36}),ch=new T.MeshPhongMaterial({color:0xb8c4e4,emissive:0x2a3358,specular:0x6a7cb8,shininess:50});
 const tube=(pts,r,m)=>add(h,new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,r,8),m),arch=(r,z,k,m)=>tube(Array.from({length:17},(_,i)=>{const a=-.35+i/16*(Math.PI+.7);return V(Math.cos(a)*r*1.12,-.3+Math.sin(a)*r,z)}),k,m);
 arch(1.03,-.9,.05,dk);arch(.978,-.9,.0035,glow(0x33459c));
 /* nose */
 const n=ball(h,dk,0,-1.02,-2.2,.95,.36,1.7);for(const q of [-1,1])tube([-1.15,-1.6,-2.2,-2.8,-3.3].map(z=>{const x=q*(.42+(z+1.15)*.13),e=1-(x/.95)**2-((z+2.2)/1.7)**2;return V(x,-1.02+.363*Math.sqrt(Math.max(0,e))+.004,z)}),.006,glow(q>0?CY:HOT));
 const D=(x,k=1)=>V(x,-.8+.3*Math.sqrt(1-(x/1.5)**2)*k,-.86);{ball(h,dk,0,-.8,-.86,1.5,.3,.36)}for(const q of [-1,1])tube([.1,.35,.65,.95,1.2].map(x=>D(q*x,1.012)),.007,glow(q>0?CY:HOT));
 panel_=canvasOn(h,192,144,.3,.225,0,-.41,-.7,-.25,0,{transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 yoke_=nest(h,0,-.4,-.5);yoke_.rotation.x=-.3;pill(yoke_,md,.022,.34,0,-.02,0,0,0,Math.PI/2);for(const q of [-1,1]){pill(yoke_,md,.026,.13,q*.21,.035,0,0,0,-q*.18);ball(yoke_,glow(q>0?CY:HOT),q*.225,.128,.012,.016,.012,.016);
  /* its own hands */
  ball(yoke_,ch,q*.235,.03,.03,.045,.055,.04);for(let i=0;i<4;i++)pill(yoke_,ch,.0125,.045,q*.205,.062-i*.027,.036,0,0,Math.PI/2);pill(yoke_,ch,.013,.04,q*.2,.085,.03,.4,0,q*.9);const a=pill(yoke_,dk,.034,.26,q*.3,-.13,.15);a.quaternion.setFromUnitVectors(V(0,1,0),V(q*-.4,.75,-.6).normalize());ball(yoke_,ch,q*.255,-.035,.075,.042,.03,.042)}}
/* the instruments, redrawn a dozen times a second */
const dashFx=dt=>{if(!S.drive||S.view!==EYE)return;const u=Math.hypot(P.v.x,P.v.z);
 if(S.world===WATCH){wheel_.rotation.z=-steer*1.3;hands_.rotation.z=-steer*.5;fresh_.rotation.z=calm?0:-steer*.35+Math.sin(clock*2.3)*.05;if((dials_.n-=dt)>0)return;dials_.n=.08;const g=dials_.g,gear=Math.min(3,Math.floor(u/6)),rev=.12+(u-gear*6)/6*.45+gear*.06;g.fillStyle='#0d0f0d';g.fillRect(0,0,256,104);g.textAlign='center';g.textBaseline='middle';
  for(const [x,f,n,lab] of [[62,Math.min(1,u*3.4/140),7,'MPH'],[194,Math.min(1,rev),7,'RPM']]){g.strokeStyle='#d9d6b0';g.fillStyle='#e6e2bc';g.lineWidth=2;g.beginPath();g.arc(x,54,46,2.36,.78);g.stroke();for(let i=0;i<=n;i++){const a=2.36+i/n*4.71,c=Math.cos(a),s=Math.sin(a);g.lineWidth=3;g.beginPath();g.moveTo(x+c*45,54+s*45);g.lineTo(x+c*37,54+s*37);g.stroke();g.font='700 11px Arial,sans-serif';g.fillText(lab==='MPH'?i*20:i,x+c*27,54+s*27)}
   g.font='700 9px Arial,sans-serif';g.fillText(lab,x,84);const a=2.36+f*4.71;g.strokeStyle='#ff5a2a';g.lineWidth=4;g.beginPath();g.moveTo(x-Math.cos(a)*8,54-Math.sin(a)*8);g.lineTo(x+Math.cos(a)*38,54+Math.sin(a)*38);g.stroke();g.fillStyle='#222';g.beginPath();g.arc(x,54,6,0,7);g.fill()}
  g.fillStyle='#3a78ff';g.fillRect(124,20,8,6);g.fillStyle='#38c860';g.fillRect(124,34,8,6);dials_.t.needsUpdate=true}
 else{yoke_.rotation.z=-steer*.8;yoke_.scale.setScalar(Math.min(1.15,Math.max(.6,aspect()*.85)));if((panel_.n-=dt)>0)return;panel_.n=.07;const g=panel_.g;g.clearRect(0,0,192,144);
  /* the road ahead, from above, with the holes left out */
  const cs=Math.cos(P.yaw),sn=Math.sin(P.yaw),to=p=>{const x=p.x-P.p.x,z=p.z-P.p.z;return [96+(x*cs-z*sn)*1.25,124+(x*sn+z*cs)*1.25]};g.strokeStyle='#35e6ff66';g.lineWidth=2;g.strokeRect(3,3,186,138);g.save();g.beginPath();g.rect(4,4,184,136);g.clip();g.lineWidth=9;g.strokeStyle='#35e6ffcc';for(let s=Math.max(2,rs-14);s<Math.min(PATH.length-6,rs+130);s+=4){if(inGap(s)||inGap(s+4))continue;g.beginPath();g.moveTo(...to(roadAt(s).p));g.lineTo(...to(roadAt(s+4.4).p));g.stroke()}
  g.fillStyle='#ff9a3c';for(const k of TRAFFIC)if(Math.abs(k.s-rs)<120){const [x,y]=to(roadAt(k.s,k.o).p);g.fillRect(x-3,y-4,6,8)}g.fillStyle='#fff';g.beginPath();g.moveTo(96,114);g.lineTo(88,130);g.lineTo(104,130);g.fill();g.restore();panel_.t.needsUpdate=true}};

/* rain on the watchman's road: streaks that fall in the world and slant as you speed up, splashes, and a windscreen that fills with drops until the wipers clear it */
const DROPS=1100,SPLASH=130,pour=(()=>{const g=new T.BufferGeometry(),n=(DROPS+SPLASH*2)*6;g.setAttribute('position',new T.BufferAttribute(new Float32Array(n),3));const m=new T.LineSegments(g,new T.LineBasicMaterial({color:0xcfd8cc,transparent:true,opacity:.42,depthWrite:false}));m.frustumCulled=false;m.visible=false;m.seed=Array.from({length:DROPS},()=>[Math.random(),Math.random(),Math.random()]);m.spl=Array.from({length:SPLASH},()=>({t:0,p:V(0,-99,0)}));scene.add(m);return m})();
const GX=-1.35,GY=.62,GK=130,GW=256,GH=140,glass=(()=>{const c=document.createElement('canvas');c.width=GW;c.height=GH;const t=new T.CanvasTexture(c);t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;add(cab[1],new T.PlaneGeometry(GW/GK,GH/GK),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false}),GX+GW/GK/2,GY-GH/GK/2,-.92);return {t,g:c.getContext('2d'),fade:0,owed:0}})();
const WIPE=[-.55,.2].map(x=>{const n=nest(cab[1],x,-.42,-.935),k=new T.MeshBasicMaterial({color:0x0c0c0e,fog:false});box(n,.8,.016,.01,k,.4,0,0);box(n,.56,.034,.012,k,.52,.012,0);return {n,x}}),WL=.82,ASLEEP=Math.PI-.05,STROKE=1.32;
let wipeT=0,wipeA=ASLEEP,wet=1,hiss=null;
const rainFx=dt=>{const on=S.drive&&S.play&&S.world===WATCH,eyes=S.view===EYE,dry=rs>TUNNEL[0]&&rs<TUNNEL[1];wet+=((dry?0:1)-wet)*Math.min(1,dt*6);
 if(ac&&!hiss){const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0),o=ac.createBufferSource(),l=ac.createBiquadFilter(),g=ac.createGain();for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;o.buffer=b;o.loop=true;l.type='lowpass';g.gain.value=0;o.connect(l).connect(g).connect(ac.destination);o.start();hiss={l,g}}
 if(hiss){hiss.g.gain.setTargetAtTime(on&&!mute&&!hush?.035*wet:0,ac.currentTime,hush?.7:.15);hiss.l.frequency.setTargetAtTime(eyes?900:2600,ac.currentTime,.1)}
 if(!S.drive)return;
 /* streaks */
 const a=pour.geometry.attributes.position,q=a.array,W_=eyes?26:58,H_=eyes?12:26,t=clock,c=P.p,w3=(v,m)=>((v%m)+m)%m,k=.045,lx=(-2-P.v.x)*k,ly=-22*k,lz=(1.5-P.v.z)*k;let i=0;
 for(const [x,y,z] of pour.seed){const X=c.x+w3(x*W_-2*t-c.x,W_)-W_/2,Y=c.y-2+w3(y*H_-22*t-c.y,H_),Z=c.z+w3(z*W_+1.5*t-c.z,W_)-W_/2,o=eyes&&x>wet?-999:0;q[i++]=X;q[i++]=Y+o;q[i++]=Z;q[i++]=X-lx;q[i++]=Y+o-ly;q[i++]=Z-lz}
 for(const e of pour.spl){if((e.t-=dt)<=0){const s_=rs+Math.random()*50-16;e.t=.1+Math.random()*.14;if(s_<2||inGap(s_)||s_>TUNNEL[0]&&s_<TUNNEL[1])e.p.y=-99;else e.p.copy(roadAt(s_,(Math.random()*2-1)*RW).p)}
  for(const d of [-.24,.24]){q[i++]=e.p.x;q[i++]=e.p.y+.04;q[i++]=e.p.z;q[i++]=e.p.x+d;q[i++]=e.p.y+.36;q[i++]=e.p.z-d}}
 a.needsUpdate=true;if(!on)return;
 /* wipers: out and back, and they finish the stroke before they rest in the tunnel */
 const was_=wipeT;if(wet>.25||wipeT>0)wipeT+=dt/1.25;if(was_<.5&&wipeT>=.5&&eyes)tone(120,.07,'square',.03,70);if(wipeT>=1){wipeT=wet>.25?wipeT%1:0;if(eyes)tone(95,.08,'square',.035,60)}
 const old=wipeA;wipeA=ASLEEP-STROKE*(.5-.5*Math.cos(wipeT*Math.PI*2));for(const w of WIPE)w.n.rotation.z=wipeA;if(!eyes)return;
 const g=glass.g;if((glass.fade+=dt)>.3){glass.fade=0;g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.07)';g.fillRect(0,0,GW,GH)}
 g.globalCompositeOperation='source-over';for(glass.owed+=dt*120*wet;glass.owed>=1;glass.owed--){const x=Math.floor(Math.random()*GW),y=Math.floor(Math.random()*GH),b=Math.random()<.22?3:2;g.fillStyle='rgba(176,188,172,.38)';g.fillRect(x,y,b,b+(b>2?1:0));g.fillStyle='rgba(16,20,18,.5)';g.fillRect(x,y-1,b,1);g.fillStyle='rgba(236,240,226,.7)';g.fillRect(x+b-1,y+b-1,1,1)}
 g.globalCompositeOperation='destination-out';g.fillStyle='#000';const lo=Math.min(old,wipeA)-.03,hi=Math.max(old,wipeA)+.03;for(const w of WIPE){const x=(w.x-GX)*GK,y=(GY+.42)*GK;g.beginPath();g.arc(x,y,WL*GK,-hi,-lo);g.arc(x,y,.2*GK,-lo,-hi,true);g.fill()}
 glass.t.needsUpdate=true};

/* the hover car's windscreen display, and the traffic that never needed the road */
const HUD=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const t=new T.CanvasTexture(c);t.minFilter=T.LinearFilter;t.generateMipmaps=false;const m=add(cab[2],new T.PlaneGeometry(1.1,.55),new T.MeshBasicMaterial({map:t,transparent:true,opacity:.85,depthWrite:false,fog:false,blending:T.AdditiveBlending}),0,.12,-.9);return {m,t,g:c.getContext('2d'),text:''}})();
const SKY=Array.from({length:9},(_,i)=>{const n=nest(scene,0,0,0),d=i%3?-1:1;ball(n,shell([0x8a5cff,0x5cc8ff,0xe6e9f6][i%3],0x2a3154),0,0,0,.9,.42,2);pill(n,glow(HOT),.07,1.1,0,.05,-1.95,0,0,Math.PI/2);for(const q of [-1,1])ball(n,glow(0xdffaff),q*.5,0,1.9,.17,.09,.08);halo(n,CY,4,6,0,-.45,0,-Math.PI/2,0,.6);return {n,d,s:i*24,o:[-6,5,-2.5,7,1.5,-8,3,-4.5,6.5][i],y:[6.5,8,10.5,7,12,9,6.8,13,10][i],v:d>0?12+i%4*5:-(9+i%3*5)}});
const skyFx=dt=>{const on=S.drive&&S.world===SENT&&S.view===EYE,u=Math.hypot(P.v.x,P.v.z);bank+=((on&&!calm?-steer*.17*Math.min(1,u/16):0)-bank)*Math.min(1,dt*5);
 for(const k of SKY){k.on=on;if(!on)continue;k.s+=k.v*dt;let r=k.s-rs;if(r<-25)k.s+=216*Math.ceil((-25-r)/216);else if(r>191)k.s-=216*Math.ceil((r-191)/216);const q=roadAt(Math.max(1,Math.min(PATH.length-3,k.s)),k.o);k.n.position.copy(q.p).y+=k.y+Math.sin(clock*1.3+k.o)*.25;k.n.rotation.y=q.h+(k.d>0?Math.PI:0)}
 if(!on)return;const g=HUD.g,n=GAPS.find(([a,b])=>rs<b&&rs>a-95),over=n&&rs>n[0],c=over?'#ff5fa8':n?'#ffb35c':'#7df0ff',a=aspect();HUD.m.scale.setScalar(Math.min(1,Math.max(.5,a*1.05)));
 HUD.text=over?'NO ROAD':n?'ROAD ENDS '+Math.max(0,Math.ceil((n[0]-rs)/5)*5)+' M':'ROAD OK';
 g.clearRect(0,0,512,256);g.strokeStyle=g.fillStyle=c;g.lineWidth=3;g.textAlign='center';g.font='700 34px "Arial Narrow",Arial,sans-serif';if(!over||calm||Math.sin(clock*18)>-.3)g.fillText(HUD.text,256,44);
 for(const q of [-1,1]){g.beginPath();g.moveTo(256+q*214,66);g.lineTo(256+q*240,66);g.lineTo(256+q*240,226);g.lineTo(256+q*214,226);g.stroke();for(let i=0;i<7;i++){const y=78+((i*22+clock*u*4)%154);g.fillRect(256+q*(i%2?226:220)-(q>0?0:i%2?10:16),y,i%2?10:16,2)}}
 /* the true horizon, against the leaning car */
 g.save();g.translate(256,150);g.rotate(bank);for(const q of [-1,1])g.fillRect(q>0?70:-150,-1,80,2);g.restore();g.beginPath();g.moveTo(236,150);g.lineTo(250,150);g.lineTo(256,158);g.lineTo(262,150);g.lineTo(276,150);g.stroke();HUD.t.needsUpdate=true};

let rs=4,ro=0,rvy=0,falling=false,steer=0,cutting=false,told={},eng=null;
/* long: a slow fade, a line from the bard over black, and a slow fade up on somewhere new */
let hush=false;
const cutTo=(f,long)=>{if(cutting)return;const c=$('cut').classList;cutting=true;hush=!!long;c.toggle('long',!!long);c.add('on');setTimeout(()=>{f();cutting=hush=false;c.remove('on')},long?5200:380)};
const place=s=>{const q=roadAt(s,-2.2);rs=s;ro=-2.2;P.p.copy(q.p);P.v.set(0,0,0);P.yaw=q.h;P.pitch=-.06;P.face=P.yaw+Math.PI;P.stun=.2;falling=false;rvy=0;fy=P.p.y;for(const t of TRAFFIC)if(t.s0>s-10||!t.go){t.s=t.s0;t.u=0;t.go=false;t.ghost=t.shunt=0;t.o=t.o0}};
const beginDrive=()=>{S.drive=true;told={};driveT=0;carded=false;release();P.safe.set(66.8,0,0);if(S.world===BARD)S.world=oldW=WATCH;if(S.view===SIDE)S.view=ISO;wt=1;vt=1;for(const t of TRAFFIC)t.go=false;place(4);now=goal();hud();
 note(touch?'Steer with the stick. It drives itself forward; pull down to brake.':'W to accelerate, S to brake, A and D to steer.',7)};
/* the opening credits. A few seconds into the drive the computer takes the wheel for good: the title, then the names. Out of the tunnel you're in the
   Sentinel's car and it's yours again, in first person, over the last two gaps, and then the market.
   Add credits as ['Role','Name']. The drive has room for about six */
const CREDITS=[];
const CARD=6.8,EACH=3.6,HAND=598,FIN=815;let wheel=false,took=false,jumped=false;let driveT=0,cineT=-1,carded=false,vdur=.95;
const cine=on=>{cineT=on?0:-1;const c=document.documentElement.classList;wheel=took=jumped=false;c.toggle('cine',on);c.remove('titled','wheel');if(on)c.add('titled');$('credit').classList.remove('on')};
let apO=-2.2;
const autopilot=()=>{/* look further ahead the faster it goes, change lane gently, and steer by where it's sliding as well as where it points */
 const u=Math.hypot(P.v.x,P.v.z);let lane=-2.2;for(const t of TRAFFIC)if(t.s>rs-6&&t.s-rs<(t.v<0?30:44)&&!t.shunt)lane=t.o<0?2:-2;if(Math.abs(apO-ro)>3)apO=ro;apO+=(lane-apO)*.035;const a=roadAt(rs+7+u*.5,apO).p,w=x=>Math.atan2(Math.sin(x),Math.cos(x)),slip=u>4?w(Math.atan2(-P.v.x,-P.v.z)-P.yaw):0,e=w(Math.atan2(-(a.x-P.p.x),-(a.z-P.p.z))-P.yaw-slip*(S.world===SENT?.95:.55));return Math.max(-1,Math.min(1,-2.6*e))};
const cineStep=(dt,u)=>{if(!carded){if(u>3||driveT>0)driveT+=dt;if(driveT>7||rs>190){carded=true;note('');cine(true);[98,147,196,294].forEach((f,i)=>tone(f,5,'sawtooth',.045,f*(i%2?1.003:.997)));tone(49,6,'sine',.2,46)}}
 if(cineT<0)return;cineT+=dt;document.documentElement.classList.toggle('titled',cineT<CARD);
 /* with few names to show, cut from the title straight to the tunnel */
 if(!jumped&&cineT>CARD+.4&&rs<360&&!inGap(rs+4)&&CREDITS.length<4){jumped=true;cutTo(()=>{place(414);const h=roadAt(414).h;P.v.set(-Math.sin(h)*20,0,-Math.cos(h)*20)})}
 /* it changes story for the same reasons you would */
 const near=(k,a,b)=>rs>k-a&&rs<k+b,w=cineT>2.3&&cineT<4.6||rs>HAND||GAPS.some(([a,b])=>rs>a-26&&rs<b+4)?SENT:WATCH;if(S.world!==w)setWorld(w,true);
 const v=rs>TUNNEL[0]-28?EYE:ISO;if(S.view!==v)setView(v,true);
 if(rs>HAND&&!wheel){wheel=true;const c=document.documentElement.classList;c.remove('cine');c.add('wheel');tone(196,1.6,'sawtooth',.06,392);tone(98,2,'sine',.14,196);note(touch?'You have the wheel. Steer with the stick.':'You have the wheel. A and D to steer.',5)}
 const c=(cineT-CARD-1)/EACH,n=Math.floor(c),q=c>=0?CREDITS[n]:null,e=$('credit');e.classList.toggle('on',!!q&&c-n<.82);if(q&&e.lastChild.textContent!==q[1]){e.firstChild.textContent=q[0];e.lastChild.textContent=q[1]}
 if(rs>FIN)cutTo(toMarket,true)};
const skipCine=()=>{if(cineT>=0)cutTo(toMarket)};
const tell=(k,t,s=6)=>{if(told[k]||cineT>=0)return;told[k]=true;note(t,s)};
const drive=dt=>{const K_=(a,b)=>keys[a]||keys[b]?1:0,w=S.world,hat=w===WATCH;
 let st=K_('KeyD','ArrowRight')-K_('KeyA','ArrowLeft')+stick.x,gas=touch?(stick.y>.6?-1:1):K_('KeyW','ArrowUp')-K_('KeyS','ArrowDown')-stick.y;st=Math.max(-1,Math.min(1,st));gas=Math.max(-1,Math.min(1,gas));if(cutting)gas=1;
 if(P.stun>0){P.stun-=dt;gas=0}steer+=(st-steer)*Math.min(1,dt*15);
 const f=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),q=V(Math.cos(P.yaw),0,-Math.sin(P.yaw)),v=P.v;let u=v.dot(f),l=v.dot(q);cineStep(dt,u);if(cineT>=0){if(wheel&&Math.abs(st)>.1)took=true;if(!took){st=autopilot();steer+=(st-steer)*Math.min(1,dt*9)}gas=wheel?(gas<0?-1:u<(took?26:22)?1:0):u<(cineT<CARD?17:21)?1:0}
 /* the hatch grips and needs a road. The hover car is quicker, floats over anything, and slides */
 const top=hat?25:29,acc=hat?19:17;if(!falling){if(gas>0)u+=acc*gas*dt;else if(gas<0)u=Math.max(-6,u+gas*(u>0?26:9)*dt);u*=Math.exp(-dt*acc/top);/* sideways slide turns back into forward speed, so bends don't scrub it off */
  const l2=l*Math.exp(-dt*(hat?5:2));u=Math.sign(u||1)*Math.sqrt(u*u+(l*l-l2*l2)*.92);l=l2;P.yaw-=steer*(hat?2.3:2.2)*(1-.22*Math.min(1,Math.abs(u)/top))*Math.max(-1,Math.min(1,u/5))*dt}
 v.copy(f).multiplyScalar(u).addScaledVector(q,l);P.p.x+=v.x*dt;P.p.z+=v.z*dt;
 let bi=0,bd=1e9;for(let i=Math.max(0,Math.floor(rs)-10);i<Math.min(PATH.length-1,rs+14);i++){const d=(PATH[i].x-P.p.x)**2+(PATH[i].z-P.p.z)**2;if(d<bd){bd=d;bi=i}}
 const c=PATH[bi],dx=P.p.x-c.x,dz=P.p.z-c.z;rs=Math.max(1,bi-dx*Math.sin(c.h)-dz*Math.cos(c.h));ro=dx*Math.cos(c.h)-dz*Math.sin(c.h);let h=roadAt(rs).h;const fw=V(-Math.sin(h),0,-Math.cos(h)),rt=V(Math.cos(h),0,-Math.sin(h));
 const shove=(ds,d)=>{P.p.addScaledVector(fw,ds).addScaledVector(rt,d);rs+=ds;ro+=d};
 if(rs<3){shove(3-rs,0);if(v.dot(fw)<0)v.set(0,0,0)}
 if(Math.abs(ro)>EDGE){const g=Math.sign(ro),o=v.dot(rt)*g;shove(0,g*EDGE-ro);if(o>0){v.addScaledVector(rt,-g*o*1.3);if(o>4)tone(110,.18,'square',.05,50)}v.multiplyScalar(Math.exp(-dt*.15));let e=h-P.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));P.yaw+=e*Math.min(1,dt*3.5)}
 for(const t of TRAFFIC){if(!t.go&&t.s0-rs<75&&t.s0>rs-5)t.go=true;const stop=(t.end-t.s)*Math.sign(t.v)<1;t.u+=((t.go&&!stop?t.v:0)-t.u)*Math.min(1,dt*3);t.s+=t.u*dt;
  const ds=rs-t.s,d=ro-t.o;t.ghost=Math.max(0,(t.ghost||0)-dt);t.o+=((t.shunt||0)+t.o0-t.o)*Math.min(1,dt*6);t.n.rotation.z=0;if(Math.abs(ds)<4.5&&Math.abs(d)<2.1&&!falling&&!t.ghost){const g=Math.sign(ds)||-1;if(Math.abs(ds)>3.7||Math.abs(d)<1.3){/* a shunt: they get knocked aside, you lose a little pace and carry on */
   const k=Math.max(0,v.dot(fw)),q=Math.abs(d)>.4?Math.sign(d):-Math.sign(t.o0);t.ghost=1.1;t.shunt=-q*1.7;t.u=t.v>0?Math.max(t.u,k*.8):0;v.copy(fw).multiplyScalar(g<0?k*.72:k+2).addScaledVector(rt,q*3.5);tone(90,.35,'square',.1,40);tell('hit','Traffic keeps left. So should you, mostly.',4)}else shove(0,(d>=0?1:-1)*(2.15-Math.abs(d)))}}
 if(!hat)for(const g of GATES)if(rs>g-2.5&&rs<g+1.5){const b=rs<g;shove(b?g-2.52-rs:g+1.52-rs,0);const o=v.dot(fw);if(b?o>0:o<0){if(Math.abs(o)>3)tone(700,.3,'sawtooth',.06,120);v.multiplyScalar(-.2)}note('This checkpoint is sealed in the Sentinel\'s time. In the watchman\'s, somebody left it open. '+by('Q','Watchman')+'.',5)}
 const y=roadAt(rs).p.y,g=inGap(rs);
 if(hat&&g&&rs>g[0]+1&&rs<g[1]-1)falling=true;
 if(falling&&!hat&&P.p.y>y-2.2){falling=false;rvy=0;tone(300,.4,'sine',.09,900)}
 if(falling){rvy-=20*dt;P.p.y+=rvy*dt;if(P.p.y<y-10){const a=(g||GAPS.find(k=>Math.abs(rs-k[1])<25)||[rs])[0];place(Math.max(4,a-30));const e=$('flash');e.classList.remove('go2');void e.offsetWidth;e.classList.add('go2');tone(150,.45,'square',.09,50);note('The road is out here, and a hatchback needs a road. The Sentinel\'s car doesn\'t: '+by('Q','Sentinel')+'.',7)}}
 else P.p.y+=(y-P.p.y)*Math.min(1,dt*(hat?25:9));
 P.pitch=-.06+Math.atan(roadAt(rs+2).p.y-roadAt(rs-2).p.y)/4;P.face=P.yaw+Math.PI;
 if(hat){if(rs>185&&rs<262)tell('gap','Road out ahead. Switch to the Sentinel and float over it: '+by('Q','Sentinel')+'.')}else if(rs>340&&rs<410)tell('gate','That checkpoint is shut in this century. Go back to the watchman, who left it open: '+by('Q','Watchman')+'.');
 if(rs>TUNNEL[0]-32&&rs<TUNNEL[1]-20&&S.view!==EYE)tell('tunnel','You can\'t see into a tunnel from above. Get behind the wheel: '+by('3','Eyes')+'.',7);
 if(rs>TUNNEL[1]+6&&S.view===EYE)tell('out','Clear of the tunnel. '+by('2','Isometric')+' to see the bends coming.',4);
 if(rs>ROADEND)cutTo(toMarket);
 for(const k of cars_[1].wheels){k.sp.rotation.x+=u*dt/.31;if(k.front)k.k.rotation.y=-steer*.42}};
const driveFx=dt=>{rainFx(dt);skyFx(dt);const on=S.drive&&S.play&&!hush;for(const w of [1,2])roadG[w].visible=!!S.drive;
 if(ac&&!eng){const o=ac.createOscillator(),o2=ac.createOscillator(),l=ac.createBiquadFilter(),g=ac.createGain();l.type='lowpass';g.gain.value=0;o.connect(l);o2.connect(l);l.connect(g).connect(ac.destination);o.start();o2.start();eng={o,o2,l,g}}
 const u=Math.hypot(P.v.x,P.v.z);if(eng){const t=ac.currentTime,h=S.world===WATCH,gear=Math.min(3,Math.floor(u/6)),rev=(u-gear*6)/6+gear*.16;eng.g.gain.setTargetAtTime(on&&!mute?(h?.045:.03):0,t,hush?.7:.06);if(on){eng.o.type=h?'sawtooth':'triangle';eng.o2.type=h?'square':'sine';const f=h?48+rev*62:120+u*9;eng.o.frequency.setTargetAtTime(f,t,.05);eng.o2.frequency.setTargetAtTime(h?f/2:f*1.505,t,.05);eng.l.frequency.setTargetAtTime(h?320+rev*520:1400,t,.05)}}
 if(!S.drive)return;const tilt=Math.min(1,u/14);carG.position.copy(P.p);carG.scale.setScalar(1.25);carG.rotation.set(0,P.yaw+Math.PI,0);const a=cars_[S.world].g;a.rotation.z=S.world===SENT?steer*.3*tilt:-steer*.05*tilt;a.rotation.x=-Math.atan(roadAt(rs+1).p.y-roadAt(rs-1).p.y)/2+(falling?.5:0);if(S.world===SENT&&!calm)a.position.y=.32+Math.sin(clock*3)*.05;
 for(const t of TRAFFIC){const q=roadAt(t.s,t.o);t.n.visible=Math.abs(t.s-rs)<130;t.n.position.copy(q.p);t.n.rotation.y=q.h+(t.v>0?Math.PI:0)}
 dashFx(dt);const m=Math.round(Math.abs(u)*3.4)+' mph';if($('mph').textContent!==m)$('mph').textContent=m};

/* ---------- the market ----------
   Three stalls and a target range. Everyone chatters in all three periods, but only the bard remembers you stopping to deal. */
const MX=400,MFLOOR=[368,462,-9,0,-6,25],WESTW=[395.6,396,0,9,-6,25],GRILLE=[395.6,396,0,9,6,22],MWALLS=[[367.6,368,0,9,-6,25],[461.2,462,0,9,-6,25]],MROPE=[438,438.4,0,3,-6,25],
 MDEEP=[[368,396,0,9,-6,6],[368,396,0,9,21,25],[379.6,382.4,0,3,13.8,15.2],[387.6,390.4,0,3,13.8,15.2],[371.6,375.4,0,1.3,10.4,14],[454.2,455.8,0,2.3,16.4,17.5],[396,462,0,9,-6.4,-6],[396,462,0,9,24.6,25],[408,412,0,1.5,12,16],...[[420,9],[434,9],[419,20],[435,20]].map(([x,z])=>[x-.2,x+.2,0,3,z-.2,z+.2]),[438,438.4,0,3,-6,2.4],[438,461.6,0,3,2.4,2.7],...[[408,1.9],[417,1.9],[427,2.4]].map(([x,w])=>[x-w,x+w,0,3,-4.6,-3.1])];
const mktSolids=()=>[MFLOOR,...MWALLS,...(flat()?[MROPE,WESTW]:S.world===WATCH?[...MDEEP,GRILLE]:MDEEP)];
const mkG=[0,1,2].map(i=>nest(W[i],0,0,0));
const board=(w,t,wd,h,x,y,z,bgc,fg,font='Georgia,serif',ry=0)=>{const q=tex(512,128,g=>{g.fillStyle=bgc;g.fillRect(0,0,512,128);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=`700 76px ${font}`;g.fillText(t,256,68,480)});const m=add(mkG[w],new T.PlaneGeometry(wd,h),new T.MeshBasicMaterial({map:q,side:T.DoubleSide}),x,y,z,0,ry);if(w<2)m.material.userData.lit=true;return m};
/* somebody to talk to: boxy in the old stories, moulded in the new one */
const person=(w,x,z,ry,coat,hat,skin=0xd9a27a)=>{const n=nest(mkG[w],x,0,z);n.rotation.y=ry;const k=nest(n,0,0,0);
 if(w===2){const c=shell(coat);pill(k,c,.24,.5,0,.95,0);pill(k,shell(0x1a2140),.1,.4,-.12,.33,0);pill(k,shell(0x1a2140),.1,.4,.12,.33,0);for(const q of [-1,1])pill(k,c,.075,.42,q*.33,.98,.04,0,0,q*.12);ball(k,shell(hat?0xc9d2ee:skin),0,1.55,0,.19,.22,.19);band(k,glow(hat||CY),.205,0,1.57,0,2.2,1.3,1.6)}
 else{box(k,.56,.72,.34,coat,0,1,0);for(const q of [-1,1]){box(k,.2,.64,.24,0x2c2a2c,q*.14,.32,0);box(k,.15,.62,.2,coat,q*.37,1.02,.03);box(k,.13,.12,.14,skin,q*.37,.67,.05)}box(k,.32,.34,.32,skin,0,1.55,0);for(const q of [-1,1])box(k,.05,.05,.02,0x151010,q*.08,1.58,.165);if(hat){box(k,.38,.14,.38,hat,0,1.76,0);if(w===0)box(k,.4,.36,.1,hat,0,1.6,-.17)}}
 return k};
{for(const [w,top] of [[0,0x5a5548],[1,0x65665f],[2,0x2b3560]]){box(mkG[w],66,.4,12,top,429,-.2,0);box(mkG[w],170,.4,46,top,427,-.21,29);for(const x of [369,489])box(mkG[w],54,.4,12.2,top,x,-.21,0);box(mkG[w],170,.4,40,[0x34322e,0x3c3c37,0x171c38][w],427,-.6,-26)}
 for(const [w,c] of [[0,0x2c2a2e],[1,0x4b4a45],[2,0x161b30]])box(mkG[w],170,9,11.9,c,427,-4.9,0);
 /* the street behind */
 let i=0;for(let x=372;x<484;x+=rnd(4.6,6.4),i++){const wd=rnd(4.2,5.6);
  /* and the roofs behind that */
  for(const w of [0,1,2]){const h=w===2?rnd(14,30):rnd(5.5,8.5);slab(w,'lit',0,V(x+2,h/2,-19),5.6,5,h,0,[0x4c4740,0x55483c,0x161d3e][w]);if(w===0)for(let k=0;k<4;k++)slab(0,'lit',0,V(x+2,h+.3+k*.6,-19),6-k*1.4,5.2,.62,0,0x342824);for(let y=h-1.5;y>2;y-=w===2?1.4:2.4)if(rnd()<.4)slab(w,'glow',0,V(x+2+rnd(-2,2),y,-16.45),w===2?.6:.5,.05,w===2?.26:.6,0,w===2?[CY,HOT,AM][Math.floor(rnd(0,3))]:0xc9963f)}
  {const h=rnd(4.2,6.2),c=V(x,h/2,-8.4);slab(0,'lit',0,c,wd,4,h,0,i%2?0x6b6255:0x57534f);for(const q of [-.48,-.16,.16,.48])slab(0,'lit',0,V(x+q*wd,h/2,-6.36),.18,.12,h,0,0x33261f);slab(0,'lit',0,V(x,h*.55,-6.36),wd,.12,.18,0,0x33261f);
   for(let k=0;k<5;k++)slab(0,'lit',0,V(x,h+.25+k*.5,-8.4),wd+.5-k*.1,4.6-k*.95,.52,0,k%2?0x3a2c28:0x46342c);if(i%3)slab(0,'glow',0,V(x+rnd(-1,1),h*.75,-6.33),.6,.08,.7,0,0xffb04a)}
  {const h=rnd(6,9.5);slab(1,'lit',0,V(x,h/2,-8.4),wd+.7,4,h,0,i%2?0x7a5240:0x6d6a5c);slab(1,'lit',0,V(x,1.4,-6.36),wd-1,.1,2.7,0,0x6e7472);for(let y=.3;y<2.6;y+=.3)slab(1,'lit',0,V(x,y,-6.3),wd-1,.04,.05,0,0x4c514f);for(let y=4;y<h-.6;y+=2)for(const q of [-1.2,1.2])slab(1,rnd()<.35?'glow':'lit',0,V(x+q,y,-6.36),.9,.06,1,0,rnd()<.5?0xd9b45a:0x2a2f2c)}
  {const h=rnd(9,22);slab(2,'lit',0,V(x,h/2,-8.4),wd,4,h,0,[0x1a2348,0x232c58,0x2a2050][i%3]);for(let y=3.6;y<h-.5;y+=1.1)for(let q=-wd/2+.6;q<wd/2-.3;q+=.95)if(rnd()<.35)slab(2,'glow',0,V(x+q,y,-6.36),.5,.05,.26,0,[CY,HOT,AM,0xffe6a8,0x5a6fd0][Math.floor(rnd(0,5))]);slab(2,'glow',0,V(x+wd/2-.1,h/2,-6.35),.08,.08,h,0,i%2?CY:HOT)}}
 bake(mkG);
 const ST=[[408,1.9,['ARMORER','SURPLUS','ARMS//9']],[417,1.9,['GROCER','FRUIT & VEG','GROW']],[427,2.4,['THE SLEEPING WYRM','THE CRANE','THE GANTRY']]];
 ST.forEach(([x,wd,names],k)=>{
  for(const w of [0,1,2]){const G_=mkG[w],post=[0x4a3527,0x8a8d88,0x3a4a86][w],top=[0x7a5a3a,0x8b8778,0x263052][w];
   box(G_,wd*2,.12,1.1,top,x,1,-3.5);box(G_,wd*2,.94,.9,[0x5a4230,0x5c6468,0x1a2348][w],x,.48,-3.55);
   for(const q of [-1,1])for(const z of [-3.05,-5])box(G_,.13,2.9,.13,post,x+q*(wd-.06),1.45,z);
   const cs=[[[0x7d1626,0xb5ae9a],[0x4a5a34,0xb5ae9a],[0x5a3a22,0x8a6a3a]],[[0x4d5b40,0x3c4732],[0x2f7a4a,0xd8d6c4],[0x6a1f1f,0x2a2422]],[[HOT,0x33184a],[0x39d08a,0x12353a],[AM,0x3a2238]]][w][k];
   for(let n=0;n<8;n++){const m=box(G_,wd/4+.02,.07,2.5,cs[n%2],x-wd+wd/8+n*wd/4,2.85,-3.85);m.rotation.x=.2;if(w===2&&n%2===0)m.material=shell(cs[0])}
   if(w===2){box(G_,wd*2,.06,.06,glow(cs[0]),x,1.1,-2.94);halo(G_,cs[0],wd*3.2,3,x,.03,-2,-Math.PI/2,0,.4);halo(G_,cs[0],wd*2.6,2.4,x,3.5,-3.2,0,0,.4)}else halo(G_,w?0xe8e6b0:0xff8a2a,wd*2,2.6,x,2.1,-4.2,0,0,.28);
   board(w,names[w],Math.min(3.8,wd*2),w===0?.62:.7,x,3.45,-2.95,['#3a2a1c','#d9d4bf','#0b1130'][w],['#e8c98a',['#3a4a2a','#1f6a3a','#7a1c1c'][k],['#ff6fb0','#5cf0a8','#ffb35c'][k]][w],['Georgia,serif','Arial,sans-serif','Arial,sans-serif'][w]);
   LIT[w]&&LIT[w].push([x-1,2.2,-2.6,w?1.7:1.9])}
  /* what's on the counter */
  const A=mkG[0],Bq=mkG[1],C=mkG[2];
  if(k===0){for(let n=0;n<4;n++){const s=nest(A,x-1.3+n*.5,1.95,-4.85);box(s,.07,1,.03,0xb8bcc0);box(s,.3,.06,.06,0x7a5a2a,0,-.45,0);box(s,.05,.24,.05,0x3a2a1c,0,-.6,0)}cyl(A,.42,.42,.07,12,0x7d1626,x+1.2,1.95,-4.85,Math.PI/2);cyl(A,.14,.14,.1,8,0xb8bcc0,x+1.2,1.95,-4.8,Math.PI/2);box(A,.5,.16,.3,0x8d9196,x-1.1,1.14,-3.5);
   for(let n=0;n<4;n++)box(Bq,.62,.42,.42,[0x4d5b40,0x5a5138,0x3c4732,0x6a6248][n],x-1.3+n*.8,1.85+(n%2)*.4,-4.8);box(Bq,.8,.3,.5,0x4d5b40,x-1.1,1.2,-3.5);cyl(Bq,.17,.2,.16,8,0x4d5b40,x+1.2,1.14,-3.5);
   for(let n=0;n<4;n++){pill(C,shell(0x5a86f0),.07,.6,x-1.2+n*.6,1.95,-4.8,0,0,.5);pill(C,glow(n%2?CY:HOT),.03,.3,x-1.2+n*.6,2.2,-4.75,0,0,.5)}}
  else if(k===1)for(let n=0;n<4;n++){const cx=x-1.4+n*.93;for(const [G_,c] of [[A,0x5a4230],[Bq,0x4a7a5a]])box(G_,.8,.2,.8,c,cx,1.15,-3.45);const co=[0xb83a2a,0x9ab04a,0xd9883a,0xc9b04a][n];for(let m=0;m<6;m++){for(const G_ of [A,Bq])add(G_,new T.IcosahedronGeometry(.14,0),co,cx-.23+(m%3)*.23,1.32,-3.62+Math.floor(m/3)*.3);if(m<2)pill(C,glow([0x5cf0a8,0xd8ff6a,0xffb35c,0xff6fb0][n]),.07,.3,cx-.2+m*.4,1.35,-3.5)}for(let m=0;m<2;m++)cyl(C,.14,.14,.55,14,shell(0x9fd0ff),cx-.2+m*.4,1.33,-3.5).material.opacity=1}
  else{for(let n=0;n<3;n++){cyl(A,.36,.32,.8,9,0x6b4a2e,x+3.1+(n%2)*.75,.4+(n>1?.8:0),-3.9+(n===1?.2:0));for(const y of [.18,.6])cyl(A,.37,.37,.06,9,0x2c2a2c,x+3.1+(n%2)*.75,y+(n>1?.8:0),-3.9+(n===1?.2:0));cyl(Bq,.24,.24,.62,10,0x9a9c98,x+3.1+n*.55,.31,-3.9)}
   for(let n=0;n<4;n++){cyl(A,.09,.08,.2,7,0x8a6a3a,x-1.6+n*.9,1.16,-3.4);cyl(Bq,.07,.055,.2,8,n%2?0xc98a2a:0x3a1c12,x-1.6+n*.9,1.16,-3.4);cyl(C,.08,.05,.24,12,glow(n%2?CY:HOT),x-1.6+n*.9,1.18,-3.4)}
   for(const w of [0,1,2])for(const q of [-1,1]){const tx=x+q*1.5,tz=.2+q*.7,c=[0x5a4230,0x7a7a72,0x2c3a78][w];cyl(mkG[w],.55,.55,.08,w===2?20:8,c,tx,.78,tz);cyl(mkG[w],.07,.12,.76,6,c,tx,.38,tz);cyl(mkG[w],.24,.22,.42,w===2?16:7,c,tx+.95,.21,tz+.1)}}});
 /* the range: a rope, a lane, and a bank to stop what misses */
 for(const w of [0,1,2]){const c=[0x5a4230,0x7d807c,0x3a4a86][w],G_=mkG[w];for(let z=-5.9;z<2.5;z+=1.38)box(G_,.12,.9,.12,c,438.2,.45,z);box(G_,.1,.1,8.4,c,438.2,.88,-1.8);for(let x=439;x<461;x+=2.4)box(G_,.12,1.3,.12,c,x,.65,2.55);for(const y of [.5,1.15])box(G_,23,.08,.08,c,450,y,2.55);
  box(G_,.8,4.4,8.4,[0x5c5030,0x6d5c44,0x1a2348][w],460.4,2.2,-1.8);if(w===2)for(let y=.5;y<4.4;y+=.8)box(G_,.05,.05,8.4,glow(0x2b5fd0),459.96,y,-1.8);
  for(const q of [2.8,5.9])box(G_,.4,3.6,.4,c,461,1.8,q);box(G_,.5,.4,3.5,c,461,3.7,4.35);board(w,['TO THE WYRM','DOCK ROAD','DOCK 6'][w],2.6,.6,460.7,3.7,4.35,['#3a2a1c','#17473a','#0b1130'][w],['#e8c98a','#e9e7d2','#35e6ff'][w],'Georgia,serif',-Math.PI/2);board(w,['TEST THY AIM','RANGE','CALIBRATION'][w],3,.65,437.9,2.6,-4.2,['#3a2a1c','#d9d4bf','#0b1130'][w],['#e8c98a','#7a1c1c','#5cf0a8'][w],'Georgia,serif',-Math.PI/2);box(G_,.1,2.9,.1,c,438.1,1.45,-5.7);box(G_,.1,2.9,.1,c,438.1,1.45,-2.7);
  LIT[w]&&LIT[w].push([437,2.4,-2,1.3],[448,3,-1.5,2.2],[456,3,-2,2.2]);if(w===2)halo(G_,CY,18,7,449,.04,-2,-Math.PI/2,0,.25)}}
for(const w of [0,1,2]){const n=nest(mkG[w],460.9,0,2.75);box(n,.12,1.5,3.1,w===2?glow(HOT):[0x5a4230,0x59594f][w],0,.8,1.6)}
/* the people. x, z, facing, then what each period calls them and what they mutter */
const FOLK=[
 {x:408,z:-4.1,ry:0,look:[[0x5a3a2a,0],[0x4d5b40,0x3c4732],[0x5a86f0,HOT]],who:['Armorer','Surplus man','Arms vendor'],say:[['Good yew, this. It was my grandsire\'s tree.','I sold a knight a shield at Lammas. His horse came home with it.','Swords, mail, broadheads! What lack ye?'],
  ['That\'s proper army, that. Belgian.','Camera\'s not plugged in, if you\'re wondering.','I can do you two stoves for thirty.'],
  ['Stun, burn or cut. Pick a setting.','Your hand is not on file. We sell to any hand.','New cells in. Old cells half price.']],early:[['Ten gold for the yew bow. I\'ll take no oaths for it.','What lack ye? Show me thy purse first.']]},
 {x:417,z:-4.1,ry:0,look:[[0x6a7a4a,0x8a7a5a],[0x2f7a4a,0],[0x39d08a,0x5cf0a8]],who:['Grocer','Greengrocer','Nutrient clerk'],say:[['Neeps and worts! Fresh neeps!','The wyrm hath burnt my barley, root and ear.','Handle not the neeps if thou wilt not buy.'],
  ['Pound a bowl, come on, pound a bowl!','They\'ve had that crane going again. I can smell it on the plums.','Two for one on your bananas.'],
  ['Tube or block? Block is cheaper.','One real tomato. Viewing only.','Next. Next, please.']],early:[['Who hath fruit? I\'ll pay good gold for it!','We\'ve had naught but neeps since Candlemas.','My lord would give ten gold for a little pepper. There\'s none this side of the sea.'],
  ['Free apples, down the arcade! They\'re only going in the skip!','I\'m not carrying them back here, love. My knee\'s gone.'],
  ['Pepper? Use the machine. Far corner.','Taste was removed in 2270. We still have the pepper.']]},
 {x:427,z:-4.1,ry:0,look:[[0x8a6a4a,0],[0x2a2422,0],[0xff9a3c,AM]],who:['Innkeeper','Landlord','Bartender unit'],say:[['Pay thy reckoning ere thou goest up to the wyrm.','A bard sups here nightly, and never yet hath paid.','Mind the step. A friar brake his leg on it.'],
  ['That watchman\'s been in. Had four pints and went back on shift.','Kitchen\'s shut. I can do you a toastie.','Cash only, the machine\'s down.'],
  ['Oil, coolant or gin?','Table four has not moved since Tuesday.','Last orders in nine minutes.']]},
 {x:424.4,z:.4,ry:1.2,look:[[0x6b6058,0x4a4847],[0x4a5f7c,0x23241f],[0x8a5cff,CY]],who:['Old soldier','Regular','Courier'],say:[['I saw the wyrm at Michaelmas. It had my brother in its jaws.','They say it sleepeth at the sound of a bell. I\'ll not go and try it.'],
  ['Red XR2i, came round there sideways. Nearly had my foot.','I told the copper I was in the toilet.'],
  ['Saw a hover car on the old flyover. Nobody flies that.','I am paid by the minute. So I am standing here.']],early:[0,
  ['I\'m only stopping for the one.'],
  ['Slow night. No parcels.']]},
 {bow:true,x:433.6,z:-1.8,ry:-1.9,look:[[0x3a4a34,0x5a3a22],[0x5c5444,0x7a1c1c],[0xc9d2ee,0x5cf0a8]],who:['Range keeper','Range officer','Range drone'],say:[['Five butts. Strike them all, then go and drink.','Two of them move. Loose ahead of them.','Draw to thine ear, and it will fly the truer.'],
  ['Five targets. Do the lot and the pub\'s just there.','Ear defenders are in the bucket.','Squeeze it, don\'t yank it.'],
  ['Five targets. Hit five. Then bar.','Two targets move.','No wind tonight.']],early:[['Hast thou no bow? Then stand clear of the butts.'],
  ['You can\'t come in here without a gun, mate. I know how that sounds.'],
  ['No weapon detected. Range closed to you.']]},
 {x:430.4,z:-.9,ry:-.7,on:()=>S.early,look:[[0x26262c,0x1c1c22],[0x2c2e34,0x1c1c20],[0x39406a,HOT]],who:['Stranger','Bloke in the corner','Contractor'],say:[['Sit, if thou wilt.','Thou hast a hungry look.'],
  ['Someone\'s sat there, mate.'],
  ['Hiring. Bring own kit.']]}];
for(const f of FOLK)f.k=[0,1,2].map(w=>person(w,f.x,f.z,f.ry,...f.look[w]));
let talkT=0,talker=null,talkN=0,told2=false;
const chatter=dt=>{let n=null,b=4.2;if(amb.phase){const e=$('talk'),l=amb.line;e.hidden=!l;if(!l)return;e.firstChild.textContent=l[0].who[S.world];e.lastChild.textContent=l[1];return bubble(e,l[0])}
 if(S.play&&S.mkt&&!cutting)for(const f of FOLK){if(f.on&&!f.on())continue;const d=Math.hypot(f.x-P.p.x,flat()?1:f.z-P.p.z);if(d<b){b=d;n=f}}
 if(n!==talker){talker=n;talkT=0;talkN=Math.floor(clock*3)%3}talkT+=dt;if(talkT>5.5){talkT=0;talkN++}const e=$('talk');if(!n){e.hidden=true;return}
 const l=S.early&&n.early&&!(n.bow&&S.deal>1)&&n.early[S.world]||n.say[S.world],t=l[talkN%l.length],p=V(n.x,2.05,n.z).project(cam);e.hidden=p.z>1||Math.abs(p.x)>1.1||talkT>4.8;if(e.hidden)return;if(e.lastChild.textContent!==t){e.firstChild.textContent=n.who[S.world];e.lastChild.textContent=t}
 bubble(e,n);
 if(S.world!==BARD&&!S.early&&!told2&&b<3&&S.deal<2){told2=true;note('In this story you never stopped here, so nobody will deal with you. The bard remembers it differently.',7)}};
const bubble=(e,n)=>{const p=V(n.x,2.05,n.z).project(cam),w=e.offsetWidth,h=e.offsetHeight;e.style.left=Math.max(10,Math.min(innerWidth-w-10,(p.x+1)/2*innerWidth-w/2))+'px';e.style.top=Math.max(innerWidth<=620?150:112,Math.min(innerHeight-h-170,(1-p.y)/2*innerHeight-h-6))+'px'};
/* ---------- earlier ----------
   No weapon and no gold. Things are worth different amounts in different centuries, so you carry them between stories:
   free apples (watchman) sell for one gold (bard), which buys pepper (Sentinel), which sells for ten (bard), which buys the bow. */
const BAGS=2;   // the grocer only takes this many, so apples alone never reach ten gold
const buyBow=()=>{if(S.deal>1)return note('“We are quit, thou and I. Shoot straight.”',5);
 if(S.gold<10)return note('“On trust? Nay, not this time. I know not why, but I like it not. Ten gold, here in my hand.”',8);
 S.gold-=10;S.deal=2;hintN=0;chime();hud();note('Ten gold, paid. The bow is yours.',7)};
let shake=0;
const machine=()=>{if(S.jam){S.jam=0;S.pep=1;shake=.5;hintN=0;tone(80,.25,'square',.16,40);setTimeout(()=>tone(1300,.2,'sine',.08,1760),260);hud();return note('It drops. One shaker of black pepper.',6)}
 if(S.pep||S.spice)return note('“SOLD OUT. THANK YOU.”',4);if(!S.gold)return note('Pepper, one gold. You have no gold.',4);
 S.gold--;S.jam=1;hintN=0;tone(900,.12,'square',.05,1200);setTimeout(()=>tone(200,.5,'sawtooth',.06,90),300);hud();note('It takes your gold. The pepper slides forward and sticks behind the glass.',6)};
const trade=()=>S.world===BARD?S.pep?{say:'Sell the pepper',go(){S.pep=0;S.spice=1;S.gold+=10;hintN=0;chime();hud();note('“By the rood, is that pepper? Here, ten gold, and tell no one I had it of thee.”',7)}}
  :S.bag&&S.sold<BAGS?{say:'Sell the apples',go(){S.bag=0;S.sold++;S.gold++;hintN=0;tone(880,.3,'triangle',.12,1320);hud();note(S.sold===BAGS?'“One gold. But bring no more, I have apples enough. Now for pepper, I\'d give ten gold the handful.”':S.sold>1?'“One gold the bag, as before.”':'“Somewhat soft. But fruit it is, God be thanked. Here, one gold.” Nine more would buy the bow.',8)}}
  :{say:'Talk to the grocer',go(){note(S.spice?'“My lord shall have it on his goose tonight.”':S.sold>=BAGS?'“No more apples. Bring me pepper, and I\'ll give thee ten gold the handful.”':'“Hast thou fruit? I\'ll pay good gold for fresh fruit. We have had none this month.”',7)}}
 :S.world===WATCH?S.bag?{say:'Talk to the greengrocer',go(){note('“One each, love. Get rid of that one first.”',5)}}
  :{say:'Talk to the greengrocer',go(){note('“Free apples? They\'re in a heap down the arcade, help yourself. Only they\'ve gone and locked the shutter on it.”',9)}}
  :{say:'Talk to the nutrient clerk',go(){note('“We do not stock pepper. There is a machine for that, in the far corner of the square.”',7)}};
const stock=(()=>{const n=mkG[1].children.length;board(1,'FREE APPLES: SEE ARCADE',2.6,.42,417,.62,-3.07,'#d9d4bf','#7a1c1c','Arial,sans-serif');return mkG[1].children.slice(n)})();
const deal=()=>{if(S.deal===0){S.deal=1;tone(330,.3,'triangle',.08);return note('“A bow, for the wyrm road? That is ten gold. Hast none? Then swear thou\'lt pay me ten, and I\'ll hold thee to it.”',9)}
 if(S.deal===1){S.deal=2;S.debt=10;chime();hintN=0;hud();return note('You give your word. The bow is yours, and you owe the armorer ten gold. The range is past the tavern.',9)}
 note('“Ten gold thou owest me. I have cut it in the doorpost.”',6)};

/* ---------- the weapon: a bow, a handgun or a phaser, depending on who's telling it ---------- */
const armed=()=>S.play&&S.mkt&&S.view===EYE&&amb.phase===2||S.play&&S.mkt&&S.deal>1&&S.view===EYE&&!amb.phase&&(S.marks<5||rangeT>0)&&P.p.x>431&&P.p.x<438.2;
const gunG=nest(scene,0,0,0),guns=[nest(gunG,.2,-.12,-.62),nest(gunG,.17,-.15,-.5),nest(gunG,.2,-.2,-.5)];let nock,cord,flash_;
{const b=guns[0];b.rotation.z=-.3;const arc=add(b,new T.TorusGeometry(.42,.014,5,16,2.3),0x8a5a2e);arc.rotation.set(0,Math.PI/2,0);arc.rotation.order='YXZ';arc.rotation.set(0,Math.PI/2,-1.15);arc.position.z=.2;box(b,.04,.14,.05,0x3a2a1c,0,0,-.22);box(b,.08,.1,.09,0xd9a27a,.01,-.02,-.2);box(b,.09,.09,.34,0x5a4a34,.05,-.09,-.02,-.3);
 cord=new T.Line(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,.383,.03,0,0,.03,0,-.383,.03],3)),new T.LineBasicMaterial({color:0xe8e0cc}));cord.frustumCulled=false;b.add(cord);nock=nest(b,0,.03,.03);box(nock,.014,.014,.62,0xc9b27a,0,0,-.3);cone(nock,.02,.07,4,0xb8bcc0,0,0,-.64,-Math.PI/2);box(nock,.05,.004,.1,0xe8e0cc,0,0,-.03);box(nock,.08,.08,.08,0xd9a27a,.02,-.03,.03);
 const h=guns[1];box(h,.055,.07,.34,0xa4a9b2,0,.05,-.06);box(h,.05,.045,.26,0x5c6068,0,0,-.03);const gr=box(h,.05,.2,.08,0x4a4038,0,-.1,.08);gr.rotation.x=.25;box(h,.012,.02,.012,0xe8e4d4,0,.095,-.21);box(h,.09,.12,.11,0xd9a27a,.005,-.09,.09,.25);box(h,.11,.1,.3,0x7d8d98,.02,-.16,.26,.35);flash_=halo(h,0xffd070,.5,.5,0,.06,-.3,0,0,1);
 const f=guns[2],m=shell(0xe6e9f6,0x2a3154),bl=shell(0x5a86f0);pill(f,m,.05,.26,0,.05,-.04,Math.PI/2);pill(f,glow(CY),.018,.2,0,.105,-.05,Math.PI/2);pill(f,m,.03,.12,0,.05,-.24,Math.PI/2);ball(f,glow(HOT),0,.05,-.33,.022,.022,.022);pill(f,bl,.035,.12,0,-.07,.08,.3);ball(f,bl,0,-.08,.1,.06,.07,.065);pill(f,bl,.05,.24,.02,-.14,.26,1.2)}
const MARKS=[[444,1.3,-2.6,0],[447.5,1.7,.6,0],[450.5,1.3,-4.6,0],[453,1.9,-1.6,2.2],[456.5,1.5,-2,3]].map(([x,y,z,r],i)=>{const n=nest(scene,x,0,z),k=nest(n,0,0,0),ring=(cs)=>tex(64,64,g=>{cs.forEach((c,j)=>{g.fillStyle=c;g.beginPath();g.arc(32,32,31-j*6.2,0,7);g.fill()})}),c=[0,1,2].map(w=>nest(k,0,0,0));
 const face=(w,cs)=>add(c[w],new T.CircleGeometry(.62,w===2?28:12),new T.MeshBasicMaterial({map:ring(cs),side:T.DoubleSide,transparent:true}),-.08,y,0,0,-Math.PI/2);face(0,['#a58a4a','#e0d3a8','#7d1626','#e0d3a8','#7d1626']);face(1,['#e8e4d4','#23241f','#e8e4d4','#23241f','#c2281e']);face(2,['#ff2e88','#0b1130','#35e6ff','#0b1130','#ffffff']);
 cyl(c[0],.66,.66,.14,12,0x8a7440,0,y,0,0,0,Math.PI/2);for(const q of [-1,1])bar(c[0],V(.05,y,q*.2),V(.3,0,q*.6),.04,0x4a3527);box(c[1],.06,y,.08,0x59594f,.05,y/2,0);box(c[1],.04,1.2,1.2,0x7d807c,0,y,0);halo(c[2],HOT,2.2,2.2,-.1,y,0,0,Math.PI/2,.5);cyl(c[2],.2,.3,.1,16,shell(0x3a4a86),0,.05,0);
 return {n,k,c,x,y,z,r,down:0,hit:false,fall:0}});
const shots=[...Array(14)].map(()=>{const n=nest(scene,0,-50,0),c=[0,1,2].map(()=>nest(n,0,0,0));box(c[0],.03,.03,.7,0xc9b27a,0,0,-.3);box(c[0],.12,.01,.14,0xe8e0cc,0,0,-.58);cone(c[0],.04,.12,4,0xb8bcc0,0,0,.08,Math.PI/2);ball(c[1],glow(0x0a0a0a),0,0,0,.05,.05,.05);halo(c[2],HOT,.5,.5,0,0,0,0,Math.PI/2,.9);return {n,c,kind:0,v:V(),fly:false,life:0,on:null}});
const beam=add(scene,new T.CylinderGeometry(.03,.03,1,6),new T.MeshBasicMaterial({color:HOT,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));
let rangeT=0,draw_=-1,shotN=0,kick=0,beamA=0,shotCool=0;
const strike=(m,p)=>{if(m.foe)return struck(m);if(m.down>0)return;m.down=1e9;  // a hit target stays down, so whatever is standing still counts
 {const a=$('aim').classList;a.remove('hit');void $('aim').offsetWidth;a.add('hit')}tone([420,1500,900][S.world],.25,'triangle',.12,[180,1100,1800][S.world]);if(!m.hit){m.hit=true;S.marks=MARKS.filter(q=>q.hit).length;
 note(S.marks>4?'All five!':S.marks+' of 5.',S.marks>4?10:3);if(S.marks>4){rangeT=1.5;hintN=0;chime()}}};
/* where a straight path from a, along d, first meets a target or the bank */
const trace=(a,d,max)=>{if(amb.phase===2)return traceFoes(a,d,max);let best=null;if(d.x>.001)for(const m of [...MARKS,null]){const x=m?m.n.position.x-.1:459.95,t=(x-a.x)/d.x;if(t<0||t>max||best&&t>best.t)continue;const p=a.clone().addScaledVector(d,t);if(m?m.down<=0&&Math.hypot(p.y-m.y,p.z-m.n.position.z)<(touch?.82:.72):p.y<4.4&&p.y>0&&p.z<2.4&&p.z>-6)best={t,p,m}}if(d.y<0){const t=-a.y/d.y;if(t<=max&&(!best||t<best.t))best={t,p:a.clone().addScaledVector(d,t),m:null}}return best};
const fireDown=()=>{if(!armed()){if(S.play&&S.mkt&&S.deal>1&&S.marks<5&&S.view===EYE)note('Not in the market. The range is past the tavern.',3);return}if(shotCool>0)return;if(S.world===BARD){draw_=0;tone(90,.4,'triangle',.05,150);return}
 const a=cam.position.clone(),d=V(0,0,-1).applyQuaternion(cam.quaternion),h=trace(a,d,80),s=shots[shotN++%shots.length];kick=1;if(h){s.kind=S.world;s.fly=false;s.life=8;s.n.position.copy(h.p).x-=.03;s.on=h.m;if(h.m){strike(h.m,h.p);if(h.m.foe)s.life=.12}}
 if(S.world===WATCH){shotCool=.12;tone(210,.2,'sawtooth',.22,38);tone(1400,.05,'square',.12,300)}else{shotCool=.18;beamA=1;const m=guns[2].localToWorld(V(0,.05,-.34)),e=h?h.p:a.addScaledVector(d,60),l=e.clone().sub(m);beam.position.copy(m).add(e).multiplyScalar(.5);beam.scale.y=l.length();beam.quaternion.setFromUnitVectors(V(0,1,0),l.normalize());tone(1900,.35,'sawtooth',.06,240);tone(900,.3,'sine',.09,1700)}};
const fireUp=()=>{if(draw_<0)return;const pw=Math.min(1,.75+draw_*.5);draw_=-1;if(!armed()||S.world!==BARD)return;const s=shots[shotN++%shots.length];s.kind=0;s.fly=true;s.life=20;s.on=null;s.n.position.copy(cam.position).add(V(.06,-.05,-.4).applyQuaternion(cam.quaternion));s.v.copy(V(0,.015,-1).applyQuaternion(cam.quaternion)).multiplyScalar(60*pw);shotCool=.12;kick=.5;tone(160,.18,'triangle',.18,70);tone(600,.07,'square',.03,200)};
let atRope=false;
const marketFx=dt=>{{const r=S.play&&S.mkt&&!amb.phase&&S.deal>1&&S.marks<5&&P.p.x>432&&P.p.x<438.2&&P.p.z<4;if(r&&!atRope&&S.view!==EYE)note(by('3','Eyes')+' to take aim.',5);atRope=r}for(const n of mkG)n.visible=S.mkt;chatter(dt);ambFx(dt);const a=armed();gunG.visible=a;beam.visible=beamA>0&&a;beamA=Math.max(0,beamA-dt*5);beam.material.opacity=beamA;$('shoot').hidden=!a;$('jump').hidden=a;
 if(rangeT>0&&S.mkt&&(rangeT-=dt)<=0){draw_=-1;for(const m of MARKS)m.down=1e9;P.face=-Math.PI/2;if(S.view!==ISO)setView(ISO,true);hud();note(S.early?'All five. Go and see the stranger at the tavern.':'Time for a drink. The tavern is back to the left.',6)}if(!S.mkt){for(const m of MARKS)m.n.visible=false;for(const s of shots)s.n.visible=false;return}
 shotCool=Math.max(0,shotCool-dt);kick*=Math.exp(-dt*11);if(draw_>=0){draw_+=dt;if(!a||S.world!==BARD)draw_=-1}
 for(const [i,f] of FOLK.entries())for(const k of f.k){k.rotation.y=Math.sin(clock*.7+i*2)*.22;k.position.y=Math.abs(Math.sin(clock*1.3+i))*.02}
 for(const m of MARKS){m.n.visible=true;m.down=Math.max(0,m.down-dt);m.fall+=((m.down>.3?1:0)-m.fall)*Math.min(1,dt*(m.down>.3?14:5));m.k.rotation.z=-m.fall*1.45;m.n.position.z=m.z+(m.r?Math.sin(gt*.9+m.x)*m.r:0)}
 for(const s of shots){s.life-=dt;s.n.visible=s.life>0&&!(s.on&&s.on.down>0);if(!s.fly||s.life<=0)continue;const d=s.v.clone().multiplyScalar(dt);const h=trace(s.n.position,d,1);if(h){s.fly=false;s.n.position.copy(h.p);s.on=h.m;if(h.m){strike(h.m,h.p);if(h.m.foe)s.life=.05}else tone(120,.1,'triangle',.06,60)}else{s.n.position.add(d);s.v.y-=5*dt}s.n.quaternion.setFromUnitVectors(V(0,0,1),s.v.clone().normalize())}
 if(a){gunG.position.copy(cam.position);gunG.quaternion.copy(cam.quaternion);const q=draw_<0?0:Math.min(1,draw_*1.6),b=guns[0],c=cord.geometry.attributes.position,z=.03+q*.3;c.setZ(1,z);c.needsUpdate=true;nock.position.z=z;nock.visible=shotCool<=.05;b.position.x=.2-q*.09;b.rotation.z=-.3+q*.12;
  for(const i of [1,2]){guns[i].position.z=-.5+kick*(i===1?.09:.04);guns[i].rotation.x=kick*(i===1?.3:.1)}flash_.visible=S.world===WATCH&&kick>.6}};
const toEarlier=()=>{ambReset();Object.assign(S,{play:true,early:true,deal:0,debt:0,marks:0,gold:0,bag:0,sold:0,pep:0,spice:0,jam:0});rangeT=0;for(const m of MARKS){m.hit=false;m.down=0}talker=null;$('hud').hidden=false;toMarket();note('No weapon, and no gold. Ask around.',6);cv.focus();
 /* the word lingers over the market for a moment */
 const e=$('tbc');e.hidden=false;e.classList.add('off');setTimeout(()=>{if(!amb.phase){e.hidden=true;e.classList.remove('off')}},1700)};
const toMarket=()=>{S.drive=false;S.mkt=true;S.far=true;cine(false);release();S.world=oldW=BARD;S.view=ISO;wt=1;vt=1;P.p.set(403,0,1);P.v.set(0,0,0);P.safe.copy(P.p);P.face=Math.PI/2;P.yaw=-Math.PI/2;P.pitch=0;P.stun=.2;fy=0;now=goal();saidT='';hintN=0;hud();if(!calm){from={...now,H:now.H*2.1,ox:now.ox+9,oz:now.oz-5,q:now.q.clone()};vt=0;vdur=4.5}note('The armorer is the first stall along.',6)};

/* ---------- the ambush ----------
   After the range you go for a drink. phase 1: at the bar, somebody warns you. 2: they come, and the stories start to tear.
   3: to be continued. t counts seconds within a phase */
const FALLS=[3.2,6,8.8],ARRIVE=14.2,WIND=1,SWING=.28,BAR=V(427,0,-2.45);
const amb={phase:0,t:0,mixed:false,n:0,line:null,tear:0,roll:0,bands:[],march:0};
const sqG=[0,1,2].map(w=>nest(mkG[w],0,0,0));
const ambG=[0,1,2].map(w=>nest(mkG[w],0,0,0));
{/* the far side of the square. Hidden from the side, because that's where the side view looks from */
 for(const w of [0,1,2]){const G_=sqG[w];
  /* houses down the west side, a low wall to the east, a rope along the south */
  for(let z=-3,i=0;z<4;z+=6,i++){const h=w===2?rnd(9,18):rnd(4.6,7);slab(w,'lit',0,V(392.6,h/2,z),5.6,5.6,h,0,[[0x6b6255,0x57534f],[0x7a5240,0x6d6a5c],[0x1a2348,0x2a2050]][w][i%2]);if(w===0)for(let k=0;k<4;k++)slab(0,'lit',0,V(392.6,h+.3+k*.6,z),6-k*1.3,6.1,.62,0,0x3a2c28);for(let y=2.4;y<h-.6;y+=w===2?1.3:2)for(const q of [-1.6,1.4])if(rnd()<.45)slab(w,'glow',0,V(395.45,y,z+q),.05,w===2?1:.7,w===2?.28:.8,0,w===2?[CY,HOT,AM][Math.floor(rnd(0,3))]:0xd9a24a)}
  slab(w,'lit',0,V(461.7,.7,21.5),.7,31,1.4,0,[0x5c5850,0x74503c,0x2c3868][w]);slab(w,'lit',0,V(461.7,1.45,21.5),.9,31,.14,0,[0x77726a,0x99977f,0x4b5a86][w]);
  for(let x=397;x<461;x+=3.2)slab(w,'lit',0,V(x,.5,24.9),.14,.14,1,0,[0x4a3527,0x59594f,0x3a4a86][w]);slab(w,w===2?'glow':'lit',0,V(429,.85,24.9),64,.06,.06,0,[0x8a7a5a,0x8a8d88,HOT][w]);
  /* something in the middle to walk around: a well, a dry fountain, a news column */
  if(w===0){cyl(G_,1.3,1.4,.95,10,0x67625c,410,.47,14);cyl(G_,1.05,1.05,.1,10,0x0a0c10,410,.93,14);for(const q of [-1,1])box(G_,.16,2.5,.16,0x4a3527,410+q*1.2,1.25,14);const r=cone(G_,1.9,1,4,0x46342c,410,2.95,14,0,Math.PI/4);cyl(G_,.09,.09,2.3,6,0x5a4230,410,1.9,14,0,0,Math.PI/2)}
  else if(w===1){cyl(G_,1.8,1.9,.55,12,0x8b8778,410,.27,14);cyl(G_,1.5,1.5,.1,12,0x2c302c,410,.53,14);cyl(G_,.25,.4,1.6,8,0x7d7a6c,410,.8,14);cyl(G_,.8,.3,.25,10,0x8b8778,410,1.65,14)}
  else{cyl(G_,1.2,1.4,.5,24,shell(0x3a4a86),410,.25,14);cyl(G_,.7,.7,3.4,24,new T.MeshBasicMaterial({color:CY,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}),410,2.1,14);for(const y of [1.1,1.9,2.7])add(G_,new T.TorusGeometry(.75,.03,6,28),glow(y===1.9?HOT:CY),410,y,14,Math.PI/2);halo(G_,CY,8,8,410,.04,14,-Math.PI/2,0,.4)}
  for(let x=374,i=0;x<482;x+=6,i++){const h=w===2?rnd(10,24):rnd(5,9),z=39;slab(w,'lit',0,V(x,h/2,z),5.7,4,h,0,[[0x6b6255,0x57534f],[0x7a5240,0x6d6a5c],[0x1a2348,0x2a2050]][w][i%2]);
   if(w===0){for(let k=0;k<4;k++)slab(0,'lit',0,V(x,h+.3+k*.6,z),6-k*1.4,4.4,.62,0,0x3a2c28);for(const q of [-2.6,0,2.6])slab(0,'lit',0,V(x+q,h/2,z-2.05),.2,.12,h,0,0x33261f)}
   for(let y=2.6;y<h-.6;y+=w===2?1.2:2)for(const q of [-1.7,0,1.7])if(rnd()<.35)slab(w,'glow',0,V(x+q,y,z-2.06),w===2?1:.7,.05,w===2?.28:.9,0,w===2?[CY,HOT,AM][Math.floor(rnd(0,3))]:0xd9a24a)}
  for(const [x,z] of [[420,9],[434,9],[419,20],[435,20]]){if(w===0){cyl(G_,.06,.08,2.2,6,0x33261f,x,1.1,z);cone(G_,.2,.6,6,glow(0xff9a3c),x,2.5,z);halo(G_,0xff7a2a,4,4,x,2.5,z,0,0,.6)}else{box(G_,.12,5,.12,w===1?0x59594f:0x3a4a86,x,2.5,z);box(G_,.7,.12,.3,glow(w===1?0xffc777:0xbfeaff),x,5,z);halo(G_,w===1?0xffa040:CY,4,4,x,4.9,z,0,0,.5)}LIT[w]&&LIT[w].push([x<427?424.6:429.4,2.8,z,2.6])}}
 bake(sqG);
 const v=nest(ambG[1],420.5,0,30);v.rotation.y=.5;box(v,2.2,2.2,5,0xd8d8cc,0,1.4,0);for(let i=0;i<8;i++)for(const y of [0,1])box(v,.02,.3,.6,(i+y)%2?0x2a4aa8:0xd8d83a,1.12,1.1+y*.3,-2.1+i*.6);box(v,1.9,.7,.05,0x2c3a42,0,1.9,-2.52);
 for(const [x,h] of [[417,.3],[436,-.4]]){const c=nest(ambG[2],x,3.5,29);c.rotation.y=Math.PI+h;hover(c,0x3a4a86)}}
/* through the west side. The bard remembers a cloister, open to anybody. In the watchman's time it's a dead shopping arcade behind a locked shutter: walk in as one, switch to the other */
const lumps=(par,c,r,at)=>{const g=new T.IcosahedronGeometry(r,0),s=g.attributes.position,v=[];for(const [x,y,z] of at)for(let i=0;i<s.count;i++)v.push(s.getX(i)+x,s.getY(i)+y,s.getZ(i)+z);const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.computeVertexNormals();return add(par,b,c)};
const applePile=nest(sqG[1],373.5,0,12.2),vend=nest(sqG[2],455,0,17);
{for(const w of [0,1,2]){const G_=sqG[w],wall=[0x57534f,0x6d6a5c,0x1a2348][w],cap=[0x46342c,0x99977f,0x4b5a86][w],bd=(...a)=>G_.add(board(w,...a)),lamp=(x,y,z,q=2.4)=>{LIT[w]&&LIT[w].push([x,y,z,q])};
  slab(w,'lit',0,V(382,2.6,3.4),28,5,5.2,0,wall);slab(w,'lit',0,V(365.6,2.6,14),4.8,20,5.2,0,wall);slab(w,'lit',0,V(382,5.3,3.4),28.4,5.4,.3,0,cap);slab(w,'lit',0,V(365.6,5.3,14),5.2,20.4,.3,0,cap);slab(w,'lit',0,V(382,.5,22.3),28,.5,1,0,cap);
  if(w===0){for(let i=0;i<6;i++){const x=370.6+i*4.6;slab(0,'lit',0,V(x,2,6.5),.5,.5,4,0,0x77726a);slab(0,'lit',0,V(x+2.3,1.9,5.95),3,.12,3.4,0,0x14131a);slab(0,'lit',0,V(x+2.3,3.9,6.4),4.6,.6,.45,0,0x67625c)}for(let i=0;i<4;i++){const z=8.4+i*4;slab(0,'lit',0,V(368.5,2,z),.5,.5,4,0,0x77726a);slab(0,'lit',0,V(368.4,3.9,z+1.6),.6,4,.45,0,0x67625c)}
   for(const [x,z,h] of [[370,21.3,1.1],[374,21.4,.8],[377.5,21.3,1.2],[382,21.4,.9],[385.6,21.3,1.2],[389,21.4,.7],[392.6,21.3,1]]){slab(0,'lit',0,V(x,h/2,z),.75,.18,h,.1*(h-1),0x77726a);}for(const x of [381,389]){slab(0,'lit',0,V(x,.4,14.5),2.5,1.1,.8,0,0x67625c);slab(0,'lit',0,V(x,.88,14.5),2.8,1.4,.16,0,0x8a857c);slab(0,'lit',0,V(x,1.02,14.5),1.7,.3,.12,0,0x77726a);slab(0,'lit',0,V(x-.4,1.02,14.5),.25,.8,.13,0,0x77726a)}
   slab(0,'lit',0,V(373.5,.35,12.2),3.2,2.8,.7,0,0x3a342c);slab(0,'lit',0,V(373.5,1.6,12.2),.2,.2,2.2,0,0x4a3527);slab(0,'lit',0,V(373.5,2.1,12.2),1.1,.2,.2,0,0x4a3527);
   for(const z of [6.6,21.4])slab(0,'lit',0,V(395.8,1.9,z),.9,.9,3.8,0,0x77726a);slab(0,'lit',0,V(395.8,4,8.4),.8,4.4,.5,0,0x67625c);
   for(const [x,z] of [[377,8.2],[391,8.2],[370.5,18]]){cyl(G_,.06,.08,1.9,6,0x33261f,x,.95,z);cone(G_,.18,.5,6,glow(0xff9a3c),x,2.1,z);halo(G_,0xff7a2a,3.4,3.4,x,2.1,z,0,0,.6);lamp(x,2.4,z+.8)}}
  else if(w===1){const NM=['SHOES 4 U','VIDEO HIRE','TO LET','CARDS & GIFTS','CLOSING DOWN'];NM.forEach((t,i)=>{const x=371+i*5.2;slab(1,'lit',0,V(x,1.4,6.05),4.4,.1,2.7,0,i===1?0x20262a:0x6e7472);if(i!==1)for(let y=.3;y<2.6;y+=.3)slab(1,'lit',0,V(x,y,6.12),4.4,.05,.05,0,0x4c514f);slab(1,'lit',0,V(x+2.6,1.8,6.1),.4,.3,3.6,0,0x8b8778);bd(t,4.2,.75,x,3.25,6.16,['#1f4a7a','#6a1f5a','#d9d4bf','#c98aa0','#a81f1f'][i],['#f2ead0','#ffe14a','#7a1c1c','#3a2030','#fff'][i],'Arial,sans-serif')});
   ['CAFE','TO LET','KEYS CUT'].forEach((t,i)=>{const z=9+i*5;slab(1,'lit',0,V(368.1,1.4,z),.1,4,2.7,0,0x6e7472);for(let y=.3;y<2.6;y+=.3)slab(1,'lit',0,V(368.17,y,z),.05,4,.05,0,0x4c514f);bd(t,3.8,.7,368.2,3.25,z,['#7a5a1c','#d9d4bf','#2a5a3a'][i],['#fff2cc','#7a1c1c','#f2ead0'][i],'Arial,sans-serif',Math.PI/2)});
   /* the shutter across the way in */
   for(const z of [6.3,14,21.7])slab(1,'lit',0,V(395.8,1.8,z),.35,.35,3.6,0,0x59594f);slab(1,'lit',0,V(395.8,3.4,14),.5,15.8,.7,0,0x4a4d48);for(let y=.2;y<3;y+=.4)slab(1,'lit',0,V(395.8,y,14),.05,15.4,.05,0,0x9a9c98);for(let z=7;z<21.6;z+=.9)slab(1,'lit',0,V(395.8,1.5,z),.04,.04,3,0,0x7a7d78);bd('THE ARCADE',4.4,.62,396.1,3.42,10.4,'#d9d4bf','#3a4a2a','Arial,sans-serif',Math.PI/2);bd('CLOSED',2.4,.55,395.92,1.7,17.6,'#a81f1f','#fff','Arial,sans-serif',Math.PI/2);
   for(const [x,z] of [[381,14.5],[389,14.5]]){slab(1,'lit',0,V(x,.4,z),2.8,1.4,.8,0,0xa8a294);slab(1,'lit',0,V(x,.83,z),2.3,.9,.08,0,0x5c4a30);for(const [q,h] of [[-.8,.9],[-.2,1.3],[.3,.7],[.85,1.1]])cone(G_,.3,h,5,0x6f8a4a,x+q,.85+h/2,z)}
   for(const [x,z,r] of [[378,21.4,.1],[391.5,21.4,-.12]]){const t=nest(G_,x,0,z);t.rotation.y=r;for(const y of [.45,.75,1])for(const q of [-1,1]){box(t,1,.03,.03,0x9a9c98,0,y,q*.28);box(t,.03,.03,.56,0x9a9c98,q*.5,y,0)}for(let i=-2;i<3;i++)for(const q of [-1,1])box(t,.02,.55,.02,0x9a9c98,i*.24,.73,q*.28);box(t,.04,.04,.6,0xa81f1f,-.62,1.05,0)}
   for(const [x,z] of [[374,8.2],[383,8.2],[372,18]]){box(G_,1.4,.08,.2,glow(0xe6f0d0),x,4.4,z);halo(G_,0xcfe0a8,4.4,3,x,4.3,z,0,0,.4);lamp(x,3.2,z+1.4,x===374?3.2:2)}
   /* what you came for */
   const A=[],Bn=[];for(let i=0;i<78;i++){const a=i*2.4,r=1.55*Math.sqrt((i%39+.5)/39),y=.13+(1.55-r)*(i>38?.62:.34);((i*7)%5<2?Bn:A).push([Math.cos(a)*r,y,Math.sin(a)*r])}lumps(applePile,0xa8342a,.17,A);lumps(applePile,0x8a7a34,.165,Bn);for(const [x,z,r,k] of [[-1.3,-1.1,.3,0],[1.2,-1.3,-.2,0],[1.5,.9,.5,.5]]){const c=nest(applePile,x,.3,z);c.rotation.set(0,r,k);for(const q of [-1,1]){box(c,.9,.5,.05,0x7a6a44,0,0,q*.3);box(c,.05,.5,.6,0x7a6a44,q*.45,0,0)}}
   const f=board(1,'FREE. TAKE SOME.',1.7,.42,373.5,2.05,11.2,'#d9d4bf','#7a1c1c','Arial,sans-serif');applePile.add(f);f.position.set(0,2,-1.35);box(applePile,.07,1.8,.07,0x6a5a3a,0,.9,-1.4)}
  else{for(let i=0;i<5;i++){const x=371.4+i*5.2,c=[CY,HOT,AM][i%3];slab(2,'lit',0,V(x,1.6,6.05),4.4,.1,3,0,0x0e1430);slab(2,'glow',0,V(x,3.3,6.12),4.4,.05,.06,0,c);slab(2,'glow',0,V(x,1.6,6.14),.08,.04,2.6,0,0x2b5fd0)}for(let i=0;i<3;i++)slab(2,'glow',0,V(368.2,3.3,9+i*5),.05,4,.06,0,[HOT,CY,AM][i]);
   for(const [x,z,h,c] of [[381,14.5,1.6,0x2a2050],[389,14.5,1.2,0x2c3868],[373.5,12.2,1.3,0x3a4a86]]){const d=z<13?2.8:1.4;slab(2,'lit',0,V(x,h/2,z),2.8,d,h,0,c);slab(2,'glow',0,V(x,h*.6,z+d/2+.02),2.4,.03,.05,0,h>1.5?HOT:CY)}
   for(const z of [6.4,21.6]){pill(G_,shell(0x3a4a86),.16,3.6,395.8,1.9,z);pill(G_,glow(CY),.03,3.2,396,1.9,z)}bd('CARGO',3,.6,395.9,3.6,8.8,'#0b1130','#5cf0a8','Arial,sans-serif',Math.PI/2);halo(G_,HOT,14,10,381,.04,14,-Math.PI/2,0,.22)}
  /* the far corner: a wayside cross, a phone box, a vending machine */
  if(w===0){slab(0,'lit',0,V(455,.2,17),1.5,1.1,.4,0,0x67625c);slab(0,'lit',0,V(455,1.5,17),.3,.3,2.4,0,0x77726a);slab(0,'lit',0,V(455,2,17),1.1,.3,.3,0,0x77726a)}
  else if(w===1){slab(1,'lit',0,V(455,2.3,17),1.2,1,.3,0,0x7a1c1c);for(const [x,z] of [[-.5,-.4],[.5,-.4],[-.5,.4],[.5,.4]])slab(1,'lit',0,V(455+x,1.1,17+z),.1,.1,2.2,0,0x7a1c1c);slab(1,'lit',0,V(455,1.1,16.6),1.05,.05,2.1,0,0x7f9298);slab(1,'lit',0,V(454.52,1.1,17),.05,.8,2.1,0,0x7f9298);slab(1,'lit',0,V(455.5,.5,17),.05,.8,1,0,0x7a1c1c);for(const y of [.7,1.4])slab(1,'lit',0,V(455,y,16.64),1.05,.05,.06,0,0x7a1c1c);slab(1,'lit',0,V(455,1.35,16.75),.42,.2,.7,0,0x1a1d1b);LIT[1].push([455,2.6,18.2,1.8])}}
 {const v=vend;box(v,1.5,2.2,.9,shell(0x2a3564),0,1.1,0);box(v,.95,1.3,.04,glow(0x0c1838),-.2,1.35,.45);for(let r=0;r<3;r++){box(v,.95,.03,.06,glow(0x5a6fd0),-.2,.78+r*.42,.47);for(let i=0;i<4;i++){cyl(v,.06,.07,.24,12,shell([0xe6e9f6,0x2a2f4a,0xd8ff6a][r]),-.53+i*.22,.93+r*.42,.48);ball(v,glow([AM,HOT,CY][r]),-.53+i*.22,1.06+r*.42,.48,.05,.035,.05)}}box(v,.24,.5,.03,glow(0x11204a),.5,1.4,.46);box(v,.16,.05,.02,glow(CY),.5,1.55,.48);box(v,.05,.14,.02,glow(AM),.5,1.32,.48);box(v,.8,.2,.03,glow(0x04060e),-.2,.32,.46);
  const f=board(2,'PEPPER  1 GOLD',1.5,.36,0,0,0,'#0b1130','#ffb35c','Arial,sans-serif');v.add(f);f.position.set(0,2.42,.42);halo(v,AM,5,4.4,0,1.4,.55,0,0,.5);halo(v,AM,6,5,0,.04,1.4,-Math.PI/2,0,.5)}
 bake(sqG)}
const blues=[-1,1].map(q=>halo(ambG[1],0x3a6aff,5,5,420.5+q*.8,3,27.3,0,0,.5));
/* the Sentinel's own kind, as it remembers them: black armour, a mask for a face, all in step. Built once, joined up by colour, then copied */
const fuse=g=>{const by=new Map();for(const m of [...g.children]){if(m.material.transparent)continue;m.updateMatrix();const q=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()).applyMatrix4(m.matrix);if(!by.has(m.material))by.set(m.material,[]);by.get(m.material).push(q);g.remove(m)}
 for(const [mt,l] of by){const b=new T.BufferGeometry();for(const k of ['position','normal']){const a=new Float32Array(l.reduce((n,q)=>n+q.attributes[k].array.length,0));let o=0;for(const q of l){a.set(q.attributes[k].array,o);o+=q.attributes[k].array.length}b.setAttribute(k,new T.BufferAttribute(a,3))}g.add(new T.Mesh(b,mt))}return g};
let unit_;const unit=()=>{if(unit_)return unit_;const RD=0xff1a22,ph=(color,emissive,specular,shininess)=>new T.MeshPhongMaterial({color,emissive,specular,shininess}),pl=ph(0x1a1e2a,0x0c0e18,0x98a4c4,60),ed=ph(0x343a4a,0x151925,0xa8b4d4,50),jt=ph(0x090a0e,0x040407,0x3a4258,20),fc=ph(0x565d6e,0x1c202b,0xb8c4e0,34),rd=glow(RD),dim=glow(0x7a1018),bk=glow(0x030306),G=()=>new T.Group();
 const rod=(g,m,a,b,r,r2=r,n=14)=>{const v=V(...b).sub(V(...a)),o=add(g,new T.CylinderGeometry(r2,r,v.length(),n),m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o};
 const leg=G();rod(leg,jt,[0,0,0],[0,-.84,0],.06);rod(leg,pl,[0,-.4,.01],[0,-.02,0],.092,.125);ball(leg,ed,0,-.44,.05,.075,.085,.07);rod(leg,pl,[0,-.84,0],[0,-.48,0],.075,.105);ball(leg,pl,0,-.88,.06,.095,.06,.18);
 const body=G();ball(body,pl,0,.99,0,.23,.13,.17);for(let i=0;i<3;i++)ball(body,i%2?ed:jt,0,1.12+i*.075,0,.19+i*.012,.055,.145+i*.008);
 /* one smooth breastplate, one dull light */
 ball(body,pl,0,1.45,0,.33,.23,.21);for(const q of [-1,1]){ball(body,ed,q*.15,1.49,.09,.165,.125,.13);ball(body,pl,q*.41,1.6,0,.17,.14,.17);ball(body,ed,q*.43,1.54,0,.165,.1,.165)}
 ball(body,pl,0,1.64,-.05,.27,.09,.17);ball(body,dim,0,1.37,.198,.028,.028,.02);rod(body,jt,[0,1.62,0],[0,1.82,.01],.085,.075);for(const q of [-1,1])rod(body,ed,[q*.1,1.66,.02],[q*.07,1.8,.03],.016);
 /* a face with nothing in it */
 const head=G();head.position.set(0,1.9,.02);ball(head,pl,0,.06,-.03,.142,.175,.17);ball(head,fc,0,.015,.045,.108,.155,.108);ball(head,fc,0,-.085,.06,.075,.06,.078);ball(head,pl,0,.115,.05,.118,.075,.112);rod(head,fc,[0,.045,.147],[0,-.022,.166],.012,.017,8);
 for(const q of [-1,1]){ball(head,bk,q*.045,.04,.132,.031,.014,.018);ball(head,rd,q*.045,.04,.147,.01,.0085,.008);ball(head,ed,q*.135,.02,-.01,.03,.065,.055);rod(head,ed,[q*.115,-.02,.05],[q*.06,-.115,.1],.014,.011,8);halo(head,RD,.075,.05,q*.045,.04,.158,0,0,.5)}box(head,.062,.006,.012,bk,0,-.075,.134);
 const limb=(g,q)=>{rod(g,jt,[0,0,0],[0,-.34,0],.06);rod(g,pl,[0,-.3,0],[0,-.08,0],.075,.095);ball(g,ed,0,-.35,0,.07,.07,.07)};
 const claw=G();claw.position.set(.45,1.56,0);limb(claw);rod(claw,pl,[0,-.66,.05],[0,-.38,.01],.062,.088);ball(claw,jt,0,-.73,.07,.055,.075,.06);
 const arm=G();limb(arm);rod(arm,pl,[0,-.36,0],[0,-.48,.2],.088,.064);ball(arm,jt,0,-.48,.24,.06,.06,.07);
 /* a plain red blade */
 rod(arm,ed,[0,-.48,.18],[0,-.48,.38],.032);rod(arm,rd,[0,-.48,.38],[0,-.48,1.45],.02,.014);const a=halo(arm,RD,.3,1.4,0,-.48,.9,Math.PI/2,0,.75),b=halo(arm,RD,1.4,.3,0,-.48,.9,0,0,.75);b.rotation.set(0,Math.PI/2,0);
 return unit_={leg:fuse(leg),body:fuse(body),head:fuse(head),claw:fuse(claw),arm:fuse(arm)}};
/* one attacker, three stories */
const foe=(x,z,mix,near)=>{const n=nest(scene,x,0,z);n.rotation.y=Math.PI;const b=[0,1,2].map(w=>{let head,claw;const q=nest(n,0,0,0),legs=[],st=0x9aa0a8,nv=0x20262f;
  for(const s of [-1,1]){const l=nest(q,s*.16,.82,0);if(w!==2){box(l,.23,.8,.26,w?nv:0x6e747c,0,-.4,0);box(l,.24,.12,.36,0x17171a,0,-.76,.05)}legs.push(l)}
  const arm=nest(q,-.4,1.38,.05);
  if(w===0){box(q,.68,.72,.42,st,0,1.16,0);box(q,.46,.6,.03,0x9a1f28,0,1.08,.225);box(q,.72,.12,.46,0x3a2a1c,0,.86,0);for(const s of [-1,1])box(q,.26,.2,.36,0xb4bac2,s*.42,1.46,0);box(q,.4,.46,.42,0xb4bac2,0,1.76,0);box(q,.34,.05,.03,0x080808,0,1.8,.215);box(q,.04,.2,.03,0x080808,0,1.68,.215);box(q,.08,.2,.5,0xb3202c,0,2.05,-.05);
   box(q,.58,.62,.07,0x9a1f28,.3,1.16,.42);cone(q,.4,.36,4,0x9a1f28,.3,.68,.42,Math.PI,Math.PI/4).scale.set(1,1,.16);box(q,.09,.8,.03,gold,.3,1.08,.47);box(q,.5,.09,.03,gold,.3,1.22,.47);
   box(arm,.17,.5,.2,st,0,-.2,0);box(arm,.05,.05,.24,0x3a2a1c,0,-.46,.12);box(arm,.3,.05,.06,gold,0,-.46,.22);box(arm,.085,.03,1,0xdde2e8,0,-.46,.74)}
  else if(w===1){box(q,.62,.72,.38,nv,0,1.16,0);box(q,.64,.12,.4,0xc9d63a,0,1.02,0);box(q,.64,.05,.41,0xe8e8e0,0,1.02,0);box(q,.36,.38,.36,0xc98d66,0,1.7,0);box(q,.44,.26,.46,0x14171c,0,1.88,-.02);box(q,.4,.26,.04,M(0x9fc0d0,{transparent:true,opacity:.45}),0,1.7,.23);
   box(q,.74,1.3,.03,M(0xa8c4d0,{transparent:true,opacity:.34,depthWrite:false}),.16,1.05,.46);for(const [w_,h,x,y] of [[.76,.04,.16,1.7],[.76,.04,.16,.4],[.04,1.3,-.21,1.05],[.04,1.3,.53,1.05]])box(q,w_,h,.05,0x2a2f36,x,y,.46);const t=tex(256,64,k=>{k.fillStyle='#10203c';k.fillRect(0,0,256,64);k.fillStyle='#f2f2ea';k.font='700 50px Arial,sans-serif';k.textAlign='center';k.fillText('POLICE',128,50)}),p=add(q,new T.PlaneGeometry(.66,.17),new T.MeshBasicMaterial({map:t}),.16,1.42,.485);p.material.userData.lit=true;
   box(arm,.17,.52,.2,nv,0,-.2,0);box(arm,.12,.12,.13,0x14171c,0,-.46,.04);cyl(arm,.035,.035,.78,7,0x0c0c0e,0,-.46,.36,Math.PI/2)}
  else{const k=unit();q.scale.setScalar(1.16);q.add(k.body.clone());head=k.head.clone();q.add(head);claw=k.claw.clone();q.add(claw);arm.position.set(-.45,1.56,0);arm.add(k.arm.clone());legs.forEach((l,n)=>{l.position.y=.94;l.add(k.leg.clone())})}
  return {q,legs,arm,head,claw}});return {n,b,x0:x,z0:z,mix,near,foe:true,stag:0,walk:rnd(0,6)}};
/* the first one is the one that reaches you */
const FOES=[foe(427,15.5,2,1.45),foe(424.9,16.3,0,2.5),foe(429.1,16.6,1,2.6),foe(422.9,18,1,4),foe(431.2,18.4,0,4.2),foe(425.8,19.5,2,3.7),foe(428.3,20.5,0,4)];
const mug=nest(scene,0,0,0);cyl(mug,.1,.085,.22,9,0x8a5a2e,0,0,0);for(const y of [-.07,.07])cyl(mug,.104,.104,.025,9,0x2c2a2c,0,y,0);cyl(mug,.092,.1,.06,9,0xf4ead0,0,.13,0);box(mug,.03,.14,.03,0x8a5a2e,.16,0,0);for(const y of [-.06,.06])box(mug,.08,.03,.03,0x8a5a2e,.12,y,0);
const ambReset=()=>{amb.ale=0;amb.phase=0;amb.t=0;amb.march=0;amb.mixed=false;amb.n=0;amb.line=null;amb.tear=0;for(const e of FOES){e.n.position.set(e.x0,0,e.z0);e.stag=0}const f=FOLK[3];f.x=424.4;f.z=.4;document.documentElement.classList.remove('amb','blow');$('tbc').hidden=true};
const ambStart=()=>{release();stick.x=stick.y=0;amb.phase=1;amb.t=0;amb.ale=0;note('');document.documentElement.classList.add('amb');if(S.world!==BARD)setWorld(BARD,true);if(S.view!==ISO)setView(ISO,true);else if(!calm){from={...now,q:now.q.clone()};vt=0}vdur=2;P.stun=0;hud()};
/* the picture tears into bands, each telling a different story, and settles on the next one */
const tearTo=(w,mixed)=>{amb.tear=calm?0:.6;amb.roll=0;amb.mixed=mixed;S.world=oldW=w;wt=1;draw_=-1;hud();[1900,140,2600,70].forEach((f,i)=>tone(f,.12+i*.13,i%2?'sawtooth':'square',.07,f*(i%2?.5:.2)))};
const toBe=()=>{amb.phase=3;amb.t=0;S.play=false;release();if(document.pointerLockElement)document.exitPointerLock();$('tbc').classList.remove('off');$('tbc').hidden=false;$('hud').hidden=true;$('talk').hidden=true;$('aim').hidden=true;tone(1800,.12,'sawtooth',.2,60);tone(48,3.5,'sine',.3,30);setTimeout(()=>{if(amb.phase===3)toEarlier()},4200)};
const glide=(p,x,z,v,dt)=>{const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),m=Math.min(d,v*dt);if(d>.01){p.x+=dx/d*m;p.z+=dz/d*m}return {d,a:Math.atan2(dx,dz)}};
const ambStep=dt=>{amb.t+=dt;const t=amb.t,f=FOLK[3];P.v.set(0,0,0);P.p.y=0;P.ground=true;
 if(amb.phase===1){const m=glide(P.p,BAR.x,BAR.z,3.4,dt);if(m.d>.05){P.face=m.a;P.v.set(Math.sin(m.a)*3,0,Math.cos(m.a)*3);walk+=dt*11}else P.face=t<6.1?Math.PI:-Math.PI/3;
  /* 1 on its way along the bar, 2 yours, 3 empty */
  const a=t<1.9?0:t<3.1?1:t<5.6?2:3;if(a!==amb.ale){amb.ale=a;hud();if(a===1)tone(190,.5,'triangle',.07,120);if(a===2)chime();if(a===3)tone(130,.12,'square',.08,70)}
  if(a===2&&t>3.9&&(amb.gulp=(amb.gulp||0)-dt)<0){amb.gulp=.62;tone(170,.16,'sine',.13,95)}
  if(t>5.2){const q=glide(f,425.7,-1.7,2.4,dt);for(const k of f.k)k.parent.rotation.y=q.d>.05?q.a:2.1}
  amb.line=t<.3?null:t<1.9?[FOLK[2],'What wilt thou drink?']:t<4.2?[FOLK[2],'Here is ale for thee. It was brewed Thursday.']:t<6.1?null:t<8.1?[f,'There are folk looking for thee.']:t<10?[f,'Look not round. They are in the square.']:null;
  if(t>10.1){amb.phase=2;amb.t=0;P.p.copy(BAR);P.face=0;setView(EYE,true);P.yaw=Math.PI;P.pitch=0;amb.line=null;hud();note(touch?'They\'re coming. Tap Shoot. Drag to aim.':'They\'re coming. Click or press F to shoot. Move the mouse to aim.',6);tone(58,2.5,'sawtooth',.1,44)}return}
 /* you can look around, but not away */
 turn(((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0)+stick.x)*dt*1.8,((keys.ArrowUp?1:0)-(keys.ArrowDown?1:0)-stick.y)*dt*1.2);P.yaw=Math.PI+Math.max(-1.1,Math.min(1.1,P.yaw-Math.PI));P.pitch=Math.max(-.5,Math.min(.6,P.pitch));P.face=P.yaw+Math.PI;
 if(amb.n<3&&t>FALLS[amb.n]){amb.n++;tearTo([WATCH,SENT,WATCH][amb.n-1],amb.n===3)}
 glide(f,419,-1.5,2.6,dt);for(const k of f.k)k.parent.rotation.y=-Math.PI/2;
 for(const [i,e] of FOES.entries()){const p=e.n.position,end=t>ARRIVE-.4;e.stag=Math.max(0,e.stag-dt);const a=i?Math.atan2(e.x0-BAR.x,9):0,gx=BAR.x+Math.sin(a)*e.near*1.25,gz=BAR.z+Math.cos(a)*e.near,d=Math.hypot(gx-p.x,gz-p.z);
  /* shots knock them back. They make it up, always */
  if(e.stag>0&&!(end&&!i))p.z=Math.min(e.z0,p.z+e.stag*2.6*dt);else{glide(p,gx,gz,d/Math.max(.25,ARRIVE-(i?i*.12:.35)-t),dt);if(d>.06)e.walk+=dt*7}
  e.n.rotation.y=Math.atan2(BAR.x-p.x,BAR.z-p.z)}
 if(t<ARRIVE&&(amb.march-=dt)<0){amb.march=.52;tone(62,.14,'square',.035+.05*Math.min(1,t/ARRIVE),34)}
 if(t>ARRIVE-.6){const e=FOES[0].n.position,k=Math.min(1,dt*7),y=Math.atan2(-(e.x-P.p.x),-(e.z-P.p.z));P.yaw+=Math.atan2(Math.sin(y-P.yaw),Math.cos(y-P.yaw))*k;P.pitch+=(.36-P.pitch)*k;if(amb.march>-9){amb.march=-10;document.documentElement.classList.add('blow');tone(110,WIND+.4,'sawtooth',.09,420)}}
 if(t>ARRIVE+WIND+SWING)toBe()};
const ambFx=dt=>{const on=amb.phase===2;mug.visible=amb.phase===1&&amb.ale>0;if(mug.visible){const t=amb.t,k=ease(Math.max(0,Math.min(1,(t-1.9)/1.1))),up=ease(Math.max(0,Math.min(1,(t-3.4)/.5)))*(1-ease(Math.max(0,Math.min(1,(t-5.2)/.4))));
  mug.position.set(428.3-k*1.05-up*.12,1.18+up*.02,-3.2+up*.44);mug.rotation.set(-up*(.5+.25*Math.sin(t*5)),0,0)}
 if(amb.phase===1&&amb.ale===2){const up=amb.t>3.4&&amb.t<5.4;cloth.forEach(c=>c.arm[1].rotation.x=up?-1.7:c.arm[1].rotation.x)}
 for(const n of ambG)n.visible=on;{const v=vt<.5?was:S.view;for(const n of sqG)n.visible=v!==SIDE||P.p.x<396}blues.forEach((b,i)=>b.material.opacity=.15+.45*Math.max(0,Math.sin(clock*4+i*Math.PI)));
 amb.tear=Math.max(0,amb.tear-dt);if(amb.tear>0&&(amb.roll-=dt)<=0){amb.roll=.12;amb.bands=[];let y=0,w=Math.floor(Math.random()*3);while(y<1){const h=.08+Math.random()*.24;w=(w+1+Math.floor(Math.random()*2))%3;amb.bands.push([y,Math.min(h,1-y),w]);y+=h}}
 for(const f of FOLK)for(const k of f.k){k.parent.position.x=f.x;k.parent.position.z=f.z;k.parent.visible=!f.on||f.on()}for(const m of stock)m.visible=!!S.early;applePile.visible=!!S.early;shake=Math.max(0,shake-dt);vend.rotation.z=calm?0:Math.sin(shake*60)*shake*.12;
 for(const [i,e] of FOES.entries()){e.n.visible=on;if(!on)continue;const t=amb.t-ARRIVE,s=Math.sin(e.walk)*.5,lean=Math.min(1,e.stag*3);e.n.children.forEach(c=>c.rotation.x=-lean*.32);
  let r=-.5+Math.sin(e.walk*.5)*.12;if(!i&&t>0)r=t<WIND?-.5-2.2*Math.min(1,t/WIND*1.4):-2.7+2.3*Math.min(1,(t-WIND)/SWING);else if(amb.t>ARRIVE-3)r-=.7;
  for(const b of e.b){b.legs[0].rotation.x=s;b.legs[1].rotation.x=-s;b.arm.rotation.x=r;b.arm.rotation.y=!i&&t>WIND?.55*Math.min(1,(t-WIND)/SWING):0;if(b.head){/* every one of them on the same foot, and nothing else moves */const m=t>-.3?0:Math.sin(amb.t*6)*.42;b.legs[0].rotation.x=m;b.legs[1].rotation.x=-m;b.claw.rotation.x=m*.35;b.head.rotation.x=.04+(i?0:.2*Math.max(0,Math.min(1,t+1)))}}}};
const struck=e=>{if(amb.t>ARRIVE-.4&&e===FOES[0])return;e.stag=.55;tone([520,240,1300][amb.mixed?e.mix:S.world],.2,'square',.09,[210,90,420][amb.mixed?e.mix:S.world])};
const traceFoes=(a,d,max)=>{let best=null;const l=d.x*d.x+d.z*d.z;if(l>1e-9)for(const e of FOES){const q=e.n.position,t=((q.x-a.x)*d.x+(q.z-a.z)*d.z)/l;if(t<0||t>max||best&&t>best.t)continue;const p=a.clone().addScaledVector(d,t);if(Math.hypot(p.x-q.x,p.z-q.z)<.5&&p.y>0&&p.y<2.1)best={t,p,m:e}}if(d.y<0){const t=-a.y/d.y;if(t<=max&&(!best||t<best.t))best={t,p:a.clone().addScaledVector(d,t),m:null}}return best};

/* ---------- simulation ---------- */
let walk=0;
const step=dt=>{if(S.drive)return drive(dt);if(amb.phase)return ambStep(dt);tryJump(dt);
 const K_=(a,b)=>(keys[a]||keys[b])?1:0;let mx=K_('KeyD','ArrowRight')-K_('KeyA','ArrowLeft'),my=K_('KeyW','ArrowUp')-K_('KeyS','ArrowDown');
 if(S.view===EYE){mx=(keys.KeyD?1:0)-(keys.KeyA?1:0);turn(((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*2.2,0)}
 mx+=stick.x;my-=stick.y;const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
 let dx=0,dz=0;const r=Math.SQRT1_2;
 if(S.view===SIDE)dx=mx;else if(S.view===ISO){dx=(mx-my)*r;dz=(-mx-my)*r}else{const s=Math.sin(P.yaw),c=Math.cos(P.yaw);dx=mx*c-my*s;dz=-mx*s-my*c}
 const go=Math.hypot(dx,dz);if(go>.1)P.face=Math.atan2(dx,dz);
 if(P.stun>0){P.stun-=dt}else{P.v.x=dx*4;P.v.z=dz*4}
 walk+=P.ground?go*dt*11:0;
 const p=P.p,bs=solids();
 p.x+=P.v.x*dt;for(const b of bs)if(hit(b))p.x=P.v.x>0?b[0]-HW-.001:b[1]+HW+.001;
 if(!flat()){p.z+=P.v.z*dt;for(const b of bs)if(hit(b))p.z=P.v.z>0?b[4]-HW-.001:b[5]+HW+.001}
 P.v.y=Math.max(-15,P.v.y-18*dt);p.y+=P.v.y*dt;P.ground=false;
 const inside=b=>p.y<b[3]&&(hit(b)||(p.y>=b[3]-.01&&p.x+HW>b[0]&&p.x-HW<b[1]&&(flat()||(p.z+HW>b[4]&&p.z-HW<b[5]))));
 for(const b of bs)if(inside(b)){if(P.v.y<=0){p.y=b[3];P.ground=true}else p.y=b[2]-TALL-.001;P.v.y=0}
 if(P.ground){const u=under();
  /* side rule: landing on something puts you at its depth */
  if(flat()&&u.length&&!u.some(b=>p.z>=b[4]&&p.z<=b[5])){const b=u[0],m=Math.min(.4,(b[5]-b[4])/2);p.z=Math.max(b[4]+m,Math.min(b[5]-m,p.z))}
  for(const b of u)if((b===A||b===B||b===G||b===MFLOOR||FLOORS.includes(b))&&p.x>b[0]+.3&&p.x<b[1]-.3&&p.z>b[4]+.3&&p.z<b[5]-.3)P.safe.copy(p);
  if(u.includes(B)&&S.step===2)goStep(3)}
 if(p.y<-7){p.copy(P.safe);P.v.set(0,0,0);fy=p.y;note(S.room===4?'No jump will cover that, from any angle. The robot doesn\'t need to jump.':S.room===2?(S.view===SIDE?'So close. Jump a little later.':'Those stones are too far apart. Unless you stop seeing the distance.'):['“Some say the stranger fell. They lie.”','“Fell? I\'d have heard that. I was only in the hut.”','“Falls recorded: none.”'][S.world],5)}
 if(S.mkt){if(S.marks>4&&P.ground&&Math.abs(p.x-BAR.x)<3&&(flat()||p.z<1.6))ambStart();return}
 for(let n=5;n>S.room;n--)if(p.x>[0,10.6,26.4,44.4,56.4,72][n]){enter(n);break}
 if(!S.key&&p.x>9.2)unlock('eye',['v2'],'Locked. New view: Eyes. '+by('3','Eyes')+' to look around the cell yourself.');
 if(p.x>47.2&&S.room===3)unlock('who',['w1'],'The bard says there is no door here. Ask someone else: '+by('Q','Watchman')+'.');
 if(p.x>55.2&&S.room===3&&S.un.who&&S.world!==SENT)unlock('fut',['w2'],'Both of them agree there is no way through here. But a third witness has been listening: '+by('Q until you reach the Sentinel','Sentinel')+'.');
 if(p.x>66&&S.room===4&&!S.far){S.far=true;hintN=0;hud();note(S.world===BARD?'The way on is blocked. There\'s a road, but nothing here to ride.':'The way on is blocked, but there\'s something here you can drive.',7)}
 if(p.x>57.6&&S.room===4&&!S.un.blink){S.un.blink=true;S.world===SENT?note('New move: Blink. This gap is too wide to jump, but a machine can skip the space between. '+(touch?'Tap Blink':'Press F')+' facing the far side.',12):note('Too wide to jump, from any angle. The robot has another way: become the Sentinel, then '+(touch?'tap Blink':'press F')+'.',12);tone(784,.9,'triangle',.08)}
 /* guards: from the side there is no way round them */
 for(const g of GUARDS){const dx=g.n.position.x-p.x,dz=flat()?0:g.n.position.z-p.z;if(P.stun<=0&&Math.hypot(dx,dz)<.78&&p.y<1.9){back(START[1],'Caught. '+(flat()?'You can\'t get round them on a single plane. '+by('2','Isometric')+'.':'Wait for a guard to pass, then go around behind them.'));break}}
 /* lanes */
 if(S.step===0&&p.x>OX+ZONE[0]&&p.x<OX+ZONE[1]&&lane.burning&&(gt%BEAT)>WARN+.12&&P.stun<=0&&(flat()||Math.abs(p.z-LANE[lane.hot])<1.6))back(START[5],flat()?'From the side, every lane is the same lane. You need more room than that.':'Caught. The lane fills with amber before it '+['burns','shorts','fires'][S.world]+', and they go in order, back and forth.');
 if(p.x>103.5&&P.ground&&p.y<.1&&gateOpen()){S.play=false;S.won=true;release();if(document.pointerLockElement)document.exitPointerLock();chime();$('hud').hidden=true;$('aim').hidden=true;$('end').hidden=false;$('again').focus()}
};

/* ---------- picture ---------- */
const ease=t=>t*t*(3-2*t);let gt=0,cellO=0,awake=1,open=0,clock=0;
const animate=dt=>{clock+=calm?0:dt;const t=clock;
 awake+=((S.step?0:1)-awake)*Math.min(1,dt*1.8);
 if(swing>=0&&swing<1){swing=Math.min(1,swing+dt/3.5)}if(swing>=1&&!turned)turned=true;
 const a=turned?1:swing>0?ease(swing):0;for(const g of piv)g.rotation.y=-a*Math.PI/2;
 vermin(calm?0:dt);blinkFx(dt);driveFx(dt);marketFx(dt);{const e=Math.floor(gt),z=n=>String(n).padStart(2,'0'),q='CAM '+z(S.room+1)+'\n02:'+z(13+Math.floor(e/60)%47)+':'+z(e%60);if($('rec').textContent!==q)$('rec').textContent=q;$('rec').classList.toggle('on',S.play)}const br=Math.sin(t*1.6)*.04;
 if(S.play||calm){gt+=dt}GUARDS.forEach(g=>{const f=gt*g.s+g.o,o=Math.sin(f)*g.r,v=Math.cos(f);g.n.position.set(g.x+(g.ax==='x'?o:0),0,g.z+(g.ax==='z'?o:0));g.n.rotation.y=g.ax==='x'?(v>0?1:-1)*Math.PI/2:(v>0?0:Math.PI);g.c.forEach(c=>{c.legs[0].rotation.x=Math.sin(gt*7)*.5;c.legs[1].rotation.x=-Math.sin(gt*7)*.5})});
 const beat=gt/BEAT,ph=(beat%1)*BEAT,n=Math.floor(beat),near5=S.play&&S.room===5&&S.step===0;lane.hot=ORDER[n%4];lane.next=ORDER[(n+1)%4];lane.warn=Math.min(1,ph/WARN);lane.burning=ph>=WARN;
 if(lane.beat!==n){lane.beat=n;lane.roar=false;if(near5)tone([95,300,520][S.world],WARN,'triangle',.07,[260,900,1300][S.world])}
 if(lane.burning&&!lane.roar){lane.roar=true;if(near5)tone([130,900,1500][S.world],.8,'sawtooth',.07,[45,120,300][S.world])}
 /* the warning is an amber outline that fills from the wyrm's end; when it's full, that lane burns */
 lanes.forEach((l,i)=>{const mine=S.step===0&&i===lane.hot,hot=mine&&lane.burning,w=mine&&!hot,f=hot?1:Math.max(.02,lane.warn),last=w&&lane.warn>.72&&!calm&&Math.sin(ph*34)>0;
  l.warn.visible=mine;l.warn.scale.x=f;l.warn.position.x=OX+ZONE[1]-l.len*f/2;l.warn.material.opacity=hot?.85:last?.75:.42;l.warn.material.color.set(hot?[0xff3a10,0x7fd0ff,HOT][S.world]:0xffc22e);l.rim.visible=w;l.rimM.color.set(last?0xffffff:0xffc22e);
  l.fl.visible=l.sp.visible=l.la.visible=hot;if(hot){const up=Math.min(1,(ph-WARN)/.16);l.fl.children.forEach((m,q)=>m.scale.y=up*(.75+.35*Math.sin(t*19+q*2)));l.sp.children.forEach((m,q)=>m.visible=calm||Math.sin(t*31+q*5)>0)}});
 breathOn=!S.drive&&!S.mkt&&P.p.x>64&&S.step===0&&lane.burning;
 const vis=vt<.5?was:S.view;lid.forEach(m=>m.visible=vis===EYE);for(const w of W)w.userData.mass.forEach(m=>m.visible=vis!==ISO);
 for(const c of cuts){const low=vis===ISO;c.m.visible=c.k==='top'?!low:c.k==='near'?vis!==SIDE:true;if(c.k!=='top'){c.m.scale.y=low?.14:1;c.m.position.y=low?HIGH*.07:HIGH/2}}
 keyG.visible=!S.key&&vis===EYE;keyG.rotation.z=Math.sin(t*2)*.08;cellO+=((S.key?1:0)-cellO)*Math.min(1,dt*3);cellDoor.forEach(g=>g.rotation.y=cellO*1.45);
 neck.forEach((g,i)=>{const s=(i+1)/7;g.position.set(Math.sin(t*1.1+i*.4)*.12*awake*s,-.32+awake*(s*s*2.3)+br*s,2.5+s*(1.55+.3*awake));g.rotation.x=-awake*s*.9});
 head.position.copy(neck[6].position).add(V(0,.05,.35));
 if(awake>.3){const q=head.quaternion.clone();S.step?head.lookAt(P.p.x,P.p.y+.6,P.p.z):head.lookAt(OX+ZONE[1],.5,LANE[lane.hot]);const g=head.quaternion.clone();head.quaternion.copy(q.slerp(g,Math.min(1,dt*7)))}else head.quaternion.slerp(new T.Quaternion(),Math.min(1,dt*3));
 eyes.forEach(e=>e.scale.y=Math.max(.12,awake));jaw.rotation.x=awake*(lane.burning?.55:.08+lane.warn*.45);maw.forEach(m=>{m.visible=S.step===0;m.scale.setScalar(lane.burning?1.25:.15+lane.warn)});
 wings.forEach(([g,s])=>{g.rotation.z=s*(-.75+awake*1.45+Math.sin(t*1.6)*.06)});
 lamp.material.color.set(S.step?0x57d38c:Math.sin(t*5)>0?0xff3b2a:0x5a1a14);leak.material.color.set(S.step?0x57d38c:0xff6a52);lever.rotation.x=S.step>1?.9:0;
 bellT=Math.max(0,bellT-dt);bell.rotation.z=Math.sin(bellT*9)*.22*bellT/3;
 open+=((S.step>2&&S.world===SENT?1:0)-open)*Math.min(1,dt*3);
if(breathOn){scene.updateMatrixWorld();const h=head.localToWorld(V(0,0,.9)),e=V(OX+ZONE[1],.5,LANE[lane.hot]),d=e.clone().sub(h);breath.position.copy(h).add(e).multiplyScalar(.5);breath.scale.set(1,d.length(),1);breath.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())}
 hero.position.copy(P.p);let d=P.face-hero.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));hero.rotation.y+=d*Math.min(1,dt*14);
 const mv=P.ground?Math.min(1,Math.hypot(P.v.x,flat()?0:P.v.z)/3):.8,sw=P.ground?Math.sin(walk)*.75*mv:.6;
 cloth.forEach(c=>{c.legs[0].rotation.x=sw;c.legs[1].rotation.x=-sw;c.arm[0].rotation.x=-sw;c.arm[1].rotation.x=sw});
 let top=-99;for(const b of solids())if(P.p.x>b[0]&&P.p.x<b[1]&&(flat()||(P.p.z>b[4]&&P.p.z<b[5]))&&b[3]<=P.p.y+.05)top=Math.max(top,b[3]);blob.position.set(P.p.x,top+.015,P.p.z);
 rainOn=P.p.x>56.3;rain.position.set(P.p.x+(P.p.x<70?11:0),P.p.y-((t*11)%1.8),P.p.z);embers.forEach(m=>{const [x,y,z,o,ash]=m.userData;m.position.set(x+Math.sin(t*.6+o)*.8,ash?8-(y+t*.55)%9:(y+t*.7)%9-1,z);m.rotation.set(t+o,o,t*.7)});
 pyreF.forEach((m,i)=>m.scale.y=1+.22*Math.sin(t*(9+i*3)+i));sodium.forEach((m,i)=>m.material.opacity=(i?.4:.6)*(Math.sin(t*23)*Math.sin(t*3.1)>.72?.25:1));
 smoke.forEach(m=>{const q=(m.userData/7+t*.035)%1;m.position.set(31+q*13,15+q*9,-38);m.scale.setScalar(.6+q*1.8);m.material.opacity=.5*(1-q)});
 cars.forEach(c=>{const q=((c.o+t*c.v)%120)-60;c.across?c.g.position.set(q*c.dir,c.y+Math.sin(t+c.o)*.15,c.d):c.g.position.set(c.d,c.y,-q*c.dir)});
 beams.forEach((g,i)=>g.rotation.z=Math.sin(t*.25+i*2)*.5);rotor.forEach((g,i)=>g.rotation.y=t*(2+awake*9)*(i?1:-1));core.rotation.set(t,t*1.3,0);core.position.y=.95+Math.sin(t*2)*.08;
 eneck.forEach((g,i)=>{g.position.copy(neck[i].position);g.quaternion.copy(neck[i].quaternion)});ehead.position.copy(head.position);ehead.quaternion.copy(head.quaternion);lens.scale.set(1,Math.max(.2,awake),1);field.forEach((m,i)=>{m.scale.z=Math.max(.001,1-open);m.visible=open<.97&&(calm||Math.sin(t*17+i*4)>-.9)});
};
const camera=dt=>{const g=goal();vt=Math.min(1,vt+dt/vdur);const e=ease(vt);
 now=vt<1&&from?{H:from.H+(g.H-from.H)*e,l:from.l+(g.l-from.l)*e,ox:from.ox+(g.ox-from.ox)*e,oy:from.oy+(g.oy-from.oy)*e,oz:from.oz+(g.oz-from.oz)*e,q:from.q.clone().slerp(g.q,e)}:g;
 fy=S.view===EYE&&vt>=1?P.p.y:fy+(P.p.y-fy)*Math.min(1,dt*9);
 const tan=Math.exp(now.l),d=now.H/2/tan;cam.aspect=aspect();cam.fov=2*Math.atan(tan)*180/Math.PI;cam.quaternion.copy(now.q);
 cam.position.set(P.p.x+now.ox+camLag.x,fy+now.oy,P.p.z+now.oz+camLag.z).add(V(0,0,d).applyQuaternion(now.q));camPos.copy(cam.position);
 cam.near=Math.max(.05,d-(S.drive?110:30));cam.far=d+170;cam.updateProjectionMatrix();
 const eye=Math.max(0,Math.min(1,1-d/40));sideness+=((S.view===SIDE?1:0)-sideness)*Math.min(1,dt*6);camD=d;eyeN=eye;
 hero.visible=d>1.4&&!S.drive;carG.visible=S.drive&&d>1.4;cabin.visible=S.drive&&d<.5;cabin.position.copy(cam.position);cabin.quaternion.copy(cam.quaternion);for(const t of TRAFFIC)if(!S.drive)t.n.visible=false;blob.visible=hero.visible&&blob.position.y>-90;bgU.s.value=eye*new T.Euler().setFromQuaternion(now.q,'YXZ').x*.8};
/* the small picture and how it's blown up */
const RT=new T.WebGLRenderTarget(320,240,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
const GU={t:{value:RT.texture},res:{value:new T.Vector2()},w:{value:0},time:{value:0}},grade=new T.Scene();
{const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:GU,depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`varying vec2 v;uniform sampler2D t;uniform vec2 res;uniform float w,time;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float bayer(vec2 p){p=mod(p,4.);float x=p.x,y=p.y;float a=mod(x,2.),b=mod(y,2.);float c=floor(x/2.),d=floor(y/2.);float lo=mod(a+b,2.)*2.+b;float hi=mod(c+d,2.)*2.+d;return (lo*4.+hi)/16.;}
void main(){vec2 px=floor(v*res);vec3 c;
 if(w<.5){c=texture2D(t,(px+.5)/res).rgb;c=pow(c,vec3(.92))*1.12;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.86)*vec3(1.04,1.,.92);
  c=floor(c*22.+bayer(px))/22.;}
 else{float roll=fract(time*.07),band=smoothstep(.035,.0,abs(v.y-roll));px.x+=floor(band*(h(vec2(px.y,floor(time*20.)))*7.-2.));vec2 u=(px+.5)/res,o=vec2(1.2/res.x,0.);
  c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.8);c=pow(c*1.22,vec3(.95))*vec3(1.03,1.04,.88);
  c+=(h(px+floor(time*18.)*7.3)-.5)*.075+band*.07;c*=.92+.08*step(.5,fract(px.y*.5));
  c=floor(c*26.+bayer(px))/26.;}
 vec2 q=v-.5;c*=1.-dot(q,q)*(w<.5?.75:1.05);gl_FragColor=vec4(c,1.);}`}));m.frustumCulled=false;grade.add(m)}
let sideness=1,camD=0,eyeN=0;const DIM=new T.Color();
const paint=w=>{const L=LOOK[w];W.forEach((g,i)=>g.visible=i===w);cloth.forEach((c,i)=>c.g.visible=i===w);GUARDS.forEach(g=>g.c.forEach((c,i)=>c.q.visible=i===w));for(const i of [1,2]){cars_[i].g.visible=cab[i].visible=i===w;for(const t of TRAFFIC)t.k[i].visible=i===w}guns.forEach((g,i)=>g.visible=i===w);if(S.mkt){for(const e of FOES)e.b.forEach((c,i)=>c.q.visible=i===(amb.mixed?e.mix:w));for(const m of MARKS)m.c.forEach((c,i)=>c.visible=i===w);for(const s of shots)s.c.forEach((c,i)=>c.visible=i===s.kind)}
 damp.visible=w!==SENT;mark.visible=markOn&&w===SENT;pour.visible=S.drive&&w===WATCH;for(const k of SKY)k.n.visible=!!k.on&&w===SENT;rain.visible=rainOn&&w!==BARD&&!pour.visible;rain.material.color.set(w===SENT?0xa8c8ff:0xe4e2d4);
 breath.visible=breathOn&&w!==WATCH;breath.material=glow(w===SENT?HOT:0xff8a2f);breath.scale.x=breath.scale.z=w===SENT?.1:1;hemi.intensity=L.hi;
 const k=Math.max(0,Math.min(1,(58-P.p.x)/4))*(1-sideness),D0=DIM.set(L.dim);SEA[w].material.color.set(L.sea).lerp(D0,k);SEA[w].visible=k<.99;scene.fog.color.set(L.fog).lerp(D0,k);hemi.color.set(L.sky);hemi.groundColor.set(L.gnd);sun.color.set(L.sun);sun.intensity=L.si;bgU.a.value.set(L.top).lerp(D0,k);bgU.b.value.set(L.bot).lerp(D0,k);const old=w!==SENT,ind=Math.max(0,Math.min(1,(60-P.p.x)/6));U.uW.value=w;scene.fog.near=camD+(eyeN>.5?(S.drive?14:old?3:22):120);scene.fog.far=camD+(eyeN>.5?(S.drive?165:old?24+(1-ind)*66:130):900);
 if(!old){R.render(bg,bgCam);R.render(scene,cam);return}
 U.uWall.value=GRIT[w][0];U.uFloor.value=GRIT[w][1];lightUp(w);R.setRenderTarget(RT);R.clear();R.render(bg,bgCam);R.render(scene,cam);R.setRenderTarget(null);
 GU.w.value=w;GU.time.value=calm?0:clock%60;R.render(grade,bgCam)};
const draw=dt=>{wt=Math.min(1,wt+dt/.7);const w=innerWidth,h=innerHeight,x=Math.round(w*ease(wt));R.setScissorTest(false);R.clear();
 if(amb.tear>0){R.setScissorTest(true);for(const [y,b,q] of amb.bands){R.setScissor(0,Math.floor(y*h),w,Math.ceil(b*h));paint(q)}R.setScissorTest(false)}
 else if(wt<1){R.setScissorTest(true);R.setScissor(0,0,x,h);paint(S.world);R.setScissor(x,0,w-x,h);paint(oldW);R.setScissorTest(false)}else paint(S.world);
 $('wipe').hidden=wt>=1;$('wipe').style.left=x+'px'};
const size=()=>{R.setPixelRatio(Math.min(2,devicePixelRatio));R.setSize(innerWidth,innerHeight,false);const k=248/Math.min(innerWidth,innerHeight),w=Math.round(innerWidth*k),h=Math.round(innerHeight*k);RT.setSize(w,h);GU.res.value.set(w,h);U.uSnap.value.set(w/2,h/2)};addEventListener('resize',size);size();
let last=0;
for(const w of W)w.updateMatrixWorld(true);
const frame=ms=>{let dt=Math.min(.1,(ms-last)/1000||0);last=ms;if(S.play){let r=dt;while(r>0){const q=Math.min(r,1/60);if(S.play)step(q);r-=q}look();if(noteT>0&&(noteT-=dt)<=0)$('note').hidden=true;if(sayT>0&&!cutting&&(sayT-=dt)<=0)$('say').classList.add('gone')}
 animate(dt);camera(dt);draw(dt);requestAnimationFrame(frame)};

/* ---------- start, restart, keep place across updates ---------- */
const begin=()=>{$('intro').hidden=true;$('end').hidden=true;$('hud').hidden=false;S.play=true;hud();cv.focus()};
/* put the player at the start of any room with what they would have by then */
const load=(n,o={})=>{Object.assign(S,{view:n===1?ISO:SIDE,world:BARD,room:n,step:0,key:n>0,un:{eye:n>0,iso:n>0,who:n>3,fut:n>3,blink:n>4},won:false,drive:false,far:false,mkt:false,deal:0,debt:0,marks:0,early:false,gold:0,bag:0,sold:0,pep:0,spice:0,jam:0},o);P.p.set(START[n],0,0);if(S.step>1)P.p.x=88.5;P.safe.copy(P.p);P.v.set(0,0,0);P.face=Math.PI/2;P.stun=0;turned=S.step>1;swing=-1;hintN=0;fy=0;vt=1;wt=1;gt=0;saidT='';falling=false;cine(false);S.mkt||($('talk').hidden=true);rangeT=0;MARKS.forEach((m,i)=>{m.hit=i<S.marks;m.down=m.hit?1e9:0});talker=null;ambReset();sideness=S.view===SIDE?1:0;now=goal();document.querySelectorAll('.new').forEach(b=>b.classList.remove('new'));note('');drawPanel();begin()};
const sound=()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)()}catch(_){}};
$('go').addEventListener('click',()=>{sound();load(0);note(touch?'Move with the stick. Tap Jump to clear the log.':'Move with A and D. Jump the log with Space.',9)});
$('skip').addEventListener('click',()=>{sound();load(5)});
$('ride').addEventListener('click',()=>{sound();load(4,{world:WATCH,view:ISO,far:true,un:{eye:true,iso:true,who:true,fut:true,blink:true}});beginDrive()});
$('shop').addEventListener('click',()=>{sound();load(4,{far:true,un:{eye:true,iso:true,who:true,fut:true,blink:true}});toMarket()});
$('early').addEventListener('click',()=>{sound();load(4,{far:true,un:{eye:true,iso:true,who:true,fut:true,blink:true}});toEarlier()});
$('again').addEventListener('click',()=>load(0));
const start=d=>{drawPanel();P.p.set(87.9,0,0);now=goal();sideness=1;      // the title is set in the yard
 $('go').disabled=$('skip').disabled=$('ride').disabled=$('shop').disabled=$('early').disabled=false;$('go').textContent='Begin';if(d&&d.on&&d.un){const old=!d.v&&d.room===4;load(old?5:d.room,{far:!!d.far,mkt:!!d.mkt,deal:d.deal||0,debt:d.debt||0,marks:d.marks||0,early:!!d.early,gold:d.gold||0,bag:d.bag||0,sold:d.sold||0,pep:d.pep||0,spice:d.spice||0,jam:d.jam||0,view:d.view,world:d.world,step:d.step,key:d.key,un:{...d.un,iso:d.un.iso||d.key,fut:d.un.fut||d.room>3,blink:d.un.blink||old}});if(!old)P.p.fromArray(d.p);P.safe.copy(P.p);unstick()}requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>({v:2,far:S.far,mkt:S.mkt,deal:S.deal,debt:S.debt,marks:S.marks,early:S.early,gold:S.gold,bag:S.bag,sold:S.sold,pep:S.pep,spice:S.spice,jam:S.jam,on:S.play,view:S.view,world:S.world,room:S.room,step:S.step,key:S.key,un:S.un,p:P.safe.toArray()}));
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
window.__game={market:{amb,FOES,MARKS,shots,FOLK,enter:toMarket,armed},road:{get s(){return rs},set s(v){carded=true;place(v)},get o(){return ro},get falling(){return falling},get card(){return cineT},get wheel(){return wheel},credits(){carded=true;cine(true);cineT=CARD},HUD,get wiper(){return {a:wipeA,wet}},glass:glass.g,pour,at:roadAt,TRAFFIC,GAPS,GATES,TUNNEL},R,get now(){return now},set zoom(z){Z=z},S,P,cam,head,D,J,E,R,load,GUARDS,lane,LANE,get turned(){return turned}};
}
