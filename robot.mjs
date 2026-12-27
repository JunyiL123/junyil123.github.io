// Fictional low-speed neighborhood supply rover. The pack and drive load are
// separate from household power, so traction is not counted twice in the ledger.
export const ROBOT_WH=200, ROBOT_START_WH=150, ROBOT_EFFICIENCY=.9;
export const ROBOT_DRIVE_W=30, ROBOT_DRIVE_RATE=3; // 0.1 simulated hour / real second
export const ROBOT_TIMES=Object.freeze({docked:38,outbound:7,collecting:22,returning:7});
export const ROBOT_COLLECTION_RATE=1; // lower draw while stopped/loading supplies
export const ROBOT_CARGOS=Object.freeze(['produce','seedlings','toolbox','water']);
export const ROBOT_CARGO_LABELS=Object.freeze({produce:'Produce',seedlings:'Seedlings',toolbox:'Repair supplies',water:'Water canisters'});
export const TRIP_WH=ROBOT_DRIVE_RATE*(ROBOT_TIMES.outbound+ROBOT_TIMES.returning)+ROBOT_COLLECTION_RATE*ROBOT_TIMES.collecting;
export const ROBOT_MIN_DEPARTURE_WH=TRIP_WH+10;
export function robotDefaults(){return {robot:false,robotCharge:ROBOT_START_WH,robotStage:'docked',robotTime:ROBOT_TIMES.docked,robotTrips:0,robotDriveWh:0,robotCargo:null,robotUnloadTime:0};}
export function syncRobot(s){
 if(s.robotTime>1e-8)return s;
 if(s.robotStage==='docked'){
  if(!s.robot&&s.robotCharge>=ROBOT_MIN_DEPARTURE_WH-1e-9){s.robotStage='outbound';s.robotTime=ROBOT_TIMES.outbound;s.robotCargo=null;s.robotUnloadTime=0;}
 }else if(s.robotStage==='outbound'){s.robotStage='collecting';s.robotTime=ROBOT_TIMES.collecting;}
 else if(s.robotStage==='collecting'){s.robotStage='returning';s.robotTime=ROBOT_TIMES.returning;s.robotCargo=ROBOT_CARGOS[s.robotTrips%ROBOT_CARGOS.length];}
 else if(s.robotStage==='returning'){s.robotStage='docked';s.robotTime=ROBOT_TIMES.docked;s.robotTrips++;s.robotUnloadTime=10;}
 return s;
}
export function robotBoundary(s){
 if(s.robotStage==='docked'&&s.robot)return Infinity;
 return s.robotTime>1e-8?s.robotTime:Infinity;
}
export function advanceRobot(s,dt){
 if(s.robotStage==='docked'){
  if(!s.robot)s.robotTime=Math.max(0,s.robotTime-dt);
  s.robotUnloadTime=Math.max(0,(s.robotUnloadTime??0)-dt);if(s.robotUnloadTime<=1e-8)s.robotCargo=null;
 }else{
  const used=Math.min(s.robotCharge,(s.robotStage==='collecting'?ROBOT_COLLECTION_RATE:ROBOT_DRIVE_RATE)*dt);
  s.robotCharge=Math.max(0,s.robotCharge-used);s.robotDriveWh+=used;
  s.robotTime=Math.max(0,s.robotTime-dt);
 }
 return s;
}
export function robotStatus(s){
 if(s.robotStage==='outbound')return 'Heading out';
 if(s.robotStage==='collecting')return 'Collecting supplies';
 if(s.robotStage==='returning')return 'Returning';
 if(s.robot)return 'Charging';
 if(s.robotCharge<ROBOT_MIN_DEPARTURE_WH)return 'Needs charge';
 return 'Docked';
}
const route=[[178,151],[183,173],[201,191],[229,214],[248,248],[248,283]];
const segments=route.slice(1).map((v,i)=>Math.hypot(v[0]-route[i][0],v[1]-route[i][1]));
const length=segments.reduce((a,b)=>a+b,0);
function pointAt(p){let distance=Math.max(0,Math.min(1,p))*length;for(let i=0;i<segments.length;i++){if(distance<=segments[i]||i===segments.length-1){const f=Math.min(1,distance/segments[i]);return {x:route[i][0]+(route[i+1][0]-route[i][0])*f,y:route[i][1]+(route[i+1][1]-route[i][1])*f};}distance-=segments[i];}return {x:248,y:283};}
export function robotPosition(s){
 if(s.robotStage==='collecting')return null;
 if(s.robotStage==='outbound')return pointAt(1-s.robotTime/ROBOT_TIMES.outbound);
 if(s.robotStage==='returning')return pointAt(s.robotTime/ROBOT_TIMES.returning);
 return pointAt(0);
}
