export const scenes=['letters','orchestra','names','descent','sunrise','recursive']
export function stage(key:string){
 return {key,tick:0,index:0,read:[] as number[],level:0,done:false}
}
export function advance(s:ReturnType<typeof stage>,interact:boolean,skip:boolean){
 if(s.done)return
 let t=++s.tick
 const duration:Record<string,number>={letters:2400,orchestra:1920,names:1800,descent:2160,sunrise:2400,recursive:3600}
 if(interact){
  if(s.key==='letters'){let n=Math.floor(t/240)%9;if(!s.read.includes(n))s.read.push(n)}
  if(s.key==='recursive')s.level=Math.min(3,s.level+1)
  if(s.key==='orchestra')s.index=Math.min(9,s.index+1)
 }
 s.done=skip||s.level===3||t>=(duration[s.key]??840)
 return {signal:s.key==='recursive'&&s.level===3?'recursive':'',moths:s.key==='descent'?Math.min(256,Math.floor(Math.max(0,t-720)/4)):0,door:s.done}
}
export function moth(input:{dead?:number;rain?:boolean;impact?:boolean;boss?:boolean;secret?:boolean;station?:boolean;idle?:number;interact?:boolean;tick:number}){
 if(input.dead!==undefined)return input.dead<96?'wake':'fold'
 if(input.impact)return 'tumble'
 if(input.boss)return 'fear'
 if(input.rain)return 'shelter'
 if(input.secret)return 'inspect'
 if(input.interact)return 'gift'
 if((input.idle??0)>36000)return 'sleep'
 if((input.idle??0)>5400)return 'mimic'
 if(input.station&&input.tick<360)return 'home'
 return ['perch','chase','hum','guide'][Math.floor(input.tick/720)%4]!
}
export function house(){
 return {chairs:[0,2,4],lamps:Array<boolean>(9).fill(true),discoveries:[] as string[],pets:0,instrument:[] as number[],furniture:['linen','stool','planter','lamp'],activity:'',passenger:0}
}
export function interact(h:ReturnType<typeof house>,id:string,n=0){
 if(!Number.isInteger(n)||n<0||n>8)return false
 if(id==='candle')h.lamps[n]=!h.lamps[n]
 else if(id==='instrument')h.instrument=[...h.instrument,n].slice(-10)
 else if(id==='feed')h.pets=Math.min(9,h.pets+1)
 else if(id==='rearrange'){
  if(n>3)return false
  const j=(n+1)%4;[h.furniture[n],h.furniture[j]]=[h.furniture[j]!,h.furniture[n]!]
 }else if(['sit','telescope','train','read','practice','bell'].includes(id)){
  if(!h.discoveries.includes(id))h.discoveries.push(id)
 }else return false
 h.activity=id;return true
}
export function options(){
 return {shake:1,damage:true,bars:true,autoCapture:false,lowBattery:true,warningColor:'#ffdda0',spoilers:false,show:{hp:true,soul:true,style:true,clock:false,quest:true},markers:[] as {id:string;x:number;y:number;note:string}[]}
}
export function annotate(o:ReturnType<typeof options>,id:string,x:number,y:number,note:string){
 if(!Number.isFinite(x+y)||o.markers.length>=128)return false
 o.markers.push({id,x,y,note:note.trim().slice(0,120)});return true
}
export const findMoves=<T extends {name:string;weapon:string}>(list:T[],term:string)=>list.filter(m=>(m.name+' '+m.weapon).toLowerCase().includes(term.trim().toLowerCase()))
export function circleStats(total:readonly string[],found:readonly string[]){
 const unique=[...new Set(total)],done=unique.filter(k=>found.includes(k)).length
 return {done,total:unique.length,percent:unique.length?Math.floor(100*done/unique.length):0}
}
export function impact(material:string,heavy:boolean,sign:number){
 return {freeze:heavy?6:3,impulse:(heavy?3:1)*sign,sound:material,armor:material==='armor',decal:heavy?'crack':'spark'}
}
export const music=(combo:number,alive:number,submerged:boolean,low:boolean)=>({percussion:Math.min(1,combo/12),lead:alive?1:.4,filter:submerged?850:19000,heartbeat:low?1:0})
export function bossCue(id:string,phase:number,life:number,losses:number,words:string[]){
 switch(id){
 case 'courier':return {idle:words[0]??'look'}
 case 'cathedral':return {fx:'footfall',beats:4}
 case 'angel':return {judgment:words.slice(0,3)}
 case 'distance':return {length:Math.max(4,16-losses*2)}
 case 'unborn':return {era:['seed','tree','ruin'][phase]}
 case 'archivist':return {books:words.slice(-2)}
 case 'ninth':return {combo:words.slice(0,3)}
 case 'god':return {fade:life<=.1,order:[3,2,1,0]}
 default:return {}
 }
}