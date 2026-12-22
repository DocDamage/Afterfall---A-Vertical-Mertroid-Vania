import D from './content.json' with {type:'json'}
export {D}
export const Hz=120
export const bits={swap:8192,transform:16384,ability:32768,execute:65536,photo:131072}
export const weapons=['scythe','fangs','cleaver','whip',...D.weapons.map(x=>x.id)]
const effects=['Brace one blow','Vault on hit','Return both waves','Summon one ink bird','Pull a light foe','Anchor a silk line','Repeat after 48 ticks','Second plane cut']
export const techniques=D.weapons.flatMap((w,i)=>[w.attack,w.launcher,w.plunge,w.skill,w.super].map((name,j)=>({
 key:w.id+'.'+['open','launch','pogo','skill','super'][j],name,weapon:w.id,
 windup:Math.ceil(w.windup*[1,1.2,1,.85,1.4][j]!),active:w.active+[0,2,0,5,14][j]!,
 recovery:w.recovery+[0,2,0,9,15][j]!,damage:Math.round(w.damage*[1,1.1,1.2,.8,3.5][j]!),
 reach:w.reach,width:[2.8,1.1,1.5,1.6,1.35,1.4,1.8,1.4][i]!,soul:[0,0,0,25,100][j]!,
 effect:j===3?effects[i]:['attack','lift','bounce','','super'][j],clip:['side','up','down','skill','super'][j]!
})))
export function hash(text:string){
 let h=2166136261
 for (const c of text) h=Math.imul(h^c.charCodeAt(0),16777619)
 return h>>>0
}
export function shuffle<T>(src:readonly T[],key:string){
 const out=[...src];let x=hash(key)||1
 for(let i=out.length-1;i>0;i--){x^=x<<13;x^=x>>>17;x^=x<<5
 const j=(x>>>0)%(i+1);[out[i],out[j]]=[out[j]!,out[i]!]}
 return out
}
export function quantumWorld(seed:number,loop:number){
 if(!Number.isSafeInteger(loop)||loop<1)throw Error('Use one-based loops')
 const ids=['refraction','tidal','echo',...D.quantum.map(w=>w.id)]
 const n=ids.length,g=Math.floor((loop-1)/n),get=(i:number)=>shuffle(ids,seed+'/world/'+i)
 const list=get(g)
 if(g&&get(g-1).at(-1)===list[0])[list[0],list[1]]=[list[1]!,list[0]!]
 return list[(loop-1)%n]!
}
export function challenge(mode:string,seed:number,revision:string,utcDay=''){
 const definition=D.modes.find(x=>x.id===mode)
 if(!definition)throw Error('Unknown mode')
 if(mode==='daily'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(utcDay)||!Number.isFinite(Date.parse(utcDay))||new Date(utcDay).toISOString().slice(0,10)!==utcDay)throw Error('UTC day required')
 seed=hash(utcDay+'|'+revision+'|afterfall-1')
 }
 const circles=D.branches.map(b=>b.from)
 return {mode,seed:seed>>>0,revision,route:mode==='daily'?shuffle(circles,'daily'+seed).slice(0,3):mode==='ascent'?circles.reverse():mode==='infinite'?[]:circles,
 bosses:mode==='rush'?[...circles,'nadir']:[],permanentDeath:mode==='hardcore',isolated:true,
 rewardOrder:mode==='random'?shuffle(circles,'vault'+seed):circles.slice(),hp:mode==='plus'?1.25:1,hitAdd:mode==='plus'?1:0,
 bankRatio:mode==='expedition'?1:.65,hitFactor:mode==='expedition'?.5:1}
}
export function eventAt(seed:number,leg:number){
 if(!Number.isInteger(leg)||leg<0)throw Error('invalid leg')
 const pair=Math.floor(leg/2)
 return leg%2?shuffle(D.events,'omens'+seed+':'+Math.floor(pair/7))[pair%7]!:null
}
export function profile(){
 return {version:1,letters:[] as string[],wins:[] as string[],doors:[] as string[],choices:{} as Record<string,0|1>,seals:[] as string[],
 unlocked:['scythe'],forms:[] as string[],xp:{} as Record<string,number>,skills:{} as Record<string,string[]>,endings:[] as string[],
 trophies:[] as string[],seen:[] as string[],cosmetics:[] as string[],daily:'',modeClears:[] as string[],decor:'linen',bestStyle:0}
}
export type Progress=ReturnType<typeof profile>
function grant(a:string[],v:string){if(a.includes(v))return false;a.push(v);return true}
export function imported(base:{bossClears:string[];weapons:string[]}){
 const p=profile()
 for(const id of base.bossClears)if(D.branches.some(b=>b.from===id)||id==='nadir')grant(p.wins,id)
 for(const id of base.weapons)if(weapons.includes(id))grant(p.unlocked,id)
 return p
}
export const skills=(p:Progress)=>D.branches.filter(b=>p.wins.includes(b.source)).map(b=>b.need)
export function station(p:Progress){
 let n=p.letters.length
 return {tier:n===9?4:n>=6?3:n>=3?2:n?1:0,moth:n>=6?'lantern':n>=3?'wing':'fold',
 rooms:D.branches.filter(b=>p.letters.includes(b.id)).map(b=>b.facility),
 ending:n===9&&p.seals.length===8?'rest':n>=6?'chorus':'letter'}
}
export function routes(p:Progress,from:string){
 return D.branches.flatMap(b=>{
  if(from===b.from&&skills(p).includes(b.need))return [{id:b.id,dest:p.doors.includes(b.id)?b.to:b.id}]
  if(p.doors.includes(b.id)&&from===b.to)return [{id:b.id,dest:b.from}]
  return []
 })
}
export function rescue(p:Progress,id:string,answer:0|1){
 const b=D.branches.find(b=>b.id===id)
 if(!b||!skills(p).includes(b.need)||![0,1].includes(answer)||!grant(p.letters,id))return false
 p.choices[id]=answer;grant(p.doors,id)
 const i=D.branches.indexOf(b)
 if(i<8)grant(p.unlocked,D.weapons[i]!.id)
 if(i<7)grant(p.forms,D.forms[i]!.id)
 return true
}
export function awardSeal(p:Progress,id:string){
 if(!D.bosses.some(b=>b.id===id)||id==='god'&&p.seals.length<7)return false
 return grant(p.seals,id)
}
export function buyNode(p:Progress,w:string,node:string){
 const row=['edge','flow','guard','depth','legend'].indexOf(node)
 if(row<0||!p.unlocked.includes(w))return false
 const a=p.skills[w]??=[]
 if((p.xp[w]??0)<[30,80,80,160,300][row]!||row>0&&!a.includes('edge')||row>=3&&!a.includes('flow')&&!a.includes('guard')||row===4&&!a.includes('depth'))return false
 if(row===1&&a.includes('guard')||row===2&&a.includes('flow'))return false
 return grant(a,node)
}
export function run(id:string,primary='scythe',reserve=''){
 return {id,primary,reserve,swapAt:0,active:'',until:0,readyAt:0,charge:0,clock:0,hits:0,style:0,last:-999,lastKey:'',lastSeq:-1,
 trick:[] as string[],history:[] as string[],slain:[] as string[],kills:0,combo:0,spill:0,spillEnd:0,revenge:0,perfectUntil:0,
 stance:'',copied:'',lastAction:'',expired:'',masteryPaid:0}
}
export type Session=ReturnType<typeof run>
export function tick(s:Session,act:number){
 if(act<s.clock)throw Error('Restore the session with the checkpoint')
 s.clock=act
 if(s.active&&act>=s.until){s.expired=s.active;if(s.active==='lust')s.revenge=s.until+240;s.active='';s.copied=''}
 if(act>=s.spillEnd)s.spill=0
 if(act-s.last>180){s.combo=0;s.trick=[]}
}
export function swap(s:Session,allowed:boolean){
 if(!allowed||!s.reserve||s.primary===s.reserve||s.clock<s.swapAt)return false
 ;[s.primary,s.reserve]=[s.reserve,s.primary];s.swapAt=s.clock+24
 return true
}
export function transform(p:Progress,s:Session,id:string){
 if(!p.forms.includes(id)||s.active||s.charge<100||s.clock<s.readyAt)return false
 s.charge=0;s.stance='';s.active=id;s.until=s.clock+720;s.readyAt=s.until+1200;s.kills=0
 return true
}
export function modifiers(s:Session){
 const f=s.active
 return {damage:f==='wrath'?1.35:1,windup:f==='wrath'?.8:1,iframes:f==='wrath'?.65:1,shards:f==='greed'?2:1,
 gravity:f==='gluttony'?1.25:1,terminal:f==='gluttony'?1.12:1,foeRate:f==='sloth'?.7:s.clock<s.revenge?1.25:1,soul:f==='sloth'?.5:1,
 parryDamage:f==='pride'?40:0,miss:f==='pride'?18:0,copy:f==='envy'&&!s.copied,charm:f==='lust'&&!s.stance}
}
export function perfect(s:Session,dashAge:number,actualIntersection:boolean){
 if(dashAge<0||dashAge>5||!actualIntersection||s.clock<s.perfectUntil)return false
 s.perfectUntil=s.clock+36;s.charge=Math.min(100,s.charge+12);s.style+=55;return true
}
export function spill(s:Session,pouch:number){
 if(s.active!=='greed')return 0
 const amount=Math.floor(pouch*.2);s.spill+=amount;s.spillEnd=s.clock+360;return amount
}
export function collectSpill(s:Session){const amount=s.spill;s.spill=0;return amount}
export function grade(v:number){return ['D','C','B','A','S','SS','SSS'].filter((_,i)=>v>=[0,120,300,550,900,1400,2200][i]!).at(-1)!}
export interface BaseEvent {runId:string;seq:number;kind:string;id:string;n:number}
export function events(p:Progress,s:Session,batch:readonly BaseEvent[],airborne:boolean){
 let heal=0
 for(const e of batch){
 if(e.runId!==s.id||e.seq<=s.lastSeq)continue
 s.lastSeq=e.seq
 if(e.kind==='strike'){s.lastKey=e.id;s.history.push(e.id);s.history=s.history.slice(-8)}
 if(e.kind==='hurt'&&e.n>0){s.combo=0;s.style=Math.floor(s.style*.6);s.trick=[]}
 if(e.kind==='victory'&&D.branches.some(b=>b.from===e.id))grant(p.wins,e.id)
 if(e.kind==='kill'&&e.n>0){
 s.slain=[...s.slain,e.id].slice(-2)
 if(s.active==='gluttony'&&++s.kills%3===0)heal++
 }
 if(!['parry','bounce','hit','kill'].includes(e.kind)||e.kind==='hit'&&e.n<=0||e.kind==='kill'&&e.n<=0)continue
 const key=e.kind==='hit'?s.lastKey:e.kind
 if(e.kind==='hit'&&s.lastAction===key+':'+s.clock)continue
 s.lastAction=key+':'+s.clock
 const different=!s.trick.includes(key)
 s.combo++;s.last=s.clock;s.hits++
 s.style+=Math.round((different?36:8)*(airborne?1.3:1)*Math.min(2,1+s.combo*.04))+(e.kind==='parry'?45:0)
 s.trick=[...s.trick,key].slice(-4)
 if(!s.active)s.charge=Math.min(100,s.charge+(e.kind==='parry'?16:different?8:2))
 if(s.masteryPaid<60){const v=Math.min(60-s.masteryPaid,e.kind==='kill'?4:1);s.masteryPaid+=v;p.xp[s.primary]=(p.xp[s.primary]??0)+v}
 p.bestStyle=Math.max(p.bestStyle,s.style)
 }
 return {heal,grade:grade(s.style)}
}
