import {robotPosition,ROBOT_WH} from './robot.mjs';
// Original native-pixel scenery and sprites; no SVG rasterization/filter.
import {weatherFor,windPower,solarPower,ventilationPower,robotPower} from './energy.mjs';
import {makeDogs,advanceDogs,petDog,DOG_W,DOG_H} from './dog-motion.mjs';
const garden=document.getElementById('gardenCanvas'),study=document.getElementById('studyCanvas');
const ctxG=garden.getContext('2d'),ctxS=study.getContext('2d');
const assets=new Map(),pending=[];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let state={phase:'day',charge:44,robot:false,robotCharge:150,robotStage:'docked',robotTime:38,robotCargo:null,ventEnabled:true,wind:false,windElapsed:0,pump:false,hydration:0};
let windFrame=0;
let dogs=makeDogs(),lastFrame=performance.now(),studyTime=0,crankUntil=0,loaded=false;
function load(name){
 const im=new Image();assets.set(name,im);
 pending.push(new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;}));
 im.src=new URL('./art/'+name+'.png',import.meta.url);
}
for(const phase of ['day','night']){
 const p=phase==='day'?'d':'n';
 load('garden-'+phase);load('study-'+phase);
 for(const item of ['door-open','door-closed','pump'])load(item+'-'+p);
 for(let i=0;i<8;i++){load('wind-'+p+'-'+i);}
 for(let i=0;i<5;i++)load('flowers-'+p+'-'+i);
 for(const breed of ['shepherd','lab']){for(let i=0;i<3;i++)load('dog-'+breed+'-'+p+'-'+i);for(let i=0;i<4;i++)load('dogwalk-'+breed+'-'+p+'-'+i);}
 for(let i=0;i<4;i++)load('researcher-'+p+'-'+i);
}
Promise.all(pending).then(()=>{loaded=true;render(performance.now());}).catch(()=>{document.documentElement.dataset.artError='true';});
export function setWorldState(next){state={...next};}
export function turnCrank(){crankUntil=performance.now()+600;}
window.addEventListener('pet-dog',e=>{const d=dogs.find(d=>d.breed===e.detail);if(d)petDog(d);});
function sprite(ctx,name,x,y){const im=assets.get(name);if(im?.complete&&im.naturalWidth)ctx.drawImage(im,x,y);}
function box(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function path(ctx,pts,col){
 ctx.fillStyle=col;for(let i=1;i<pts.length;i++){
  let [x0,y0]=pts[i-1],[x1,y1]=pts[i];const len=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
  for(let j=0;j<=len;j++){const q=len?j/len:0;ctx.fillRect(Math.round(x0+(x1-x0)*q),Math.round(y0+(y1-y0)*q),1,1);}
 }
}
function flow(ctx,pts,t,col){
 if(reduced.matches)return;
 let offset=Math.floor(t/95)%10;
 let moved=0;
 for(let i=1;i<pts.length;i++){
  const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
  const len=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
  for(let j=0;j<len;j++)if((j+moved+offset)%10<3){
   box(ctx,x0+(x1-x0)*j/len,y0+(y1-y0)*j/len,1,1,col);
  }
  moved+=len;
 }
}
function battery(ctx,p){
 const night=p==='n';
 box(ctx,201,158,29,17,night?'#344c55':'#304b4a');box(ctx,202,159,27,15,night?'#6b8d84':'#9eb8a1');
 box(ctx,203,160,25,1,night?'#abc1b5':'#d1e0bf');box(ctx,205,163,20,8,'#294d43');
 const green=state.charge<20?'#cf9c58':'#93bf72';
 box(ctx,206,164,Math.round(18*state.charge/100),6,green);
 box(ctx,230,163,3,6,night?'#597c74':'#70958a');
 // A tiny centered bolt makes the battery readable without a number.
 box(ctx,215,163,2,3,'#e9d28b');box(ctx,213,166,5,1,'#e9d28b');box(ctx,215,167,2,3,'#e9d28b');
}
function crank(ctx,t,p){
 box(ctx,230,157,15,15,'#304b4a');box(ctx,232,159,11,11,p==='n'?'#668884':'#8aaca2');
 box(ctx,234,161,7,7,'#456760');
 const a=(t<crankUntil&&!reduced.matches)?(1-(crankUntil-t)/600)*Math.PI*2:-.8;
 const x=237+Math.round(5*Math.cos(a)),y=164+Math.round(5*Math.sin(a));
 path(ctx,[[237,164],[x,y]],'#e2c075');box(ctx,x-1,y-1,3,3,'#f1d399');box(ctx,236,163,3,3,'#d6af68');
}
function vane(ctx,p,t){
 const w=weatherFor(state),night=p==='n';
 const x=428,y=44,metal=night?'#91a9a2':'#496965',edge=night?'#20343f':'#29484b';
 // Roof-mounted pivot with a free-turning pixel arrow and counterweight.
 box(ctx,x-3,58,7,3,edge);box(ctx,x-1,y,3,15,edge);box(ctx,x,y+1,1,14,metal);
 const a=w.angle*Math.PI/180+(w.watts&&!reduced.matches?Math.sin(t/220)*.08:0);
 const v=[Math.cos(a),Math.sin(a)*.58],q=[-Math.sin(a),Math.cos(a)*.58];
 const point=(f,l=0)=>[x+f*v[0]+l*q[0],y+f*v[1]+l*q[1]];
 path(ctx,[point(-10),point(11)],edge);path(ctx,[point(-9),point(10)],metal);
 path(ctx,[point(6,-3),point(11),point(6,3)],'#e5c17b');
 path(ctx,[point(-7,-4),point(-11,-4),point(-11,4),point(-7,4),point(-7,-4)],edge);
 path(ctx,[point(-9,-3),point(-9,3),point(-8,3),point(-8,-3)],'#e8bd72');
 box(ctx,x-1,y-1,3,3,'#a5b9a4');
 // A tiny orange windsock droops during a lull and streams when wind returns.
 const sx=x-3,sy=y+5;
 if(w.watts){const f=-1*Math.sign(v[0]||1),length=w.watts>10?8:5;path(ctx,[[sx,sy],[sx+f*length,sy+1],[sx+f*length,sy+3]],'#d89962');}
 else path(ctx,[[sx,sy],[sx,sy+5],[sx+1,sy+6]],'#d89962');
}
function cargoRobot(ctx,p,t){
 const night=p==='n',edge=night?'#25333c':'#354a47',teal=night?'#759a8e':'#8db5a2',gold=night?'#b9a06d':'#dab47b',light=night?'#d4dfba':'#e5edc5';
 // Fixed solar-powered dock. Its small battery gauge follows the rover's pack.
 box(ctx,194,139,9,22,edge);box(ctx,195,140,7,17,teal);box(ctx,196,141,5,12,'#2d5149');
 const fill=Math.round(10*(state.robotCharge??150)/ROBOT_WH);box(ctx,197,152-fill,3,fill,'#a4ca77');box(ctx,196,155,4,2,state.robot?'#b6f090':gold);box(ctx,192,160,13,2,edge);
 path(ctx,[[201,156],[201,161],[207,161]],edge);
 const position=robotPosition(state);if(!position||(reduced.matches&&state.robotStage!=='docked'))return;
 const x=Math.round(position.x),y=Math.round(position.y),moving=state.robotStage!=='docked';
 const frame=moving&&!reduced.matches?Math.floor(t/100)%3:0;
 // Low four-wheel rover, weatherproof chassis, sensors and a crate of greens.
 ctx.save();ctx.globalAlpha=.65;box(ctx,x-15,y+5,30,4,night?'#4c5e58':'#7d9b6e');ctx.restore();
 for(const wx of [x-12,x+8]){box(ctx,wx,y,6,9,edge);box(ctx,wx+1,y+1,4,7,'#637d79');box(ctx,wx+1,y+1+frame*2,4,1,edge);}
 box(ctx,x-16,y-10,32,14,edge);box(ctx,x-15,y-9,30,12,teal);box(ctx,x-14,y-8,28,2,light);box(ctx,x-14,y,28,2,edge);
 box(ctx,x-13,y-5,10,5,'#365962');box(ctx,x-12,y-4,3,2,'#f4d586');box(ctx,x-7,y-4,3,2,'#f4d586');
 box(ctx,x+5,y-7,7,4,edge);box(ctx,x+6,y-6,5,2,'#9bddc5');
 // An empty loading platform when departing. Cargo appears only after the
 // offscreen collection phase and stays on the docked rover until unloaded.
 box(ctx,x-9,y-11,24,2,edge);
 if(state.robotCargo==='produce'){
  box(ctx,x-6,y-18,22,10,edge);box(ctx,x-5,y-17,20,8,gold);box(ctx,x-4,y-16,18,1,light);box(ctx,x-4,y-12,18,1,'#9c754a');
  for(const [dx,dy] of [[-2,-19],[3,-20],[7,-19],[11,-20]]){box(ctx,x+dx,y+dy,4,3,night?'#58846a':'#669656');box(ctx,x+dx+1,y+dy-1,2,2,'#a8c276');}
  box(ctx,x+3,y-16,2,2,'#d7a36b');box(ctx,x+9,y-16,2,2,'#d7a36b');
 }else if(state.robotCargo==='seedlings'){
  box(ctx,x-7,y-13,23,4,edge);box(ctx,x-6,y-14,21,3,gold);
  for(const [dx,h] of [[-4,7],[3,11],[10,8]]){box(ctx,x+dx,y-17,6,5,'#be7956');box(ctx,x+dx+1,y-18,4,2,'#84614a');path(ctx,[[x+dx+3,y-18],[x+dx+3,y-18-h]],'#659b65');box(ctx,x+dx,y-18-h,4,3,'#79ad65');box(ctx,x+dx+3,y-20-h,4,4,'#a9c47b');}
 }else if(state.robotCargo==='toolbox'){
  box(ctx,x-7,y-22,22,14,edge);box(ctx,x-6,y-21,20,12,'#ad6f4c');box(ctx,x-5,y-20,18,3,'#d7a36b');path(ctx,[[x,y-22],[x,y-25],[x+8,y-25],[x+8,y-22]],edge);box(ctx,x+3,y-17,3,3,light);box(ctx,x-6,y-13,20,1,'#81533d');
 }else if(state.robotCargo==='water'){
  for(const dx of [-6,4]){box(ctx,x+dx,y-25,9,16,edge);box(ctx,x+dx+1,y-23,7,13,'#6bacae');box(ctx,x+dx+2,y-23,2,11,'#b7dbcf');box(ctx,x+dx+2,y-26,5,2,gold);box(ctx,x+dx+2,y-18,5,5,'#d2e2c8');}
 }
 if(robotPower(state)>0){path(ctx,[[194,151],[190,151],[190,y-3],[x+15,y-3]],edge);flow(ctx,[[203,159],[199,159],[199,150],[190,150],[x+15,y-3]],t,'#dded9e');}
}
function greenhouseVent(ctx,p,t){
 const night=p==='n',edge=night?'#263e47':'#305551',housing=night?'#65867f':'#7caa9b',light=night?'#a7b9a3':'#dae4c8';
 const x=275,y=84,active=ventilationPower(state)>0;
 // A small wall-mounted extractor fitted into the greenhouse glazing.
 box(ctx,x-8,y-8,17,17,edge);box(ctx,x-7,y-7,15,15,housing);box(ctx,x-5,y-5,11,11,edge);box(ctx,x-4,y-4,9,9,'#8aaba3');
 const angle=active&&!reduced.matches?t/90:0.3;
 for(let i=0;i<4;i++){const a=angle+i*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a);path(ctx,[[x,y],[x+dx*4,y+dy*4],[x+dx*3-dy*2,y+dy*3+dx*2]],edge);}
 box(ctx,x-1,y-1,3,3,light);box(ctx,x+5,y-6,2,2,active?'#c9f2a0':state.ventEnabled?'#d9c491':'#667d74');
 if(active){flow(ctx,[[x-12,y-1],[x-17,y-1],[x-20,y-3]],t,'#b7e0d1');flow(ctx,[[x+10,y],[x+15,y],[x+18,y-2]],t,'#b7e0d1');}
}
function weatherSky(ctx,p,t){
 const w=state.weather;if(!w)return;
 const cloud=w.cloud/100,night=p==='n';
 // Clouds occupy only the skyline; reserve the rooftop and clickable objects.
 if(cloud>.05){
  const n=Math.round(cloud*7),base=night?'#354957':'#c9dadd',hi=night?'#425664':'#dbe5df';
  for(let i=0;i<n;i++){
   const drift=reduced.matches?0:t/6000*(w.speed?Math.min(3,w.speed/3):0);
   const x=Math.round(((i*79+15+drift)%540+540)%540-45),y=22+(i*13)%24;
   const width=31+((i*11)%27);box(ctx,x,y+5,width,8,base);box(ctx,x+5,y+2,width-9,7,hi);box(ctx,x+13,y-2,width-24,7,hi);
  }
 }
 if(w.condition==='Fog'){ctx.save();ctx.globalAlpha=.13;box(ctx,0,55,480,70,night?'#b0c1c6':'#e6e8d9');ctx.restore();}
}
function weatherPrecipitation(ctx,p,t){
 const w=state.weather;if(!w||!['Rain','Snow'].includes(w.condition))return;
 const snow=w.condition==='Snow',limit=snow?34:Math.min(58,20+Math.round(w.precipitation*15)),motion=reduced.matches?0:t;
 ctx.save();ctx.globalAlpha=snow?.8:.52;
 for(let i=0;i<limit;i++){
  const x=((i*101+Math.floor(motion*(snow?.003:.018)*Math.cos(w.angle*Math.PI/180)))%480+480)%480;
  const y=(i*43+Math.floor(motion*(snow?.018:.14)))%270;
  if(snow)box(ctx,x,y,2,2,'#f4f1df');else path(ctx,[[x,y],[x+2,y+5]],p==='n'?'#9ac9d4':'#70a9c0');
 }
 ctx.restore();
}
function render(t){
 const dt=Math.min(.15,Math.max(0,(t-lastFrame)/1000));lastFrame=t;
 if(!loaded||document.hidden)return;
 const inRoom=!document.getElementById('study').hidden;
 const animateRoom=inRoom&&!document.getElementById('contentDialog').open&&!document.getElementById('monitorDialog').open&&!reduced.matches;
 if(animateRoom)studyTime+=dt;
 advanceDogs(dogs,dt,Math.random,animateRoom);
 const p=state.phase==='night'?'n':'d';
 if(!document.getElementById('outside').hidden){
  ctxG.clearRect(0,0,480,270);ctxG.imageSmoothingEnabled=false;
  sprite(ctxG,'garden-'+state.phase,0,0);
  weatherSky(ctxG,p,t);
  // Original low pixel-frame rail carriage, no animals or excessive motion.
  const tramX=reduced.matches?95:Math.round((t/115)%222)-22;
  if(tramX<219){
   box(ctxG,Math.max(0,tramX),81,Math.min(19,219-Math.max(0,tramX)),6,'#b7d4ce');
   for(let x=tramX+2;x<tramX+17&&x<216;x+=5)if(x>=1)box(ctxG,x,82,3,3,'#527c83');
  }
  const power=windPower(state);
  if(power>0)flow(ctxG,[[84,145],[147,145],[155,176],[202,176]],t,'#a3e6c9');
  if(solarPower(state)>0)flow(ctxG,[[262,118],[243,118],[243,173],[227,173]],t,'#f5d37b');
  sprite(ctxG,'door-'+(document.getElementById('world').dataset.transition==='entering'?'open':'closed')+'-'+p,279,125);
  const moving=!reduced.matches;
  if(power>0&&moving)windFrame=(windFrame+dt*power/28*9)%8;
  sprite(ctxG,'wind-'+p+'-'+Math.floor(windFrame),71,84);
  vane(ctxG,p,t);
  cargoRobot(ctxG,p,t);
  greenhouseVent(ctxG,p,t);
  sprite(ctxG,'flowers-'+p+'-'+Math.max(0,Math.min(4,Math.round(state.hydration*4))),49,151);
  sprite(ctxG,'pump-'+p,121,140);
  if(state.pump){
   for(let j=0;j<4;j++){const k=moving?(Math.floor(t/65)+j*4)%14:4+j*2;box(ctxG,126-j*4-k/3,151+k,2,3,'#8ed1d9');}
  }
  battery(ctxG,p);crank(ctxG,t,p);
  weatherPrecipitation(ctxG,p,t);

 }
 if(!document.getElementById('study').hidden){
  ctxS.clearRect(0,0,480,270);ctxS.imageSmoothingEnabled=false;
  sprite(ctxS,'study-'+state.phase,0,0);
  // Intermittent working: short bursts of typing with quiet pauses and
  // occasional posture shift. All animation freezes when the room is closed.
  const cycle=studyTime%9.5;
  let personFrame=0;
  if(!reduced.matches&&cycle<5.8)personFrame=[0,1,0,2][Math.floor(cycle*7)%4];
  else if(!reduced.matches&&cycle>8.2)personFrame=3;
  sprite(ctxS,'researcher-'+p+'-'+personFrame,180,132);
  for(const d of [...dogs].sort((a,b)=>a.y-b.y)){
   let name;
   if(d.mode==='walk')name='dogwalk-'+d.breed+'-'+p+'-'+Math.floor(d.gait)%4;
   else name='dog-'+d.breed+'-'+p+'-'+(d.pet>0&&!reduced.matches?1+Math.floor(d.pet*9)%2:0);
   const x=Math.round(d.x),y=Math.round(d.y);
   ctxS.save();
   if(d.direction<0){ctxS.translate(x+DOG_W,y);ctxS.scale(-1,1);sprite(ctxS,name,0,0);}
   else sprite(ctxS,name,x,y);
   ctxS.restore();
   // The invisible accessible button follows the animal's actual pixels.
   const target=document.querySelector('[data-pet="'+d.breed+'"]');
   target.style.left=x/480*100+'%';target.style.top=y/270*100+'%';
   target.style.width=DOG_W/480*100+'%';target.style.height=DOG_H/270*100+'%';
   target.dataset.pose=d.mode;
  }
 }
}
function frame(t){render(t);requestAnimationFrame(frame);}
requestAnimationFrame(frame);
