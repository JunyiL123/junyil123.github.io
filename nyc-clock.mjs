// NYC wall time uses the IANA time zone, not the visitor's time zone.
const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit',
  second: '2-digit', hourCycle: 'h23', timeZoneName: 'short'
});
const RAD=Math.PI/180;
// Approximate solar position for New York City using the fractional-year
// solar declination and equation-of-time approximation. The conventional
// -0.833° horizon includes refraction and the sun's apparent radius.
export function solarElevation(date) {
  const year=date.getUTCFullYear();
  const days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000;
  const day=1+(Date.UTC(year,date.getUTCMonth(),date.getUTCDate())-Date.UTC(year,0,1))/86400000;
  const utcHour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
  const g=2*Math.PI/days*(day-1+(utcHour-12)/24);
  const equation=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
  const dec=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
  const latitude=40.7128*RAD, longitude=-74.006;
  const solarMinutes=((utcHour*60+equation+4*longitude)%1440+1440)%1440;
  const angle=(solarMinutes/4-180)*RAD;
  return Math.asin(Math.sin(latitude)*Math.sin(dec)+Math.cos(latitude)*Math.cos(dec)*Math.cos(angle))/RAD;
}
export function nycClock(date=new Date()) {
  const parts=Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,p.value]));
  const hour=Number(parts.hour), minute=Number(parts.minute), second=Number(parts.second);
  const phase=solarElevation(date)>=-0.833?'day':'night';
  return {phase,time:parts.hour+':'+parts.minute,zone:parts.timeZoneName,hour,minute,second,
    hourAngle:(hour%12+minute/60+second/3600)*30,minuteAngle:(minute+second/60)*6};
}
