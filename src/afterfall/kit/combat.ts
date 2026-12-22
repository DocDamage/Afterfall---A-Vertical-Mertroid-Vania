import {techniques,swap,bits,type Session,type Progress} from './rules.ts'
export type Frame={pressed:number;held:number;y:number}
export type Strike={key:string;start:number;hit:boolean}
export function choose(f:Frame,air:boolean){
 if(f.pressed&256)return 'super'
 if(!(f.pressed&32))return null
 if(f.held&128)return 'skill'
 if(f.y>=64)return 'launch'
 if(air&&f.y<=-64)return 'pogo'
 return 'open'
}
export function schedule(p:Progress,s:Session,old:Strike|null,f:Frame,air:boolean,soul:number){
 const prev=techniques.find(v=>v.key===old?.key)
 const age=old?s.clock-old.start:0
 const has=(id:string)=>p.skills[s.primary]?.includes(id)
 const free=!old||!!prev&&age>=prev.windup+prev.active+prev.recovery
 const link=!!old&&!!prev&&old.hit&&prev.clip!=='super'&&age>=prev.windup+prev.active&&age<prev.windup+prev.active+(has('flow')?20:14)
 if(!free&&!link)return null
 const switching=!!(f.pressed&bits.swap)
 const next=switching?s.reserve:s.primary
 const verb=choose(f,air)
 if(!verb&&!switching)return null
 const tech=techniques.find(v=>v.key===next+'.'+verb)
 if(!p.unlocked.includes(next)||verb&&(!tech||tech.soul>soul))return null
 if(switching&&!swap(s,true))return null
 if(!tech)return {strike:null,soul,damage:0}
 return {strike:{key:tech.key,start:s.clock,hit:false},soul:soul-tech.soul,
 damage:Math.round(tech.damage*(has('edge')?1.05:1)*(s.active==='wrath'?1.35:1))}
}
export function guard(age:number,dx:number,dy:number,x:number,y:number,face:number,reflectable:boolean){
 const len=Math.hypot(x,y)
 const dot=len?(dx*x+dy*y)/len:dx*face
 const ok=age>=0&&age<12&&dot>=Math.hypot(dx,dy)*.5
 return {parry:ok,reflect:ok&&reflectable,perfect:ok&&age<4}
}
export function finishable(hp:number,max:number,distance:number,stagger:number,protectedTarget:boolean){
 return !protectedTarget&&hp>0&&hp<=max*.2&&distance<=1.8&&stagger>0
}
export function chainTarget<T extends {id:string;x:number;y:number}>(list:T[],x:number,y:number,clear:(v:T)=>boolean){
 const dist=(v:T)=>(x-v.x)**2+(y-v.y)**2
 return list.filter(v=>dist(v)<=64&&clear(v)).sort((a,b)=>dist(a)-dist(b)||(a.id<b.id?-1:a.id>b.id?1:0))[0]
}
