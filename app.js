import {ROBOT_WH,robotStatus,ROBOT_CARGO_LABELS} from './robot.mjs';
import {step,toggleDevice,devices,toggleWind,crank,createEnergyState,syncPower,energyTotals,weatherFor,windPower,solarPower,greenhouseTemp,ventilationPower,toggleVentilation,robotPower,WIND_CYCLE_SECONDS} from './energy.mjs';
import {fetchWeather,WEATHER_REFRESH_MS,WEATHER_STALE_MS} from './weather.mjs';
import {nycClock} from './nyc-clock.mjs';
import {setWorldState,turnCrank} from './world-art.js';
let local=nycClock();
let state=createEnergyState(local.phase,Math.random()*WIND_CYCLE_SECONDS); // Deliberately session-only; refresh resets charge and ledger.
let last=performance.now();
const $=id=>document.getElementById(id);
const clocks=[[$('clock'),'time','period'],[$('indoorClock'),'indoorTime','indoorPeriod']],scene=$('scene'),announce=$('announcement'),meter=$('meter'),study=$('study'),energyDialog=$('energyDialog'),indoorMeter=$('indoorMeter'),warning=$('emergencyWarning');
let energySource=null,weatherBusy=false,lastWeatherAttempt=0;
async function refreshWeather(){
 if(weatherBusy)return;weatherBusy=true;lastWeatherAttempt=Date.now();
 const weather=await fetchWeather();weatherBusy=false;
 if(weather){tick();state={...state,weather};render();}
}
function checkWeather(){
 if(state.weather&&Date.now()-state.weather.receivedAt>WEATHER_STALE_MS){state={...state,weather:null};render();}
 if(!document.hidden&&Date.now()-lastWeatherAttempt>=WEATHER_REFRESH_MS)refreshWeather();
}
const wh=x=>x.toFixed(1)+' Wh';
function renderEnergy(){
 const totals=energyTotals(state);
 const weather=weatherFor(state);
 $('windOutput').textContent=`${windPower(state).toFixed(1)} W · ${weather.label}${weather.watts?' '+weather.direction:''}${!state.wind?' (braked)':''}`;
 $('solarOutput').textContent=`${solarPower(state).toFixed(1)} W · ${state.phase==='night'?'Night':state.weather?.condition||'Daylight'}`;
 $('weatherStatus').textContent=state.weather?`NYC · ${state.weather.condition}${state.weather.temperatureC!=null?' · '+Math.round(state.weather.temperatureC)+'°C':''} · ${Math.round(state.weather.speed*3.6)} km/h ${state.weather.direction}${typeof state.weather.modelTime==='string'?' · '+state.weather.modelTime.slice(-5):''}`:'Offline · simulated weather';
 $('weatherLicence').hidden=!state.weather;
 $('greenhouseOutput').textContent=`15 W · ${state.ventEnabled?(ventilationPower(state)>0?'Running':'Auto / idle'):'Off'} · ${Math.round(greenhouseTemp(state))}°C est.`;
 $('robotOutput').textContent=`60 W · ${Math.round(state.robotCharge/ROBOT_WH*100)}% · ${robotStatus(state)} · ${state.robotTrips} ${state.robotTrips===1?'trip':'trips'}${state.robotCargo?' · '+ROBOT_CARGO_LABELS[state.robotCargo]:''}`;
 $('weatherAttribution').hidden=!state.weather;
 $('totalUsed').textContent=wh(totals.used);$('totalGenerated').textContent=wh(totals.generated);$('batteryWh').textContent=state.charge.toFixed(1)+' / 100 Wh';
 for(const cell of energyDialog.querySelectorAll('[data-energy]'))cell.textContent=wh(state.energy[cell.dataset.energy]||0);
}
for(const button of [meter,indoorMeter])button.addEventListener('click',()=>{energySource=button;renderEnergy();energyDialog.showModal();$('closeEnergy').focus();});
$('closeEnergy').addEventListener('click',()=>energyDialog.close());
energyDialog.addEventListener('close',()=>energySource?.focus({preventScroll:true}));
energyDialog.addEventListener('click',e=>{if(e.target===energyDialog)energyDialog.close();});
const names={robot:'Supply robot charger',pump:'Water pump'};
function render() {
 const rounded=Math.round(state.charge);
 document.documentElement.dataset.phase=state.phase;
 for(const device of devices){
  scene.dataset[device]=String(!!state[device]);
  $(device).setAttribute('aria-label',(state[device]?'Turn off ':'Turn on ')+names[device].toLowerCase());
  $(device).setAttribute('aria-pressed',String(!!state[device]));
 }
 $('robot').setAttribute('aria-label',(state.robotStage!=='docked'?'Supply robot '+robotStatus(state):state.robot?'Stop charging supply robot':'Charge supply robot')+'; '+Math.round(state.robotCharge/ROBOT_WH*100)+'% charged'+(state.robotCargo?'; carrying '+ROBOT_CARGO_LABELS[state.robotCargo].toLowerCase():''));
 $('ventilation').setAttribute('aria-pressed',String(state.ventEnabled));
 $('ventilation').setAttribute('aria-label',(state.ventEnabled?'Disable':'Enable')+' automatic greenhouse ventilation; '+(ventilationPower(state)>0?'running':'idle')+'; estimated '+Math.round(greenhouseTemp(state))+' degrees Celsius');
 scene.dataset.ventilation=String(ventilationPower(state)>0);
 scene.dataset.full=String(state.charge>=100);
 scene.dataset.active=String(devices.some(d=>state[d]));
 const weather=weatherFor(state);
 scene.dataset.wind=String(windPower(state)>0);
 scene.dataset.windCondition=weather.label;
 scene.dataset.weatherSource=state.weather?'live':'simulated';
 $('wind').setAttribute('aria-pressed',String(state.wind));
 $('wind').setAttribute('aria-label',(state.wind?'Engage wind turbine brake':'Release wind turbine brake')+'; '+weather.label+(weather.watts?' from '+weather.direction:''));
 scene.dataset.charging=String((solarPower(state)>0||windPower(state)>0)&&state.charge<100);
 scene.dataset.watering=state.hydration>=.7?'lush':'regular';
 for(const [clock,timeId,periodId] of clocks){
  $(timeId).textContent=local.time;
  $(periodId).textContent='NYC · '+local.zone;
  clock.setAttribute('aria-label','New York time '+local.time+' '+local.zone);
  clock.querySelector('.clock-hour').style.transform='rotate('+local.hourAngle+'deg)';
  clock.querySelector('.clock-minute').style.transform='rotate('+local.minuteAngle+'deg)';
 }
 for(const [button,id] of [[meter,'badgeCharge'],[indoorMeter,'indoorCharge']]){
  button.setAttribute('aria-label','Open energy tracker; battery '+rounded+'% charged');
  button.dataset.low=String(state.charge<20);
  $(id).setAttribute('width',String(32*state.charge/100));
 }
 const emergency=state.phase==='night'&&state.indoors&&state.emergency;
 study.dataset.emergency=String(emergency);
 warning.hidden=!emergency;
 if(energyDialog.open)renderEnergy();
 setWorldState(state);
}
function tick(now=performance.now()){
 const previous=state;
 const dt=Math.min(0.5,Math.max(0,(now-last)/1000));
 last=now;
 if(!document.hidden){
  local=nycClock();
  state=step({...state,phase:local.phase,indoors:!study.hidden,computer:$('monitorDialog').open},dt);
  render();
  if(devices.some(d=>previous[d]&&!state[d])&&state.charge<=0)announce.textContent='Battery empty. Devices stopped.';
  else if(previous.robot&&!state.robot&&state.robotCharge>=ROBOT_WH)announce.textContent='Supply robot fully charged.';
  else if(previous.pump&&!state.pump)announce.textContent='Watering complete.';
 }
}
for(const device of devices)$(device).addEventListener('click',()=>{
 tick();
 state=toggleDevice(state,device);
 render();
 announce.textContent=state[device]?names[device]+' switched on.':device==='robot'&&state.robotStage!=='docked'?'Supply robot is away collecting supplies.':device==='robot'&&state.robotCharge>=ROBOT_WH?'Supply robot fully charged.':state.charge<=0?'Battery empty. Release the wind turbine brake or turn the hand crank to recharge.':names[device]+' switched off.';
});
$('ventilation').addEventListener('click',()=>{tick();state=toggleVentilation(state);render();announce.textContent=state.ventEnabled?(ventilationPower(state)>0?'Greenhouse ventilation running.':'Automatic greenhouse ventilation enabled; temperature is below threshold or battery is empty.'):'Automatic greenhouse ventilation disabled.';});
$('wind').addEventListener('click',()=>{tick();state=toggleWind(state);render();announce.textContent=state.wind?(windPower(state)>0?'Wind turbine generating electricity.':'Brake released. Wind is outside the operating range.'):'Wind turbine brake engaged.';});
$('crank').addEventListener('click',()=>{
 tick();state=crank(state);render();
 turnCrank();
 announce.textContent='Hand crank added charge.';
});
document.addEventListener('visibilitychange',()=>{
 last=performance.now();
 if(!document.hidden){local=nycClock();state=syncPower({...state,phase:local.phase,indoors:!study.hidden,computer:$('monitorDialog').open});render();checkWeather();}
});
render();refreshWeather();setInterval(()=>tick(),250);setInterval(checkWeather,30000);
