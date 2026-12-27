// A small local, deterministic-in-tests behavior controller. The staggered
// paths lie in open floor zones beneath the desks, so dogs never teleport
// through furniture or overlap one another. No outdoor motion is added.
export const DOG_W=67,DOG_H=33;
const places={
 shepherd:[[119,198],[62,188],[78,213],[139,210]],
 lab:[[286,198],[356,207],[339,182],[252,212]]
};
const rand=(rng,a,b)=>a+(b-a)*rng();
export function makeDogs(rng=Math.random){
 return Object.entries(places).map(([breed,points],i)=>({breed,points,x:points[0][0],y:points[0][1],target:null,
  mode:'rest',direction:1,wait:rand(rng,2.5+i*3,6+i*3),gait:0,pet:0,speed:0}));
}
export function petDog(dog,rng=Math.random){
 dog.mode='rest';dog.target=null;dog.pet=1.55;dog.wait=rand(rng,7,13);
}
export function advanceDogs(dogs,seconds,rng=Math.random,enabled=true){
 const dt=Math.max(0,Math.min(.15,Number.isFinite(seconds)?seconds:0));
 if(!enabled)return dogs;
 for(const d of dogs){
  if(d.pet>0){d.pet=Math.max(0,d.pet-dt);continue;}
  if(d.mode==='rest'){
   d.wait-=dt;
   if(d.wait<=0){
    const candidates=d.points.filter(([x,y])=>Math.hypot(d.x-x,d.y-y)>22);
    if(!candidates.length){d.wait=rand(rng,6,13);continue;}
    const point=candidates[Math.floor(rng()*candidates.length)];
    d.target={x:point[0],y:point[1]};
    d.speed=rand(rng,15,22);d.mode='walk';d.gait=0;
    d.direction=d.target.x>=d.x?1:-1;
   }
  }else if(d.mode==='walk'&&d.target){
   const dx=d.target.x-d.x,dy=d.target.y-d.y,distance=Math.hypot(dx,dy),travel=d.speed*dt;
   if(distance<=travel||distance<.25){
    d.x=d.target.x;d.y=d.target.y;d.target=null;d.mode='rest';d.wait=rand(rng,6,17);d.gait=0;
   }else{
    d.x+=dx/distance*travel;d.y+=dy/distance*travel;
    d.gait+=dt*7;
   }
  }
 }
 return dogs;
}
