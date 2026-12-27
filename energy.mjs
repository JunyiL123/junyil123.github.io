import {ROBOT_WH,ROBOT_START_WH,ROBOT_EFFICIENCY,robotDefaults,syncRobot,robotBoundary,advanceRobot} from './robot.mjs';
// A 100 Wh model battery: one charge point = one Wh.
// Gameplay clock is accelerated: one real second = 0.1 modeled hour.
// The wall clock is still real New York local time.
export const BATTERY_WH=100, SIM_HOURS_PER_SECOND=.1;
export const WATTS=Object.freeze({solar:40,wind:28,ventilation:15,robot:60,pump:20,house:12,computer:15,backup:3});
export const SOLAR_RATE=WATTS.solar*SIM_HOURS_PER_SECOND,PUMP_RATE=WATTS.pump*SIM_HOURS_PER_SECOND,WATER_SECONDS=4,WIND_RATE=WATTS.wind*SIM_HOURS_PER_SECOND,CRANK_ENERGY=6;
export const devices=['robot','pump'], RECOVER_WH=6, VENT_THRESHOLD_C=26;
const zeroLedger=()=>({solar:0,wind:0,crank:0,ventilation:0,robot:0,pump:0,house:0,computer:0,backup:0});
// A fictional local weather cycle. Calm accounts for 26 of 64 seconds;
// average available wind power is below the occupied house's night lighting.
const WEATHER=[
 {duration:14,watts:0,direction:'NW',angle:225,label:'Calm'},
 {duration:12,watts:10,direction:'NW',angle:225,label:'Breeze'},
 {duration:8,watts:28,direction:'W',angle:180,label:'Brisk wind'},
 {duration:12,watts:0,direction:'W',angle:180,label:'Calm'},
 {duration:10,watts:10,direction:'SE',angle:45,label:'Breeze'},
 {duration:8,watts:28,direction:'S',angle:90,label:'Brisk wind'}
];
export const WIND_CYCLE_SECONDS=WEATHER.reduce((sum,w)=>sum+w.duration,0);
export function windWeather(elapsed=0){
 let t=elapsed%WIND_CYCLE_SECONDS;
 if(t<0)t+=WIND_CYCLE_SECONDS;
 for(const w of WEATHER){if(t<w.duration)return {...w,remaining:w.duration-t};t-=w.duration;}
 return {...WEATHER[0],remaining:WEATHER[0].duration};
}
export const weatherFor=s=>s.weather?{...s.weather,remaining:Infinity}:windWeather(s.windElapsed);
export const windPower=s=>s.wind?weatherFor(s).watts:0;
// Clouds attenuate the fictional panel output; night always produces zero.
export const solarPower=s=>s.phase==='day'?WATTS.solar*(s.weather?1-.8*(s.weather.cloud/100)**1.5:1):0;
// A simple unventilated greenhouse estimate: sunlight adds heat under glass.
export function greenhouseTemp(s){
 const ambient=s.weather?.temperatureC??(s.phase==='day'?15:13),cloud=(s.weather?.cloud??0)/100;
 return ambient+(s.phase==='day'?10*(1-.75*cloud):2);
}
export const ventilationPower=s=>s.ventEnabled&&s.charge>1e-9&&!s.emergency&&greenhouseTemp(s)>=VENT_THRESHOLD_C?WATTS.ventilation:0;
export const robotPower=s=>s.robot&&(s.robotStage??'docked')==='docked'&&s.charge>1e-9&&(s.robotCharge??ROBOT_START_WH)<ROBOT_WH-1e-9?WATTS.robot:0;
export const toggleVentilation=s=>({...s,ventEnabled:!s.ventEnabled});
export function createEnergyState(phase='day',windElapsed=0){
 return {phase,charge:44,wind:false,windElapsed,weather:null,ventEnabled:true,...robotDefaults(),pump:false,waterRemaining:0,hydration:0,indoors:false,computer:false,emergency:false,energy:zeroLedger()};
}
export function syncPower(state){
 const s={...state};
 if(s.phase!=='night'||s.charge>=RECOVER_WH-1e-9)s.emergency=false;
 else if(s.indoors&&s.charge<=1e-9)s.emergency=true;
 return s;
}
function loads(s){
 return {ventilation:ventilationPower(s)*SIM_HOURS_PER_SECOND,robot:robotPower(s)*SIM_HOURS_PER_SECOND,pump:s.pump?PUMP_RATE:0,
  house:s.indoors&&s.phase==='night'&&!s.emergency?WATTS.house*SIM_HOURS_PER_SECOND:0,
  computer:s.indoors&&s.computer&&!s.emergency&&s.charge>1e-9?WATTS.computer*SIM_HOURS_PER_SECOND:0};
}
export const consumption=s=>Object.values(loads(syncPower(s))).reduce((a,b)=>a+b,0);
export function step(state,seconds) {
 let s=syncPower({ventEnabled:true,...robotDefaults(),pump:false,waterRemaining:0,hydration:0,indoors:false,computer:false,emergency:false,windElapsed:0,...state,energy:{...zeroLedger(),...state.energy}});
 let remaining=Math.max(0,Number.isFinite(seconds)?seconds:0);
 const solar=solarPower(s)*SIM_HOURS_PER_SECOND;
 // Split at pump completion, depletion or recovery so delivered energy and
 // the animation agree even when a timer is delayed.
 while(remaining>1e-9) {
  syncRobot(s);
  if(s.charge<=1e-9){s.charge=0;s.robot=false;s.pump=false;s.waterRemaining=0;s=syncPower(s);}
  const weather=weatherFor(s),wind=windPower(s)*SIM_HOURS_PER_SECOND,input=solar+wind;
  const demand=loads(s),draw=Object.values(demand).reduce((a,b)=>a+b,0),net=input-draw;
  const toEmpty=net<0?s.charge/-net:Infinity;
  const toWater=s.pump?Math.max(0,s.waterRemaining):Infinity;
  const toRobotFull=demand.robot>0?(ROBOT_WH-s.robotCharge)/(demand.robot*ROBOT_EFFICIENCY):Infinity;
  const toRecovery=s.emergency&&net>0?(RECOVER_WH-s.charge)/net:Infinity;
  const dt=Math.min(remaining,toEmpty,toWater,toRecovery,toRobotFull,weather.remaining,robotBoundary(s));
  if(dt<0||!Number.isFinite(dt))break;
  const oldCharge=s.charge;
  s.charge=Math.max(0,Math.min(BATTERY_WH,s.charge+net*dt));
  for(const [name,rate] of Object.entries(demand))s.energy[name]+=rate*dt;
  // Count only clean generation delivered to loads or accepted in storage,
  // not energy curtailed when the battery is full.
  const usefulInput=Math.min(input*dt,Math.max(0,s.charge-oldCharge+draw*dt));
  if(input>0){s.energy.solar+=usefulInput*solar/input;s.energy.wind+=usefulInput*wind/input;}
  if(s.indoors&&s.phase==='night'&&s.emergency)s.energy.backup+=WATTS.backup*SIM_HOURS_PER_SECOND*dt;
  advanceRobot(s,dt);
  if(demand.robot>0){s.robotCharge=Math.min(ROBOT_WH,s.robotCharge+demand.robot*dt*ROBOT_EFFICIENCY);if(s.robotCharge>=ROBOT_WH-1e-9){s.robotCharge=ROBOT_WH;s.robot=false;s.robotTime=Math.max(4,s.robotTime);}}
  if(s.pump){
   s.waterRemaining=Math.max(0,s.waterRemaining-dt);
   s.hydration=Math.min(1,s.hydration+dt/WATER_SECONDS);
  }
  if(s.weather?.condition==='Rain'&&s.weather.precipitation>0)s.hydration=Math.min(1,s.hydration+dt*Math.min(.035,s.weather.precipitation*.012));
  remaining-=dt;
  s.windElapsed=(s.windElapsed+dt)%WIND_CYCLE_SECONDS;
  if(s.pump&&s.waterRemaining<=1e-9){s.pump=false;s.waterRemaining=0;}
  if(s.charge<=1e-9){s.charge=0;s.robot=false;s.pump=false;s.waterRemaining=0;}
  s=syncPower(s);syncRobot(s);
 }
 return s;
}
export function toggleDevice(state,device) {
 if(!devices.includes(device))return state;
 const on=!state[device]&&state.charge>0&&(device!=='robot'||((state.robotStage??'docked')==='docked'&&(state.robotCharge??ROBOT_START_WH)<ROBOT_WH-1e-9));
 const s={...state,[device]:on};
 if(device==='pump')s.waterRemaining=on?WATER_SECONDS:0;
 return s;
}
export function togglePhase(state){return syncPower({...state,phase:state.phase==='day'?'night':'day'});}
export function toggleWind(state){return {...state,wind:!state.wind};}
export function crank(state){
 const charge=Math.min(BATTERY_WH,Math.max(0,state.charge)+CRANK_ENERGY);
 return syncPower({...state,charge,energy:{...zeroLedger(),...state.energy,crank:(state.energy?.crank||0)+Math.max(0,charge-state.charge)}});
}
export function energyTotals(s){
 const e={...zeroLedger(),...s.energy};
 return {used:e.ventilation+e.robot+e.pump+e.house+e.computer,generated:e.solar+e.wind+e.crank,backup:e.backup};
}
