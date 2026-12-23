import type {Hooks} from '../../sim/hooks.ts'
import type {S as Step} from '../../sim/kit.ts'
import {profile,session,move,travel,quiet,resolve,visit,type MoveInput} from './world.ts'
export function create(id:string,p=profile()){
 return {profile:p,run:session(id),travel:travel(),pose:'rest'}
}
export type State=ReturnType<typeof create>
export type Port={
 get:(step:Step)=>State|undefined
 query:(step:Step)=>{input:MoveInput;beside:boolean;combat:boolean}
 cue:(step:Step,key:string)=>void
}
export function install(base:Hooks,port:Port):Hooks{
 function flush(s:Step){
  const x=port.get(s)
  if(!x)return
  for(const cue of resolve(x.profile,x.run,s.ev,s.R.hp))port.cue(s,cue)
 }
 return {...base,
  early(s){
   base.early(s)
   const x=port.get(s);if(!x||s.R.over||s.R.ask)return
   const {P,R,fr}=s,q=port.query(s)
   x.run.combat=q.combat
   x.pose=quiet(x.profile,x.run,R.act,P.sup!==null,P.x,P.y,!!(fr.held||fr.pressed||fr.x||fr.y||P.atk||P.stun),q.beside,R.hp)??x.pose
  },
  control(s,i){
   if(base.control(s,i))return true
   const x=port.get(s)
   if(x&&!s.P.stun){
    const key=move(x.travel,s.P,port.query(s).input,s.R.act)
    if(key){if(key==='skip'||key==='phantom')s.P.air=Math.max(1,s.P.air)
     port.cue(s,key)}
   }
   return false
  },
  entered(s,first){
   base.entered(s,first)
   const x=port.get(s)
   if(x&&x.run.room!==s.geo.room.id)visit(x.profile,x.run,s.geo.room.id)
  },
  flush(s){base.flush(s);flush(s)},
  late(s){base.late(s);flush(s)}
 }
}