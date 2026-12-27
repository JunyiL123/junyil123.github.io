// New York City, fixed public coordinates; no geolocation, keys, cookies or saved state.
export const WEATHER_URL='https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.0060&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=America%2FNew_York';
export const WEATHER_REFRESH_MS=15*60*1000, WEATHER_STALE_MS=45*60*1000;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(obj,key)=>typeof obj[key]==='number'&&Number.isFinite(obj[key]);
const compass=['N','NE','E','SE','S','SW','W','NW'];
// Illustrative small rooftop rotor, not a measured performance curve.
export function turbineWatts(speed){
 if(speed<3||speed>=25)return 0;
 return clamp(28*(speed**3-3**3)/(9**3-3**3),0,28);
}
export function weatherCondition(code,cloud){
 if(code>=71&&code<=77||code===85||code===86)return 'Snow';
 if(code>=51&&code<=67||code>=80&&code<=82||code>=95)return 'Rain';
 if(code===45||code===48)return 'Fog';
 return cloud>=75?'Overcast':cloud>=30?'Cloudy':'Clear';
}
export function parseWeather(data,receivedAt=Date.now()){
 const c=data?.current;
 if(!c||!['wind_speed_10m','wind_direction_10m','cloud_cover','weather_code','precipitation'].every(k=>finite(c,k))||c.wind_speed_10m<0)return null;
 const angle=((c.wind_direction_10m%360)+360)%360;
 const speed=c.wind_speed_10m,watts=turbineWatts(speed),cloud=clamp(c.cloud_cover,0,100);
 return {source:'Open-Meteo',receivedAt,modelTime:c.time,temperatureC:finite(c,'temperature_2m')?c.temperature_2m:null,speed,watts,cloud,code:c.weather_code,
  condition:weatherCondition(c.weather_code,cloud),precipitation:Math.max(0,c.precipitation),
  direction:compass[Math.round(angle/45)%8],angle:angle-90,label:speed<3?'Calm':speed>=25?'High wind':speed>=7?'Brisk wind':'Breeze'};
}
export async function fetchWeather(fetchImpl=fetch){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetchImpl(WEATHER_URL,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)return null;
  return parseWeather(await response.json());
 }catch{return null;}finally{clearTimeout(timeout);}
}
