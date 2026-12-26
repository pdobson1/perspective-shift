{
const $=i=>document.getElementById(i),T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const SIDE=0,ISO=1,EYE=2,BARD=0,WATCH=1,SENT=2;
/* ---------- game state ----------
   room: 0 cell, 1 guards, 2 pit, 3 barriers, 4 broken bridge, 5 yard.  step (yard only): 0 wyrm awake, 1 asleep, 2 turned, 3 across */
const S={view:SIDE,world:BARD,room:0,step:0,key:false,un:{eye:false,iso:false,who:false,fut:false,blink:false},play:false,won:false,drive:false,far:false};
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
const solids=()=>[...FLOORS,...STEPS,G,A,B,WRECK,LEFT,BEAM,STONE,turned?ARM1:ARM0,...(S.key?[]:[DOOR]),...[[WALL,SEAL],[SHUT,SEAL],[]][S.world],...(gateOpen()?[]:[GATE]),...(flat()?[]:DEEP)];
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
 if(w){box(g,.44,.5,.28,0x9a7c50,0,.68,0);box(g,.2,.44,.02,0xe2dcc6,0,.7,.145);box(g,.09,.09,.26,0x222222,.3,.52,.16);box(g,.1,.1,.03,glow(0xfff6d0),.3,.52,.3);box(g,.46,.08,.3,0x2a2620,0,.46,0);box(g,.3,.29,.28,skin,0,1.08,0);box(g,.31,.09,.29,0x4a3a2c,0,.97,.01);box(g,.33,.15,.31,0x23272a,0,1.22,0)}
 else{cyl(g,.03,.03,.1,4,0x2a282b,-.36,.62,.16);box(g,.13,.18,.13,glow(0xffc060),-.36,.48,.16);box(g,.17,.04,.17,0x2a282b,-.36,.59,.16);cyl(g,.17,.36,.66,7,0xefe6cf,0,.68,0);box(g,.3,.29,.26,skin,0,1.07,.02);cone(g,.27,.44,7,0xd6ccb6,0,1.24,-.04);box(g,.5,.09,.3,red,0,.94,0);box(g,.15,.55,.05,red,.1,.68,-.26,.25)}
 for(const s of [-1,1]){box(g,.05,.05,.02,0x1d1a1f,s*.07,1.08,.16)}
 const arm=[-1,1].map(s=>{const l=new T.Group();l.position.set(s*.27,.88,0);g.add(l);box(l,.12,.42,.14,w?0x9a7c50:0xe0d6bc,0,-.2,0);return l});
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
const LINES=[["They put the stranger in a cell with no way out.","Three guards walked the hall, and none could pass them.","Beyond lay a pit, its stones scattered far and wide.","Then a wall. Solid stone, with never a door in it.","There the bridge had fallen. No man alive could have leapt it.",
  "A wyrm lay across the gulf, and it raked the yard with fire.","The stranger rang the bell, and the wyrm slept.","Dreaming, the wyrm turned, and its back became a bridge.","The last gate bore a rune that no living hand could open."],
 ["It was a holding cell. We lose that key all the time.","I had three staff on that corridor. Three!","That pit is a drain. The steps are for maintenance.","What wall? That\'s a fire exit. It\'s always open.","That walkway came down years ago. The council never fixed it.",
  "There was no dragon. That crane was shorting its rails all night.","The motor cut out about two. I never heard any bell.","Then the jib swung round by itself. Wind, I thought.","That gate was padlocked. I checked it myself."],
 ["Holding unit nine. It had been powered down for three centuries.","Three enforcers on patrol. Not one of them logged an escape.","The maintenance shaft was dark. The machine did not hesitate.","That door reads hands, not faces. It read this one.","The machine was on this side. Then it was on the other.",
  "A dragon-class gantry held the dock, and swept it with lasers.","It obeyed a tone older than my records.","The gantry turned. The machine walked across it in the rain.","The gate asked for a machine, and one was standing there."]];
const scenePos=()=>S.drive?10:S.room===4&&S.far?9:S.room<5?S.room:5+S.step;
const HINTS=[()=>!S.un.eye?["Walk right with D or the right arrow. Jump the log with Space, then try the door."]:S.key?["The door is open. In Isometric, walk down and to the right to go through it."]:["From the side, one wall of this room is always missing. Go into Eyes, turn round and look at it.","The key is on the wall near the door, opposite the bed. Walk up to it and press E."],
 ()=>["In Isometric you can move in every direction. Wait for a guard to pass, then walk around behind them."],
 ()=>["In Isometric these stones are too far apart to jump. What happens to that distance when you look from the side?"],
 ()=>S.un.who?S.un.fut?["The Sentinel comes from a time when this way out is still working. Choose the Sentinel."]:["Each barrier exists in only one story. Swap with Q in front of it, walk through, then swap for the next one."]:["Walk up to the wall."],
 ()=>["No jump will cover this gap, in any view. Only one version of you doesn't need to jump.","Be the Sentinel's robot, face the far side near the edge, and Blink. A ring shows where you'll land."],
 ()=>["From the side, every lane is the same lane, so use Isometric. Amber fills a lane before it burns. The fire sweeps across and back, one lane at a time, so follow along behind it.","The bell stands at the back of the yard. Only the bard remembers that it rings."],
 ()=>["Walk around the standing stone and look at the side that faces away from you. You need Eyes for that.","A stone can\'t turn anything. In the watchman\'s story it\'s a control box."],
 ()=>["The arm now spans the gap, but far away in the distance. You crossed the pit the same way."],
 ()=>["In the bard's story there's a rune on the gate. Look at it.","No living hand can open it. In whose story is your hand not a living one?"]];
LINES[0].push("A cart stood there, and a horse that had died long before. The stranger went on by the road. I can't say how.","");
LINES[1].push("That was my car they took. My own car. I'd only just waxed it.","Seventy down the flyover, in the rain, in MY car.");
LINES[2].push("One hover car left the depot that night, with no driver on record.","The old flyover was condemned. The machine used it anyway.");
HINTS.push(()=>["The way on is blocked, so take the road. Only the watchman and the Sentinel remember anything you could drive.","From the side you can only ever stand in front of a car. Use Isometric or Eyes, walk up to it and press E."],
 ()=>["The hatchback grips the road but needs one. The hover car floats over gaps, but it slides, and the checkpoints are shut in its time.","Isometric shows you the bends and the gaps. Eyes shows you what's inside the tunnel."]);
const NAMES=['The bard','The watchman','The Sentinel'];
let noteT=0,hintN=0;
const note=(t,s=5)=>{$('note').textContent=t;$('note').hidden=!t;noteT=s};
const hud=()=>{document.documentElement.classList.toggle('watch',S.world===WATCH);document.documentElement.classList.toggle('sent',S.world===SENT);
 $('say').children[0].textContent=NAMES[S.world];$('say').children[1].textContent='“'+LINES[S.world][scenePos()]+'”';
 [0,1,2].forEach(i=>$('v'+i).setAttribute('aria-pressed',S.view===i));[0,1,2].forEach(i=>$('w'+i).setAttribute('aria-pressed',S.world===i));$('aim').hidden=S.view!==EYE||!S.play||S.drive;document.documentElement.classList.toggle('drive',S.drive);$('mph').hidden=!S.drive;$('v0').hidden=S.drive;
 $('v1').hidden=!S.un.iso;$('v2').hidden=!S.un.eye;$('w1').hidden=$('sep').hidden=!S.un.who;$('w0').hidden=!S.un.who||S.drive;$('w2').hidden=!S.un.fut;$('bar').hidden=!S.un.eye};
const unlock=(k,ids,text)=>{if(S.un[k])return;S.un[k]=true;hud();note(text,14);tone(523,.5,'triangle',.1);tone(784,.9,'triangle',.08);ids.forEach(i=>$(i).classList.add('new'))};
const touch=matchMedia('(pointer:coarse)').matches,by=(key,name)=>touch?'Tap '+name:'Press '+key;
const goStep=n=>{if(n>S.step){S.step=n;hintN=0;drawPanel();hud()}};
const enter=n=>{if(n>S.room){S.room=n;hintN=0;hud();if(n===5)note(['Across the gulf, something vast lifts its head.','The crane rails ahead are spitting sparks.','Something is guarding the dock.'][S.world],6)}};
/* caught, burned or fallen: back to the start of the obstacle */
const back=(x,t)=>{P.p.set(x,0,0);P.v.set(0,0,0);P.safe.copy(P.p);P.face=Math.PI/2;fy=0;P.stun=.35;tone(150,.45,'square',.09,50);if(t)note(t,5);const f=$('flash');f.classList.remove('go2');void f.offsetWidth;f.classList.add('go2')};

/* ---------- switching ---------- */
const Q=()=>{const q=new T.Quaternion(),m=new T.Matrix4();
 if(S.view===EYE)return q.setFromEuler(new T.Euler(P.pitch,P.yaw,0,'YXZ'));
 return q.setFromRotationMatrix(m.lookAt(S.view===SIDE?V(0,0,1):V(1,1,1),V(),V(0,1,0)))};
const aspect=()=>innerWidth/innerHeight;
/* the yard is wider than the rooms: pull back so the wyrm is in the picture */
const ramp=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
let Z=0;                                  // close-up, for checking the art
const goal=()=>{if(Z&&S.view!==EYE)return {H:Z,l:Math.log(Math.tan(.005)),ox:0,oy:.75,oz:0,q:Q()};if(S.view===EYE)return {H:.07,l:Math.log(Math.tan(S.drive?.66:.62)),ox:0,oy:1.15,oz:0,q:Q()};
 const a=aspect();if(S.drive){const e=roadAt(rs+2+Math.min(5,Math.hypot(P.v.x,P.v.z)*.22)).p.sub(P.p);return {H:Math.min(40,Math.max(27,27/a)),l:Math.log(Math.tan(.005)),ox:e.x,oy:.5,oz:e.z,q:Q()}}
 const y=ramp(68,73,P.p.x)*(1-ramp(96,102,P.p.x)),n=Math.min(1,a/1.5),l=Math.log(Math.tan(.005)),q=Q();
 return S.view===SIDE?{H:Math.min(24,Math.max(12,18/a))+4*y,l,ox:2.4*Math.min(1,a)+4*y*n+(a<1?3:0)*ramp(56,58,P.p.x)*(1-ramp(64,67,P.p.x)),oy:1.2+y,oz:0,q}:{H:Math.min(28,Math.max(15,20/a))+5*y,l,ox:5.6*y*n,oy:1.2-1.1*y,oz:-6.2*y*n,q}};
let from=null,was=SIDE,vt=1,now=goal(),fy=0,wt=1;
/* if a switch leaves you inside something, slide to the nearest standing room */
const unstick=()=>{if(!solids().some(b=>hit(b)))return;const o=P.p.clone();for(let d=.1;d<4;d+=.1)for(const [x,z] of flat()?(S.step>1?[[d,0]]:[[d,0],[-d,0]]):[[-d,0],[d,0],[0,d],[0,-d]]){P.p.set(o.x+x,o.y,o.z+z);if(!solids().some(b=>hit(b))&&under().length)return}P.p.copy(P.safe)};
const setView=v=>{if(cardT>=0)return;if(S.drive&&v===SIDE)return note('Not while you\'re driving. With no depth, there\'s no road ahead.',3);if(!S.play||cutting||v===S.view||(v===EYE&&!S.un.eye)||(v===ISO&&!S.un.iso))return;$('v'+v).classList.remove('new');was=S.view;from={...now,q:now.q.clone()};vt=calm?1:0;if(v===EYE){P.yaw=P.face+Math.PI;P.pitch=-.05}
 if(v!==EYE&&document.pointerLockElement)document.exitPointerLock();
 S.view=v;if(!S.drive)unstick();
 if(v===EYE&&S.room===0&&!S.key)note(touch?'Drag to look around. Which wall could you never see before?':'Click, then move the mouse to look around (or use the arrow keys). Which wall could you never see before?',9);tone(220+v*90,.25,'triangle',.08,330+v*90);hud()};
let oldW=BARD;
const known=w=>w===BARD||(w===WATCH?S.un.who:S.un.fut);
const setWorld=(w,auto)=>{if(cardT>=0&&!auto)return;if(S.drive&&w===BARD)return note('The bard has no word for this.',3);if(!S.play||cutting||w===S.world||!known(w))return;for(const i of [0,1,2])$('w'+i).classList.remove('new');oldW=S.world;S.world=w;wt=calm?1:0;if(!S.drive)unstick();
 if(S.room===3)note(['','Same night, different witness.','Far in the future, you aren\'t a person at all.'][w],5);
 [[180,90],[420,840],[880,1760]].forEach(([a,b],i)=>i===w&&tone(a,.5,i===2?'square':'sine',i===2?.04:.1,b));hud()};
const nextWorld=()=>{let w=S.world;do w=(w+1)%3;while(!known(w)||S.drive&&w===BARD);setWorld(w)};

/* ---------- acting: you can only touch what you can see ---------- */
const THINGS=[{at:V(68.7,.9,-2.6),r:2.3,on:()=>S.room===4&&!S.drive,say:()=>['Look at the cart','Get in the car','Get in the hover car'][S.world],go(){
  if(S.world===BARD)return note('That horse isn\'t going anywhere. Somebody else might remember a better ride.');
  if(flat())return note('From the side, all you can do is stand in front of it. Switch to a view with depth to get in.',6);
  tone(70,.5,'sawtooth',.08,120);cutTo(beginDrive)}},
 {at:V(7,1.2,2.9),r:1.7,n:V(0,0,-1),on:()=>!S.key,say:()=>'Take the key',go(){S.key=true;hintN=0;chime();unlock('iso',[],'');setView(ISO);note('New view: Isometric. '+(touch?'Use the stick':'Use WASD')+' to walk in any direction.',12);hud()}},
 {at:V(82,1,-4.2),r:1.7,say:()=>['Ring the bell','Try the siren','Try the emitter'][S.world],go(){
  if(S.world===SENT)return note('A tone emitter, silent for centuries. Someone older might remember how to sound it.');
  if(S.world===WATCH)return note('A shift siren. Its wire was cut years ago.');
  chime();bellT=3;if(S.step<1){goStep(1);note('Across the gulf, the wyrm lowers its head.')}}},
 {at:V(87,1,-1.5),r:1.6,n:V(0,0,-1),say:()=>S.world===BARD?'Read the stone':S.world===SENT?'Read the label':S.step===1?'Pull the lever':'Check the controls',go(){
  if(S.world===SENT)return note('A museum piece. The lever fused long ago. It must have worked once.');
  if(S.world===BARD)return note('“Only in sleep will the wyrm turn. Ring the bell.”',6);
  if(S.step<1){tone(90,.4,'square',.06);return note('The motor strains, then trips. Something heavy is holding the jib.')}
  if(S.step>1)return note('The jib has already turned.');
  goStep(2);swing=calm?1:0;tone(48,4,'sawtooth',.14,70);note('Something very large is moving behind you.',6)}},
 {at:V(102.8,1,0),r:1.5,wide:true,say:()=>['Look at the rune','Try the gate',null][S.world],go(){note(S.world?'Padlocked. The watchman is quite sure about that.':'The rune is a hand with no lines on its palm. No living hand would fit it.',7)}}];
let bellT=0,swing=-1,near=null;
const camPos=V();
const look=()=>{near=null;let blind=false;for(const t of THINGS){const d=t.at.clone().sub(P.p);d.y-=P.p.y<t.at.y?Math.min(1,d.y):0;if(flat()||t.wide)d.z=0;if(d.length()>t.r||!t.say()||(t.on&&!t.on()))continue;
  const to=camPos.clone().sub(t.at).normalize();if(t.n&&t.n.dot(to)<.15){blind=true;continue}
  if(S.view===EYE&&to.negate().dot(V(0,0,-1).applyQuaternion(cam.quaternion))<.55)continue;near=t}
 const b=$('act');if(near){b.textContent=near.say()+' (E)';b.hidden=false}else b.hidden=true;
 if(blind&&!near&&S.step<2&&S.view!==EYE&&S.room===5&&$('note').hidden)note('There\'s something on the far side. You can\'t touch what you can\'t see.',3)};
const act=()=>{if(S.play&&near)near.go()};

/* ---------- input ---------- */
const keys={},stick={x:0,y:0};
const release=()=>{for(const k in keys)keys[k]=false};
addEventListener('keydown',e=>{if(!S.play||e.ctrlKey||e.metaKey||e.altKey)return;const c=e.code;if(c==='Space'||c.startsWith('Arrow'))e.preventDefault();keys[c]=true;if(e.repeat)return;
 if(c==='Digit1')setView(0);if(c==='Digit2')setView(1);if(c==='Digit3')setView(2);if(c==='KeyQ')nextWorld();if(c==='KeyE')act();if(c==='KeyF')blink();if(c==='Space')jump()});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space'&&S.play)e.preventDefault()});addEventListener('blur',release);
let want=0,late=0;                        // a jump pressed slightly early or late still counts
const jump=()=>{if(S.play&&!S.drive)want=.14};
const tryJump=dt=>{want-=dt;late=P.ground?.1:late-dt;if(want>0&&late>0&&P.stun<=0){want=late=0;P.v.y=6;P.ground=false;tone(240,.15,'triangle',.06,420)}};
const turn=(x,y)=>{if(S.drive)return;P.yaw-=x;P.pitch=Math.max(-1.35,Math.min(1.35,P.pitch-y))};
let drag=null;const cv=$('c');
cv.addEventListener('pointerdown',e=>{cv.focus();if(S.view!==EYE||!S.play||S.drive)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};if(e.pointerType==='mouse')try{const r=cv.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(_){}});
addEventListener('pointermove',e=>{if(S.view!==EYE||!S.play)return;if(document.pointerLockElement)turn(e.movementX*.0025,e.movementY*.0025);else if(drag&&drag.id===e.pointerId){turn((e.clientX-drag.x)*.006,(e.clientY-drag.y)*.006);drag.x=e.clientX;drag.y=e.clientY}});
for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(drag&&drag.id===e.pointerId)drag=null});
{const s=$('stick'),k=s.firstElementChild;const mv=e=>{const r=s.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;const l=Math.max(1,Math.hypot(x,y));stick.x=x/l;stick.y=y/l;k.style.transform=`translate(${stick.x*36}px,${stick.y*36}px)`};
 s.addEventListener('pointerdown',e=>{s.setPointerCapture(e.pointerId);mv(e)});s.addEventListener('pointermove',e=>{if(s.hasPointerCapture(e.pointerId))mv(e)});
 for(const n of ['pointerup','pointercancel'])s.addEventListener(n,()=>{stick.x=stick.y=0;k.style.transform=''})}
$('jump').addEventListener('pointerdown',jump);$('blink').addEventListener('pointerdown',()=>blink());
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
const canBlink=()=>S.play&&!S.drive&&S.world===SENT&&S.un.blink;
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
const RW=5.4,EDGE=4.35,ROADEND=960,GAPS=[[262,280],[690,708],[782,800]],GATES=[410,745],TUNNEL=[440,560];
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
 for(const q of Object.values(batches)){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(q.v,3));b.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));b.setAttribute('color',new T.Float32BufferAttribute(q.c,3));const m=new T.Mesh(b,paintMat[q.m]);m.position.copy(q.o);roadG[q.w].add(m)}
 const st=streets.clone();st.needsUpdate=true;st.repeat.set(44,44);const mid=PATH[480];box(roadG[1],1100,.1,1100,0x26281f,mid.x,-16,mid.z);box(roadG[2],1100,.1,1100,new T.MeshBasicMaterial({map:st}),mid.x,-16,mid.z);
 /* words painted on the road, and hung above it */
 const words=(w,s,a,b,fg)=>{const t=tex(256,256,g=>{g.fillStyle=fg;g.textAlign='center';g.font='700 92px "Arial Narrow",Arial,sans-serif';g.fillText(a,128,112,246);g.fillText(b,128,214,246)}),p=roadAt(s),m=add(roadG[w],new T.PlaneGeometry(7,9),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),p.p.x,p.p.y+.05,p.p.z);m.rotation.order='YXZ';m.rotation.set(-Math.PI/2+Math.atan((PATH[s+1].y-PATH[s].y)),p.h,0);
  const u=tex(256,64,g=>{g.fillStyle=w===1?'#17473a':'#0b1130';g.fillRect(0,0,256,64);g.fillStyle=fg;g.textAlign='center';g.font='700 40px Arial,sans-serif';g.fillText(a+' '+b,128,46,240)}),k=roadAt(s+4),n=add(roadG[w],new T.PlaneGeometry(6.4,1.6),new T.MeshBasicMaterial({map:u,side:T.DoubleSide}),k.p.x,k.p.y+5.4,k.p.z,0,k.h);n.material.userData.lit=true;for(const q of [-1,1]){const l=roadAt(s+4,q*(RW+.3));box(roadG[w],.18,6.2,.18,w===1?0x59594f:0x2f3a66,l.p.x,l.p.y+3.1,l.p.z)}};
 for(const [a] of GAPS){words(1,a-(a===782?16:34),'ROAD','OUT','#ffc22e');if(a!==782)words(2,a-34,'HOVER','ONLY','#35e6ff')}
 for(const a of GATES){words(1,a-(a===745?18:34),'GATE','OPEN','#e9e7d2');words(2,a-(a===745?18:34),'GATE','SHUT','#ff5fa8')}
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
 hover(b,[0x8a5cff,0xff8a5c,0x5cc8ff][i%3]);n.scale.setScalar(1.25);return {n,k:[null,a,b],s0:s,s,o,v,end,u:0,go:false}});

/* ---------- behind the wheel ---------- */
const cabin=nest(scene,0,0,0),cab=[null,nest(cabin,0,0,0),nest(cabin,0,0,0)];let wheel_;
{const g=cab[1],b=0x3a3a3e;box(g,2,.34,.4,b,-.35,-.62,-.86);box(g,.62,.14,.34,0x46464c,0,-.42,-.86);box(g,1.7,.04,1.2,0xd3201f,-.35,-.44,-1.75,.1);wheel_=nest(g,0,-.44,-.6);wheel_.rotation.x=-.35;add(wheel_,new T.TorusGeometry(.2,.022,6,18),0x202024);box(wheel_,.38,.045,.02,0x2a2a30,0,0,0);box(wheel_,.045,.2,.02,0x2a2a30,0,-.1,0);
 for(const q of [-.09,.09]){add(g,new T.CircleGeometry(.065,14),glow(0x14181a),q,-.36,-.68);add(g,new T.RingGeometry(.055,.065,14),glow(0xe0e6c8),q,-.36,-.679)}for(const [x,z] of [[.62,.16],[-1.35,-.16]])box(g,.07,1.5,.07,b,x,.25,-.95,.5,0,z);box(g,2.3,.1,.2,b,-.35,.62,-.7);box(g,.34,.1,.03,0x202024,-.38,.44,-.8)
 const h=cab[2],m=shell(0x222b50);ball(h,m,0,-.68,-.8,1.1,.26,.4);for(const q of [-1,1]){pill(h,m,.03,1.6,q*1,.1,-.9,.55,0,-q*.35);pill(h,glow(q>0?CY:HOT),.012,.7,q*.42,-.41,-.72,0,0,Math.PI/2);pill(h,shell(0x5a86f0),.035,.18,q*.2,-.42,-.58)}pill(h,m,.02,.4,0,-.47,-.6,0,0,Math.PI/2);ball(h,shell(0xe6e9f6,0x2a3154),0,-.62,-1.9,.7,.16,.9)}

let rs=4,ro=0,rvy=0,falling=false,steer=0,cutting=false,told={},eng=null;
const cutTo=f=>{if(cutting)return;cutting=true;$('cut').classList.add('on');setTimeout(()=>{f();cutting=false;$('cut').classList.remove('on')},380)};
const place=s=>{const q=roadAt(s,-2.2);rs=s;ro=-2.2;P.p.copy(q.p);P.v.set(0,0,0);P.yaw=q.h;P.pitch=-.06;P.face=P.yaw+Math.PI;P.stun=.2;falling=false;rvy=0;fy=P.p.y;for(const t of TRAFFIC)if(t.s0>s-10||!t.go){t.s=t.s0;t.u=0;t.go=false}};
const beginDrive=()=>{S.drive=true;told={};driveT=0;carded=false;release();P.safe.set(66.8,0,0);if(S.world===BARD)S.world=oldW=WATCH;if(S.view===SIDE)S.view=ISO;wt=1;vt=1;for(const t of TRAFFIC)t.go=false;place(4);now=goal();hud();
 note(touch?'Steer with the stick. It drives itself forward; pull down to brake.':'W to accelerate, S to brake, A and D to steer.',7)};
const endDrive=()=>{S.drive=false;release();P.p.set(START[5],0,0);P.v.set(0,0,0);P.safe.copy(P.p);P.face=Math.PI/2;P.yaw=-Math.PI/2;P.pitch=0;P.stun=.2;fy=0;S.view=ISO;vt=1;wt=1;now=goal();enter(5);hud()};
/* the title: a few seconds into the drive the computer takes the wheel, and the story changes hands under the words */
const CARD=6.8;let driveT=0,cardT=-1,carded=false,cardW=WATCH;
const card=on=>{cardT=on?0:-1;document.documentElement.classList.toggle('titled',on)};
const autopilot=()=>{let lane=-2.2;for(const t of TRAFFIC)if(t.s>rs-5&&t.s-rs<28)lane=t.o<0?2.5:-2.5;const a=roadAt(rs+9,lane).p,e=Math.atan2(-(a.x-P.p.x),-(a.z-P.p.z))-P.yaw;return Math.max(-1,Math.min(1,-3*Math.atan2(Math.sin(e),Math.cos(e))))};
const cardStep=(dt,u)=>{if(!carded){if(u>3)driveT+=dt;if(rs>130)carded=true;else if(driveT>4.5){carded=true;cardW=S.world;note('');card(true);[98,147,196,294].forEach((f,i)=>tone(f,5,'sawtooth',.045,f*(i%2?1.003:.997)));tone(49,6,'sine',.2,46)}}
 if(cardT<0)return;cardT+=dt;const w=cardT>2.3&&cardT<4.6?3-cardW:cardW;if(S.world!==w)setWorld(w,true);
 if(cardT>CARD||rs>200){card(false);setWorld(cardW,true);if(rs<185)note('The wheel is yours again.',3)}};
const tell=(k,t,s=6)=>{if(told[k]||cardT>=0)return;told[k]=true;note(t,s)};
const drive=dt=>{const K_=(a,b)=>keys[a]||keys[b]?1:0,w=S.world,hat=w===WATCH;
 let st=K_('KeyD','ArrowRight')-K_('KeyA','ArrowLeft')+stick.x,gas=touch?(stick.y>.6?-1:1):K_('KeyW','ArrowUp')-K_('KeyS','ArrowDown')-stick.y;st=Math.max(-1,Math.min(1,st));gas=Math.max(-1,Math.min(1,gas));if(cutting)gas=1;
 if(P.stun>0){P.stun-=dt;gas=0}steer+=(st-steer)*Math.min(1,dt*9);
 const f=V(-Math.sin(P.yaw),0,-Math.cos(P.yaw)),q=V(Math.cos(P.yaw),0,-Math.sin(P.yaw)),v=P.v;let u=v.dot(f),l=v.dot(q);cardStep(dt,u);if(cardT>=0){st=autopilot();gas=u<17?1:0;steer+=(st-steer)*Math.min(1,dt*9)}
 /* the hatch grips and needs a road. The hover car is quicker, floats over anything, and slides */
 const top=hat?23:27,acc=hat?14:12;if(!falling){if(gas>0)u+=acc*gas*dt;else if(gas<0)u=Math.max(-6,u+gas*(u>0?26:9)*dt);u*=Math.exp(-dt*acc/top);l*=Math.exp(-dt*(hat?7.5:1.9));P.yaw-=steer*(hat?1.75:1.9)*Math.max(-1,Math.min(1,u/8))*dt}
 v.copy(f).multiplyScalar(u).addScaledVector(q,l);P.p.x+=v.x*dt;P.p.z+=v.z*dt;
 let bi=0,bd=1e9;for(let i=Math.max(0,Math.floor(rs)-10);i<Math.min(PATH.length-1,rs+14);i++){const d=(PATH[i].x-P.p.x)**2+(PATH[i].z-P.p.z)**2;if(d<bd){bd=d;bi=i}}
 const c=PATH[bi],dx=P.p.x-c.x,dz=P.p.z-c.z;rs=Math.max(1,bi-dx*Math.sin(c.h)-dz*Math.cos(c.h));ro=dx*Math.cos(c.h)-dz*Math.sin(c.h);let h=roadAt(rs).h;const fw=V(-Math.sin(h),0,-Math.cos(h)),rt=V(Math.cos(h),0,-Math.sin(h));
 const shove=(ds,d)=>{P.p.addScaledVector(fw,ds).addScaledVector(rt,d);rs+=ds;ro+=d};
 if(rs<3){shove(3-rs,0);if(v.dot(fw)<0)v.set(0,0,0)}
 if(Math.abs(ro)>EDGE){const g=Math.sign(ro),o=v.dot(rt)*g;shove(0,g*EDGE-ro);if(o>0){v.addScaledVector(rt,-g*o*1.25);if(o>3)tone(110,.18,'square',.05,50)}v.multiplyScalar(Math.exp(-dt*.9));let e=h-P.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));P.yaw+=e*Math.min(1,dt*2.2)}
 for(const t of TRAFFIC){if(!t.go&&t.s0-rs<75&&t.s0>rs-5)t.go=true;const stop=(t.end-t.s)*Math.sign(t.v)<1;t.u+=((t.go&&!stop?t.v:0)-t.u)*Math.min(1,dt*3);t.s+=t.u*dt;
  const ds=rs-t.s,d=ro-t.o;if(Math.abs(ds)<4.5&&Math.abs(d)<2.1&&!falling){const g=Math.sign(ds)||-1;if(Math.abs(ds)>3.7||Math.abs(d)<1.3){shove(g*(4.55-Math.abs(ds)),0);v.copy(fw).multiplyScalar(g<0?Math.min(t.u*.5,3):Math.max(8,t.u+3)).addScaledVector(rt,(d>=0?1:-1)*3);P.stun=.25;tone(90,.35,'square',.1,40);tell('hit','Traffic keeps left. So should you, mostly.',4)}else shove(0,(d>=0?1:-1)*(2.15-Math.abs(d)))}}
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
 if(rs>ROADEND)cutTo(endDrive);
 for(const k of cars_[1].wheels){k.sp.rotation.x+=u*dt/.31;if(k.front)k.k.rotation.y=-steer*.42}};
const driveFx=dt=>{const on=S.drive&&S.play;for(const w of [1,2])roadG[w].visible=!!S.drive;
 if(ac&&!eng){const o=ac.createOscillator(),o2=ac.createOscillator(),l=ac.createBiquadFilter(),g=ac.createGain();l.type='lowpass';g.gain.value=0;o.connect(l);o2.connect(l);l.connect(g).connect(ac.destination);o.start();o2.start();eng={o,o2,l,g}}
 const u=Math.hypot(P.v.x,P.v.z);if(eng){const t=ac.currentTime,h=S.world===WATCH,gear=Math.min(3,Math.floor(u/6)),rev=(u-gear*6)/6+gear*.16;eng.g.gain.setTargetAtTime(on&&!mute?(h?.045:.03):0,t,.06);if(on){eng.o.type=h?'sawtooth':'triangle';eng.o2.type=h?'square':'sine';const f=h?48+rev*62:120+u*9;eng.o.frequency.setTargetAtTime(f,t,.05);eng.o2.frequency.setTargetAtTime(h?f/2:f*1.505,t,.05);eng.l.frequency.setTargetAtTime(h?320+rev*520:1400,t,.05)}}
 if(!S.drive)return;const tilt=Math.min(1,u/14);carG.position.copy(P.p);carG.scale.setScalar(1.25);carG.rotation.set(0,P.yaw+Math.PI,0);const a=cars_[S.world].g;a.rotation.z=S.world===SENT?steer*.3*tilt:-steer*.05*tilt;a.rotation.x=-Math.atan(roadAt(rs+1).p.y-roadAt(rs-1).p.y)/2+(falling?.5:0);if(S.world===SENT&&!calm)a.position.y=.32+Math.sin(clock*3)*.05;
 for(const t of TRAFFIC){const q=roadAt(t.s,t.o);t.n.visible=Math.abs(t.s-rs)<130;t.n.position.copy(q.p);t.n.rotation.y=q.h+(t.v>0?Math.PI:0)}
 wheel_.rotation.z=-steer*1.3;const m=Math.round(Math.abs(u)*3.4)+' mph';if($('mph').textContent!==m)$('mph').textContent=m};

/* ---------- simulation ---------- */
let walk=0;
const step=dt=>{if(S.drive)return drive(dt);tryJump(dt);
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
  for(const b of u)if((b===A||b===B||b===G||FLOORS.includes(b))&&p.x>b[0]+.3&&p.x<b[1]-.3&&p.z>b[4]+.3&&p.z<b[5]-.3)P.safe.copy(p);
  if(u.includes(B)&&S.step===2)goStep(3)}
 if(p.y<-7){p.copy(P.safe);P.v.set(0,0,0);fy=p.y;note(S.room===4?'No jump will cover that, from any angle. The robot doesn\'t need to jump.':S.room===2?(S.view===SIDE?'So close. Jump a little later.':'Those stones are too far apart. Unless you stop seeing the distance.'):['“The stranger fell, some say. I say not.”','“Nobody fell. I\'d have heard it.”','“No fall was recorded.”'][S.world],5)}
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
 vermin(calm?0:dt);blinkFx(dt);driveFx(dt);{const e=Math.floor(gt),z=n=>String(n).padStart(2,'0'),q='CAM '+z(S.room+1)+'\n02:'+z(13+Math.floor(e/60)%47)+':'+z(e%60);if($('rec').textContent!==q)$('rec').textContent=q;$('rec').classList.toggle('on',S.play)}const br=Math.sin(t*1.6)*.04;
 if(S.play||calm){gt+=dt}GUARDS.forEach(g=>{const f=gt*g.s+g.o,o=Math.sin(f)*g.r,v=Math.cos(f);g.n.position.set(g.x+(g.ax==='x'?o:0),0,g.z+(g.ax==='z'?o:0));g.n.rotation.y=g.ax==='x'?(v>0?1:-1)*Math.PI/2:(v>0?0:Math.PI);g.c.forEach(c=>{c.legs[0].rotation.x=Math.sin(gt*7)*.5;c.legs[1].rotation.x=-Math.sin(gt*7)*.5})});
 const beat=gt/BEAT,ph=(beat%1)*BEAT,n=Math.floor(beat),near5=S.play&&S.room===5&&S.step===0;lane.hot=ORDER[n%4];lane.next=ORDER[(n+1)%4];lane.warn=Math.min(1,ph/WARN);lane.burning=ph>=WARN;
 if(lane.beat!==n){lane.beat=n;lane.roar=false;if(near5)tone([95,300,520][S.world],WARN,'triangle',.07,[260,900,1300][S.world])}
 if(lane.burning&&!lane.roar){lane.roar=true;if(near5)tone([130,900,1500][S.world],.8,'sawtooth',.07,[45,120,300][S.world])}
 /* the warning is an amber outline that fills from the wyrm's end; when it's full, that lane burns */
 lanes.forEach((l,i)=>{const mine=S.step===0&&i===lane.hot,hot=mine&&lane.burning,w=mine&&!hot,f=hot?1:Math.max(.02,lane.warn),last=w&&lane.warn>.72&&!calm&&Math.sin(ph*34)>0;
  l.warn.visible=mine;l.warn.scale.x=f;l.warn.position.x=OX+ZONE[1]-l.len*f/2;l.warn.material.opacity=hot?.85:last?.75:.42;l.warn.material.color.set(hot?[0xff3a10,0x7fd0ff,HOT][S.world]:0xffc22e);l.rim.visible=w;l.rimM.color.set(last?0xffffff:0xffc22e);
  l.fl.visible=l.sp.visible=l.la.visible=hot;if(hot){const up=Math.min(1,(ph-WARN)/.16);l.fl.children.forEach((m,q)=>m.scale.y=up*(.75+.35*Math.sin(t*19+q*2)));l.sp.children.forEach((m,q)=>m.visible=calm||Math.sin(t*31+q*5)>0)}});
 breathOn=!S.drive&&P.p.x>64&&S.step===0&&lane.burning;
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
const camera=dt=>{const g=goal();vt=Math.min(1,vt+dt/.95);const e=ease(vt);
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
const paint=w=>{const L=LOOK[w];W.forEach((g,i)=>g.visible=i===w);cloth.forEach((c,i)=>c.g.visible=i===w);GUARDS.forEach(g=>g.c.forEach((c,i)=>c.q.visible=i===w));for(const i of [1,2]){cars_[i].g.visible=cab[i].visible=i===w;for(const t of TRAFFIC)t.k[i].visible=i===w}
 damp.visible=w!==SENT;mark.visible=markOn&&w===SENT;rain.visible=rainOn&&w!==BARD;rain.material.color.set(w===SENT?0xa8c8ff:0xe4e2d4);
 breath.visible=breathOn&&w!==WATCH;breath.material=glow(w===SENT?HOT:0xff8a2f);breath.scale.x=breath.scale.z=w===SENT?.1:1;hemi.intensity=L.hi;
 const k=Math.max(0,Math.min(1,(58-P.p.x)/4))*(1-sideness),D0=DIM.set(L.dim);SEA[w].material.color.set(L.sea).lerp(D0,k);SEA[w].visible=k<.99;scene.fog.color.set(L.fog).lerp(D0,k);hemi.color.set(L.sky);hemi.groundColor.set(L.gnd);sun.color.set(L.sun);sun.intensity=L.si;bgU.a.value.set(L.top).lerp(D0,k);bgU.b.value.set(L.bot).lerp(D0,k);const old=w!==SENT,ind=Math.max(0,Math.min(1,(60-P.p.x)/6));U.uW.value=w;scene.fog.near=camD+(eyeN>.5?(S.drive?14:old?3:22):120);scene.fog.far=camD+(eyeN>.5?(S.drive?165:old?24+(1-ind)*66:130):900);
 if(!old){R.render(bg,bgCam);R.render(scene,cam);return}
 U.uWall.value=GRIT[w][0];U.uFloor.value=GRIT[w][1];lightUp(w);R.setRenderTarget(RT);R.clear();R.render(bg,bgCam);R.render(scene,cam);R.setRenderTarget(null);
 GU.w.value=w;GU.time.value=calm?0:clock%60;R.render(grade,bgCam)};
const draw=dt=>{wt=Math.min(1,wt+dt/.7);const w=innerWidth,h=innerHeight,x=Math.round(w*ease(wt));R.setScissorTest(false);R.clear();
 if(wt<1){R.setScissorTest(true);R.setScissor(0,0,x,h);paint(S.world);R.setScissor(x,0,w-x,h);paint(oldW);R.setScissorTest(false)}else paint(S.world);
 $('wipe').hidden=wt>=1;$('wipe').style.left=x+'px'};
const size=()=>{R.setPixelRatio(Math.min(2,devicePixelRatio));R.setSize(innerWidth,innerHeight,false);const k=248/Math.min(innerWidth,innerHeight),w=Math.round(innerWidth*k),h=Math.round(innerHeight*k);RT.setSize(w,h);GU.res.value.set(w,h);U.uSnap.value.set(w/2,h/2)};addEventListener('resize',size);size();
let last=0;
for(const w of W)w.updateMatrixWorld(true);
const frame=ms=>{let dt=Math.min(.1,(ms-last)/1000||0);last=ms;if(S.play){let r=dt;while(r>0){const q=Math.min(r,1/60);if(S.play)step(q);r-=q}look();if(noteT>0&&(noteT-=dt)<=0)$('note').hidden=true}
 animate(dt);camera(dt);draw(dt);requestAnimationFrame(frame)};

/* ---------- start, restart, keep place across updates ---------- */
const begin=()=>{$('intro').hidden=true;$('end').hidden=true;$('hud').hidden=false;S.play=true;hud();cv.focus()};
/* put the player at the start of any room with what they would have by then */
const load=(n,o={})=>{Object.assign(S,{view:n===1?ISO:SIDE,world:BARD,room:n,step:0,key:n>0,un:{eye:n>0,iso:n>0,who:n>3,fut:n>3,blink:n>4},won:false,drive:false,far:false},o);P.p.set(START[n],0,0);if(S.step>1)P.p.x=88.5;P.safe.copy(P.p);P.v.set(0,0,0);P.face=Math.PI/2;P.stun=0;turned=S.step>1;swing=-1;hintN=0;fy=0;vt=1;wt=1;gt=0;falling=false;card(false);sideness=S.view===SIDE?1:0;now=goal();document.querySelectorAll('.new').forEach(b=>b.classList.remove('new'));note('');drawPanel();begin()};
const sound=()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)()}catch(_){}};
$('go').addEventListener('click',()=>{sound();load(0);note(touch?'Move with the stick. Tap Jump to clear the log.':'Move with A and D. Jump the log with Space.',9)});
$('skip').addEventListener('click',()=>{sound();load(5)});
$('ride').addEventListener('click',()=>{sound();load(4,{world:WATCH,view:ISO,far:true,un:{eye:true,iso:true,who:true,fut:true,blink:true}});beginDrive()});
$('again').addEventListener('click',()=>load(0));
const start=d=>{drawPanel();P.p.set(87.9,0,0);now=goal();sideness=1;      // the title is set in the yard
 $('go').disabled=$('skip').disabled=$('ride').disabled=false;$('go').textContent='Begin';if(d&&d.on&&d.un){const old=!d.v&&d.room===4;load(old?5:d.room,{view:d.view,world:d.world,step:d.step,key:d.key,un:{...d.un,iso:d.un.iso||d.key,fut:d.un.fut||d.room>3,blink:d.un.blink||old}});if(!old)P.p.fromArray(d.p);P.safe.copy(P.p);unstick()}requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>({v:2,on:S.play,view:S.view,world:S.world,room:S.room,step:S.step,key:S.key,un:S.un,p:P.safe.toArray()}));
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
window.__game={road:{get s(){return rs},set s(v){place(v)},get o(){return ro},get falling(){return falling},get card(){return cardT},at:roadAt,TRAFFIC,GAPS,GATES,TUNNEL},R,get now(){return now},set zoom(z){Z=z},S,P,cam,head,D,J,E,R,load,GUARDS,lane,LANE,get turned(){return turned}};
}
