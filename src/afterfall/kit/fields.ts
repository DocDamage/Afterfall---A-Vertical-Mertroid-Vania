import {D,hash,type Session} from './rules.ts'

export type Vec={x:number;y:number}
type Input={at:Vec;face:1|-1;touch?:number;threshold?:boolean;cross?:boolean;trigger?:boolean;safe?:(p:Vec)=>boolean}
export function floor(id:string,seed:number,jumps=0,dashes=0){
 const w=D.quantum.find(v=>v.id===id)
 if(!w)throw Error('unknown microcosm')
 return {id,seed,rule:w.rule,time:0,wraps:0,choice:-1,bits:0,nest:0,freeze:0,energy:2,portal:null as Vec|null,
  lastTurn:0,trail:[] as Vec[],ghost:[] as Vec[],traceTick:0,layout:hash(seed+'/'+jumps+'/'+dashes)%4,anchors:[-7,7,-7,7]}
}
export type Floor=ReturnType<typeof floor>
const dim=(v:number)=>Math.max(-12,Math.min(12,v))
export function evolve(q:Floor,input:Input){
 const {at,face,safe=()=>false}=input
 const t=++q.time
 q.trail.push({...at});if(q.trail.length>240)q.trail.shift()
 const i=input.touch
 if(i!==undefined&&Number.isInteger(i)&&i>=0&&i<3){
  if(q.rule==='branch'&&q.choice===-1)q.choice=i%2
  if(['law','paint'].includes(q.rule))q.bits|=1<<i
 }
 if(input.threshold&&q.rule==='scale')q.nest=Math.min(2,q.nest+1)
 let destination:Vec|null=null,spent=false
 if(input.cross&&q.rule==='fold'&&q.wraps<2){
  const target={x:q.freeze>t?at.x:dim(-at.x),y:-3}
  if(safe(target)){destination=target;q.wraps++}
 }
 if(input.trigger&&q.energy>0&&q.freeze<=t){
  if(q.rule==='branch'||q.rule==='memory'||q.rule==='scale'){
   const p=q.rule==='branch'?{x:-at.x,y:at.y}:q.rule==='memory'?q.trail[0]:q.portal
   if(p&&safe(p)){destination={...p};spent=true}
  }else{
   q.freeze=t+({law:180,void:180,clock:120,paint:300}[q.rule]??240)
   if(q.rule==='life'){q.ghost=q.trail.map(p=>({...p}));q.traceTick=t}
   spent=true
  }
  if(spent)q.energy--
 }
 if(q.rule==='watch'&&q.freeze<=t&&t-q.lastTurn>=120){
  q.lastTurn=t
  q.anchors=q.anchors.map((x,j)=>{
   const y=-11-7*j
   if((x-at.x)*face>=0||Math.abs(at.y-y)<2)return x
   return Math.sign(x)*(Math.abs(x)===7?4:7)
  })
 }
 const active=q.freeze>t
 const local=q.rule==='clock'?Math.abs(at.x)>5?1.5:.5:1
 return {destination,spent,canExit:q.rule!=='fold'||q.wraps===2,
  phase:q.rule==='life'?Math.floor(t/720)%3:Math.floor(t/240)%2,
  gravity:q.rule==='void'&&active?-1:1,actorRate:q.rule==='clock'&&active?0:local,stopShot:q.rule==='law'&&active,
  merged:q.rule==='paint'&&active,ghost:q.rule==='life'&&active?q.ghost[t-q.traceTick]??null:null,
  wind:q.rule==='law'&&!(q.bits&1),ink:q.rule==='law'&&!(q.bits&2),mirror:q.rule==='law'&&!(q.bits&4)}
}
export function canFight(id:string,p:{seals:string[],letters:string[]},f:{loop:number;clean:boolean;books:number;voidExit:boolean;cocoons:number;variety:number}){
 switch(id){
  case 'courier':case 'archivist':return p.letters.length===9
  case 'cathedral':return f.clean
  case 'angel':return f.books===3
  case 'distance':return f.voidExit
  case 'unborn':return f.cocoons===3
  case 'ninth':return f.variety>=6
  case 'god':return p.seals.length===7&&!p.seals.includes('god')&&f.loop>=10
  default:return false
 }
}
export function moveAt(id:string,hp:number,turn:number){
 const b=D.bosses.find(v=>v.id===id)
 if(!b||turn<0||!Number.isInteger(turn))throw Error('invalid boss or turn')
 const phase=hp<=Math.ceil(b.hp*.30)?2:hp<=Math.ceil(b.hp*.65)?1:0
 const slot=[[0,0,1],[1,0,2,1],[2,1,0,2,0]][phase]!
 const key=b.moves[slot[turn%slot.length]!]!
 return {...D.patterns.find(a=>a.id===key)!,phase,label:b.phases[phase]!}
}
export function readStyle(s:Session){
 const all=s.history.map(v=>v.split('.').at(-1)!)
 return all.map((k,i)=>({k,i,n:all.filter(x=>x===k).length})).sort((a,b)=>b.n-a.n||b.i-a.i)[0]?.k??'open'
}
export function danger(id:string,t:number,origin:Vec,lock:Vec,trace:Vec[]=[],attack='open'){
 const m=D.patterns.find(v=>v.id===id)
 if(!m||t<0||t>=m.active)return []
 const u=t/m.active,dir=lock.x<origin.x?-1:1
 const box=(x:number,y:number,w:number,h:number)=>({x,y,w,h,damage:m.damage,parry:m.kind==='parry'})
 const p=trace[trace.length-1-Math.floor(u*trace.length)]??lock
 switch(id){
  case 'needle':case 'counter':return [box(origin.x+dir*u*26,origin.y+(lock.y-origin.y)*Math.min(1,u*2),1.8,1)]
  case 'retrace':return [box(p.x,p.y,1.2,1.7)]
  case 'shear':return [box(-14+28*u,1,3,2)]
  case 'stomp':return [-1,1].map(d=>box(origin.x+d*12*t/120,.4,2,.8))
  case 'rain':return [-12,-4,4,12].map(x=>box(x,14-14*u,2.4,1.7))
  case 'toll':return [box(0,7,28,14)]
  case 'edict':return [box(lock.x,7,3,14)]
  case 'bite':return [box(origin.x+2.5*dir,1.5,5,3)]
  case 'seam':return [-10,10].map(x=>box(x,7,8,14))
  case 'egg':return [-4,0,4].map(d=>box(origin.x*(1-u)+dim(lock.x+d)*u,origin.y*(1-u)+24*u*(1-u),1.6,1.6))
  case 'age':case 'orbit':return Array.from({length:id==='orbit'?3:40},(_,i)=>{
   const a=(i/(id==='orbit'?3:40)+u)*Math.PI*2,r=id==='orbit'?5:1+8*u
   return box(origin.x+r*Math.cos(a),origin.y+r*Math.sin(a),1.45,1.45)})
  case 'ink':return [box(lock.x,.38,6*u,.76)]
  case 'read':return ['air','pogo','launch','drop'].includes(attack)?[box(0,6,28,4)]:[box(0,1.1,28,2.2)]
  default:return []
 }
}
// Non-geometric effects are dispatched once per attack or active tick by the host.
export function directive(id:string,t:number,s:Session,attackPressed:boolean){
 if(id==='pull'&&t>=0&&t<120)return {forceToward:15}
 if(id==='summon'&&t===0)return {spawn:s.slain.length?[...s.slain]:['wisp']}
 if(id==='silence'&&t>=0&&t<24&&attackPressed)return {damage:2}
 return {}
}
