import {D} from './rules.ts'
type Shelf=[number,number,number,string]
type Mark=[string,number,number]
type Spawn=[string,number,number]
type Hazard=['bile',number,number,number]|[string,number,number,number,number,number?]
export interface Room {
 id:string; world:string;role:string; height:number;shaftHalfWidth:14;platforms:Shelf[];props:Mark[];spawns:Spawn[];hazards:Hazard[]
}
function stair(id:string,world:string,index:number,quantum=false):Room{
 const h=quantum?56:48,sign=index%2?1:-1
 const platforms:Shelf[]=[[0,-4,18,'stone']]
 const props:Mark[]=[['entry',0,-4]]
 const spawns:Spawn[]=[]
 const hazards:Hazard[]=[]
 const rows=quantum?5:4
 for(let n=0;n<rows;n++){
  const x=(n%2?1:-1)*sign*(5+(index+2*n)%4), y=-11-7*n
  const mat=n===1&&['greed','violence','heresy'].includes(world)?'crumble':n===2&&world==='treachery'?'ice':'stone'
  platforms.push([x,y,10+(index+n)%3,mat])
  props.push([n%2?'lantern':'hook',-Math.sign(x)*2,y+2])
 }
 platforms.push([0,6-h,22,'stone']);props.push(['bell',-6,6-h])
 if(world==='lust'||world==='wrath')hazards.push(['wind',0,-16,14,4,sign])
 if(world==='heresy')hazards.push(['flame',7,-22,10,1])
 if(world==='gluttony')hazards.push(['bile',platforms[2]![0],-18,3])
 if(quantum&&index%4>=2)spawns.push(['wisp',platforms[3]![0],-25])
 return {id,world,role:quantum?'quantum':'shaft',height:h,shaftHalfWidth:14,platforms,props,spawns,hazards}
}
export const previewPack={schema:1,id:'afterfall',version:'1.0.0',rooms:D.branches.slice(1).map((b,i)=>stair(b.from+'.lesson',b.from,i))}
export const annexes=D.branches.map((b,i)=>{
 const room=stair('annex.'+b.id,b.from,i)
 const targets=room.platforms.slice(1,4).map(([x,y])=>({x,y}))
 room.props.push(['memory',7,-42])
 return {room,targets,resident:{name:b.rescue,x:1,y:-42},entry:b.from+'.vault',returnDoor:b.to+'.lesson'}
})
export const worlds=D.quantum.map((w,i)=>{
 const rooms=Array.from({length:4},(_,n)=>stair(w.id+'.'+n,w.id,i*7+n,true))
 for(const [n,r] of rooms.entries()){
  r.props=r.props.filter(([k])=>k!=='bell')
  if(n<2)r.spawns=[]
  if(n===3&&!r.spawns.length)r.spawns.push(['wisp',r.platforms[3]![0],-25])
 }
 return {id:w.id,rooms,guardian:['refraction','echo','tidal'][i%3],rule:w.rule,targets:rooms.map(r=>r.platforms.slice(1,4).map(([x,y])=>({x,y})))}
})
export const climbs=D.branches.map((b,i)=>{
 const room=stair('return.'+b.id,b.from,i)
 room.props=[['entry',0,-44],['exit',0,-4]]
 room.platforms=[[0,-44,22,'stone']]
 for(let j=1;j<16;j++){
  const x=4*Math.sin(Math.PI*j/4)
  room.platforms.push([+x.toFixed(2),-44+2.5*j,6,'stone'])
  if(j%4===2)room.props.push(['hook',-4,-42+2.5*j])
 }
 room.platforms.push([0,-4,20,'stone'])
 room.hazards=[]
 return room
}).reverse()
export const arenas=D.bosses.map((b,i)=>({
 id:'hidden.'+b.id,world:b.world,role:'boss',height:20,shaftHalfWidth:14,
 platforms:[[0,-17,28,'gate']],props:[['entry',-7,-17],['lantern',-6,-12],[i%2?'hook':'lantern',6,-12]],
 spawns:[['boss',5,-17,b.id]],hazards:[]
}))
