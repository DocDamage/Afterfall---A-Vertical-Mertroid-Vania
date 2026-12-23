import {D,type P,type S,achievement} from './world.ts'
export function support(){
 return {batteryWarned:false,pausedByDevice:false,held:0,seat:'',capture:[] as string[],ledger:[] as string[],best:{} as Record<string,{ticks:number;trace:string}>,history:[] as [number,number][],answers:{} as Record<string,number>,eligibleVisits:{} as Record<string,number>}
}
type Q=ReturnType<typeof support>
export function device(q:Q,connected:boolean,percent?:number){
 if(!connected){q.held=0;q.pausedByDevice=true;return 'pause'}
 if(percent!==undefined&&Number.isFinite(percent)){
  if(percent>25)q.batteryWarned=false
  if(percent<=15&&!q.batteryWarned){q.batteryWarned=true;return 'battery'}
 }
 return ''
}
export function record(q:Q,tick:number,mask:number){
 q.history.push([tick,mask])
 while(q.history.length&&(q.history[0]![0]<=tick-120||q.history.length>120))q.history.shift()
}
export function best(q:Q,rev:string,mode:string,assist:string,ticks:number,traceKey:string){
 const k=JSON.stringify([rev,mode,assist])
 if(!Number.isSafeInteger(ticks)||ticks<1||!traceKey||ticks>=(q.best[k]?.ticks??Infinity))return false
 q.best[k]={ticks,trace:traceKey};return true
}
export function victory(q:Q,id:string,optIn:boolean,practice:boolean){
 if(practice||!optIn||q.capture.includes(id))return false
 q.capture.push(id);return true
}
export function hint(q:Q,room:string,detail:boolean,enabled:boolean){
 const n=q.answers[room]??0
 if(!enabled||n<3)return ''
 const rare=D.rare.find(r=>r[2]===room.split('.')[0])
 return (detail?rare?.[4]:rare?.[2])??(detail?'Follow the double wing marks.':'Check the nearest bell.')
}
export function compare(before:Record<string,number>,after:Record<string,number>){
 return [...new Set([...Object.keys(before),...Object.keys(after)])].sort().map(id=>({id,old:before[id]??0,next:after[id]??0,delta:(after[id]??0)-(before[id]??0)}))
}
export function seat(q:Q,s:S,key:string){
 if(q.seat!==key)s.sit=0
 q.seat=key
}
export function respawn(s:S,p:P,hp:number){
 s.death=false;s.one=hp<=1;s.hurt=0;s.near=0;s.lastHit=-999;s.strikes=[];s.air=0;s.trail=[];s.idle=0;s.sit=0
 return p.ghost.map(a=>[...a])
}
export function trainVisit(p:P,firstFrame:boolean){
 return {count:firstFrame&&p.arrivals===0?0:p.passengers,scarf:p.passengers>=6,waving:p.passengers>=9}
}
export function appearance(p:P,key:string){
 if(!p.seen.includes(key))p.seen.push(key)
 if(['courier','ninth','again','recursive'].every(k=>p.seen.includes(k)))achievement(p,10)
}
export function routeCue(world:string,slot:string){
 const a=D.anomalies.find(v=>v[0]===world)
 if(a&&slot==='1')return {name:a[1],description:a[2]}
 const c=D.circles.find(v=>v[0]===world)
 return c?{name:c[1],description:c[2]}:null
}