import D from './design.json' with {type:'json'}
export {D}
const grant=(a:string[],v:string)=>a.includes(v)?false:!!a.push(v)
export function profile(){
 return {schema:1,seen:[] as string[],bells:[] as string[],letters:[] as string[],visits:{} as Record<string,number>,titles:[] as string[],achievements:[] as string[],passengers:0,
 kills:0,spared:0,executed:0,deaths:0,forms:0,fast:0,clean:0,cache:0,stations:0,coins:0,scars:{} as Record<string,number>,mastery:{} as Record<string,number>,notes:{} as Record<string,string>,heat:{} as Record<string,number>,arrivals:0,ghost:[] as number[][],recents:[] as string[],personal:{} as Record<string,number>}
}
export function session(id:string){
 return {id,last:-1,seq:-1,room:'',air:0,sit:0,idle:0,death:false,landed:false,hurt:0,near:0,one:false,evac:false,combat:false,
 beat:[] as number[],lastBell:-999,mercy:[] as string[],eligible:[] as string[],trail:[] as number[][],strikes:[] as string[],combos:{} as Record<string,number>,weapon:'scythe',taps:[] as number[],style:0,lastHit:-999,echo:'',quick:0,train:false}
}
export type P=ReturnType<typeof profile>
export type S=ReturnType<typeof session>
export interface Event {kind:string;id:string;seq:number;runId:string;n:number;x:number;y:number}
export function achievement(p:P,i:number){const a=D.achievements[i];return a?grant(p.achievements,a):false}
export function visit(p:P,s:S,room:string){
 s.room=room;s.landed=false;s.near=0;s.hurt=0;s.one=false;s.train=false;s.sit=0;s.idle=0
 let count=p.visits[room]=(p.visits[room]??0)+1
 if(room==='station'){
  p.stations++
  if(p.stations%3===0){s.train=true;p.passengers=Math.min(9,p.passengers+1)}
 }
 return count
}
export function day(p:P,tick:number){
 let slot=Math.floor(tick/7200)%6
 return {slot,weather:['clear','rain','mist','clear','rain','stars'][slot],
 workers:['forge','meal','work','music','talk','sleep'].map((_,i)=>['work','meal','garden','talk','music','rest'][(i+slot)%6]),
 musicLevel:Math.min(3,Math.floor(p.stations/3)),passengers:p.passengers,recognize:p.passengers>=6}
}
export function quiet(p:P,s:S,tick:number,ground:boolean,x:number,y:number,active:boolean,beside:boolean,hp:number){
 if(tick<=s.last)return
 s.last=tick
 if(tick%4===0){s.trail.push([tick,Math.round(x*100),Math.round(y*100)]);if(s.trail.length>240)s.trail.shift()}
 s.air=ground?0:s.air+1;if(s.air>=7200)achievement(p,0)
 s.sit=beside&&ground&&!active?s.sit+1:0;if(s.sit>=36000)achievement(p,6)
 s.idle=active||!ground||s.combat?0:s.idle+1
 if(!s.one&&hp===1){s.one=true;if(++s.near>=3)achievement(p,9)}
 if(hp>1)s.one=false
 let action='rest'
 for(const [sec,key] of D.idles)if(s.idle>=Number(sec)*120)action=String(key)
 return action
}
export function ring(p:P,s:S,key:string,n:number,all:readonly string[]){
 if(n<1||n>9||!Number.isInteger(n))return false
 grant(p.bells,key);if(all.length&&all.every(v=>p.bells.includes(v)))achievement(p,12)
 if(s.last-s.lastBell>600)s.beat=[]
 s.lastBell=s.last;s.beat.push(n)
 while(s.beat.length&&!s.beat.every((v,i)=>v===D.melody[i]))s.beat.shift()
 if(s.beat.length===D.melody.length){s.beat=[];grant(p.seen,'chamber');return true}
 return false
}
export function discover(p:P,id:string,meets:boolean,eligibleVisits:number,roll:number){
 if(!D.rare.some(a=>a[0]===id)||!meets||eligibleVisits<1)return false
 if(eligibleVisits<3&&roll%5!==0)return false
 return grant(p.seen,id)
}
export function title(n:number,limbo:boolean,station:boolean,quantum:boolean,end:boolean,rest:boolean){
 return rest?8:end?7:quantum?6:n>=9?5:n>=6?4:n>=3?3:station?2:limbo?1:0
}
// A full campaign with 24 weapons regularly exceeds 600 distinct chains.
// Only the most frequently used chains influence the courier's echo.
export const COMBO_LIMIT=4096
export function recordCombo(s:S,c:string){
 if(s.combos[c]===undefined){
 const keys=Object.keys(s.combos)
 if(keys.length>=COMBO_LIMIT){
 keys.sort((a,b)=>s.combos[a]!-s.combos[b]!)
 for(const rare of keys.slice(0,COMBO_LIMIT/8))delete s.combos[rare]
 }
 }
 s.combos[c]=(s.combos[c]??0)+1
}
export function bestCombo(s:S){return Object.keys(s.combos).sort((a,b)=>s.combos[b]!-s.combos[a]!||(a<b?-1:1))[0]??''}
export function resolve(p:P,s:S,ev:readonly Event[],hp:number){
 const out:string[]=[]
 for(let e of ev){
 if(e.runId!==s.id||e.seq<=s.seq)continue
 s.seq=e.seq
 const key=e.id
 switch(e.kind){
 case 'land':s.landed=true;break
 case 'hurt':s.hurt++;s.strikes=[];break
 case 'strike':s.weapon=key.split('.')[0]!;s.echo=key;break
 case 'hit':if(e.n>0&&s.echo){
 if(s.last-s.lastHit>180)s.strikes=[]
 s.lastHit=s.last;s.strikes.push(s.echo);s.strikes=s.strikes.slice(-3)
 p.mastery[s.weapon]=(p.mastery[s.weapon]??0)+1
 if(s.strikes.length===3)recordCombo(s,s.strikes.join('|'))
 s.echo='';break
 }break
 case 'kill':if(e.n>0)p.kills++;break
 case 'death':if(!s.death){
 s.death=true;p.deaths++;p.ghost=s.trail.map(a=>[...a])
 const cell=s.room+'/'+Math.floor(e.x/2)+'/'+Math.floor(e.y/2)
 p.heat[cell]=(p.heat[cell]??0)+1
 if(key)p.scars[key]=Math.min(3,(p.scars[key]??0)+1)
 if(p.deaths===1||p.deaths%3===0||s.air>240){let l=D.letters[p.letters.length];if(l)p.letters.push(l)}
 out.push('wake','fold')
 }break
 case 'victory':if(hp===1)achievement(p,7);if(!s.hurt){p.clean++;if(key==='courier')achievement(p,5)}break
 case 'eligible':grant(s.eligible,key);break
 case 'spare':if(s.eligible.includes(key)&&grant(s.mercy,key))p.spared++;break
 case 'campaign':if(s.eligible.length&&s.eligible.every(v=>s.mercy.includes(v)))achievement(p,11);break
 case 'execution':p.executed++;break
 case 'transform':p.forms++;break
 case 'cache':p.cache++;p.recents=[key,...p.recents].slice(0,20);break
 case 'fast':p.fast++;break
 case 'reflectKill':achievement(p,1);break
 case 'envBoss':achievement(p,2);break
 case 'traversalExit':if(!s.landed)achievement(p,3);break
 case 'loop':if(e.n>=10)achievement(p,4);break
 case 'upDoor':achievement(p,8);break
 case 'alternate':grant(p.seen,key);if(['courier','ninth','again','recursive'].every(k=>p.seen.includes(k)))achievement(p,10);break
 case 'shortcut':s.evac=true;break
 case 'ascent':if(!s.evac)achievement(p,13);break
 case 'recursive':grant(p.seen,'recursive');achievement(p,14)
 if(['courier','ninth','again'].every(k=>p.seen.includes(k)))achievement(p,10);break
 }
 }
 ;[p.bells.length>=9,p.clean>=3,p.spared>=5,p.executed>=8,p.cache>=15,p.deaths>=10,p.seen.includes('recursive')].forEach((v,i)=>{if(v)grant(p.titles,D.titles[i]!)})
 return out
}
export function reaction(p:P,w:string){
 const signature=(p.mastery[w]??0)>=40
 return {neutral:p.spared>=5&&p.spared>p.executed,fear:p.executed>=8,collector:p.cache>=15,rush:p.fast>=3,worry:p.deaths>=5,respect:p.clean>=3,help:p.stations>=6,signature,unease:p.forms>=10}
}
export function intent(kind:string,range:number,health:number,alone:boolean,mode:number,spared:boolean,ally:boolean,repeats:number,above:number,noise:number){
 if(spared)return 'leave'
 if(kind==='sleeper'&&noise>range)return 'wake'
 if(kind==='sleeper')return 'sleep'
 if(kind==='weak'&&mode>0)return 'hesitate'
 if(kind==='archer'&&above>=2)return 'relocate'
 if(kind==='shield'&&ally)return 'protect'
 if(kind==='beast'&&noise>=range)return 'investigate'
 if(alone&&health<.2)return kind==='liar'?'feint':kind==='weak'?'flee':'yield'
 if(kind==='rival'&&ally)return 'duel'
 if(repeats>=3)return 'counter'
 return 'base'
}
export type MoveInput={ground?:boolean;fall?:number;release?:number;bell?:boolean;slope?:boolean;hazard?:boolean;wall?:boolean;vault?:boolean;water?:boolean;flip?:boolean;chain?:boolean}
export function travel(){return {bank:0,links:0,skim:0,ready:0,bonus:false}}
export function move(m:ReturnType<typeof travel>,p:{vx:number;vy:number;face:number;g:number},i:MoveInput,t:number){
 if(i.ground){m.links=0;m.bonus=false;m.skim=0}
 if(t<m.ready)return ''
 let action='',f=p.face
 const up=(v:number)=>{p.vy=p.g*v}
 if(i.fall&&i.fall>=12){m.bank=Math.min(9,i.fall*.48);action='bank'}
 else if(i.release!==undefined&&Math.abs(i.release)<=4){p.vx=f*Math.min(21,Math.abs(p.vx)+4+m.bank);m.bank=0;action='thread'}
 else if(i.bell){up(14);action='skip'}
 else if(i.slope){p.vx=f*16;up(0);action='surf'}
 else if(i.hazard&&!m.bonus){m.bonus=true;action='phantom'}
 else if(i.wall){p.vx=-f*13;up(10);action='recoil'}
 else if(i.vault){p.vx=f*10;up(12);action='vault'}
 else if(i.water&&Math.abs(p.vx)>=12&&m.skim<36){up(0);m.skim++;return 'skim'}
 else if(i.flip){p.vx=f*Math.min(22,Math.abs(p.vx)+8);up(14);action='sling'}
 else if(i.chain){m.links++;action='chain'}
 else if(m.bank){p.vx=f*Math.min(21,Math.abs(p.vx)+m.bank);m.bank=0;action='bankRelease'}
 if(action)m.ready=t+8
 return action
}