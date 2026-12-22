// Web Audio adapter. Call from presentation only, after a gesture has unlocked context.
export class AfterfallSound {
 constructor(context,root,score,fx,caption=()=>{},vibrate=()=>{}) {
  this.ctx=context;this.root=root;this.score=score.cues;this.fx=fx;this.caption=caption;this.vibrate=vibrate
  this.buses={};this.cache=new Map;this.voices=[];this.last=new Map;this.airTicket=0;this.generations=0;this.rumble=.4
  for(let bus of ['master','music','effects','ambience','speech','warning','duck','silence']){
   let node=context.createGain()
   node.connect(bus==='master'?context.destination:bus==='music'?this.buses.master:bus==='duck'?this.buses.music:bus==='silence'?this.buses.duck:this.buses.master)
   this.buses[bus]=node
  }
 }
 static async load(context,root='/afterfall/audio/',...hooks){
  const read=async k=>{let r=await fetch(root+k+'.json');if(!r.ok)throw Error(k);return r.json()}
  return new AfterfallSound(context,root,await read('music'),await read('fx'),...hooks)
 }
 buffer(path){
  if(!this.cache.has(path))this.cache.set(path,fetch(this.root+path).then(r=>{if(!r.ok)throw Error(path);return r.arrayBuffer()}).then(b=>this.ctx.decodeAudioData(b)).catch(e=>{this.cache.delete(path);throw e}))
  return this.cache.get(path)
 }
 level(bus,value){
  const v=Math.min(1,Math.max(0,value))
  if(bus==='rumble'){this.rumble=v;return}
  this.fade(this.buses[bus],v,.03);if(bus==='effects')this.fade(this.buses.warning,v,.03)
 }
 fade(node,v,seconds,at=this.ctx.currentTime){
  let p=node.gain
  if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(at)
  else{p.cancelScheduledValues(at);p.setValueAtTime(p.value,at)}
  p.linearRampToValueAtTime(v,at+seconds)
 }
 async play(id,levels=[1,1,1,1]){
  const ticket=++this.generations,cue=this.score.find(c=>c.id===id)
  if(!cue)throw Error('Unknown score '+id)
  const paths=Object.values(cue.stems),buffers=await Promise.all(paths.map(p=>this.buffer(p)))
  if(ticket!==this.generations)return
  let start=this.ctx.currentTime+.075
  this.stop(.38,false)
  let tracks=buffers.map((b,i)=>{
   let source=this.ctx.createBufferSource(),gain=this.ctx.createGain()
   gain.gain.value=levels[i]*cue.gain
   source.buffer=b;source.loop=true;source.loopStart=cue.loopStart/48000;source.loopEnd=cue.loopEnd/48000
   source.connect(gain);gain.connect(this.buses.silence);source.start(start)
   return {source,gain}
  })
  this.current={cue,start,tracks}
  for(const p of this.cache.keys())if(p.startsWith('music/')&&!paths.includes(p))this.cache.delete(p)
 }
 mix(levels){
  let c=this.current;if(!c)return
  c.tracks.forEach(({gain},j)=>this.fade(gain,c.cue.gain*levels[j],60/c.cue.bpm))
 }
 rescues(n){this.mix([1,+(n>=3),+(n>=6),+(n>=9)])}
 boss(hp,engaged=true){this.mix([1,+engaged,+(hp<=.65),+(hp<=.3)])}
 silence(active){this.fade(this.buses.silence,active?0:1,2)}
 finish(){
  let c=this.current;if(!c)return
  const {cue,start,tracks}=c
  const end=cue.loopEnd/48000,length=end-cue.loopStart/48000
  let when=start+end
  if(when<this.ctx.currentTime+.05)when+=Math.ceil((this.ctx.currentTime+.05-when)/length)*length
  for(let {source,gain} of tracks){
   source.stop(when)
   const tail=this.ctx.createBufferSource();tail.buffer=source.buffer;tail.connect(gain);tail.start(when,end)
   tail.onended=()=>gain.disconnect()
  }
  this.current=null;return when+(cue.frames-cue.loopEnd)/48000
 }
 stop(duration=.12,cancel=true){
  if(cancel)this.generations++
  if(this.current)for(let {source,gain} of this.current.tracks){
   this.fade(gain,0,duration);source.stop(this.ctx.currentTime+duration+.01);source.onended=()=>gain.disconnect()
  }
  this.current=null
 }
 async ambience(id){
  const ticket=++this.airTicket
  if(this.air){
   this.fade(this.air.g,0,.7);this.air.s.stop(this.ctx.currentTime+.72)
   const old=this.air
   old.s.onended=()=>{old.g.disconnect();if(old.path!==this.air?.path)this.cache.delete('ambience/'+old.path+'.wav')}
   this.air=null
  }
  if(!id)return
  const buffer=await this.buffer('ambience/'+id+'.wav')
  if(ticket!==this.airTicket)return
  const g=this.ctx.createGain(),s=this.ctx.createBufferSource()
  s.buffer=buffer;s.loop=true;s.connect(g);g.connect(this.buses.ambience);g.gain.value=0;s.start();this.fade(g,1,.75)
  this.air={g,s,path:id}
 }
 async prepare(ids){
  const paths=ids.map(k=>this.fx[k]?.path).filter(Boolean)
  await Promise.all(paths.map(k=>this.buffer(k)))
 }
 async effect(id,pan=0,take=0){
  const key=this.fx[id]?id:id+'.'+(take%3+1),row=this.fx[key]
  if(!row)throw Error('Unknown Afterfall cue '+id)
  const now=this.ctx.currentTime
  if(now-(this.last.get(id)??-1)<.08)return false
  this.last.set(id,now)
  const warning=row.bus==='warning'
  if(warning)this.caption({text:row.caption,symbol:row.symbol,direction:pan<-.12?'left':pan>.12?'right':'center'})
  const buffer=await this.buffer(row.path)
  if(this.voices.length>=24){
   this.voices.sort((a,b)=>a.rank-b.rank)
   if(!warning&&this.voices[0].rank>=2)return false
   this.voices.shift().node.stop()
  }
  const ctx=this.ctx,node=ctx.createBufferSource(),p=ctx.createStereoPanner(),trim=ctx.createGain()
  p.pan.value=Math.max(-1,Math.min(1,pan));node.buffer=buffer
  trim.gain.value=warning?.67:.42
  node.connect(p);p.connect(trim);trim.connect(this.buses[row.bus])
  this.voices.push({node,rank:warning?2:row.bus==='ambience'?0:1})
  node.onended=()=>{this.voices=this.voices.filter(v=>v.node!==node);trim.disconnect()}
  if(warning){
   const d=this.buses.duck;this.fade(d,10**(-4/20),.012)
   d.gain.setValueAtTime(10**(-4/20),ctx.currentTime+buffer.duration)
   d.gain.linearRampToValueAtTime(1,ctx.currentTime+buffer.duration+.24)
  }
  if(this.rumble&&/parry|execute|contact/.test(id))this.vibrate(this.rumble,id==='parry'?55:id.startsWith('pattern.')?85:30)
  node.start();return true
 }
}
// Shares the existing game's AudioContext. Route base worlds back through base.enter.
export async function attachAfterfall(base,root='/afterfall/audio/',caption,vibrate){
 const bank=await AfterfallSound.load(base.context,root,caption,vibrate)
 const ids=bank.score.map(v=>v.id)
 return {
  bank,
  async enter(id,options={}){
   const room=options.room??(ids.slice(0,11).includes(id)?id:null)
   const ambience=bank.ambience(room)
   if(!ids.includes(id)){bank.stop(.4);await ambience;return base.enter(id,options.mode||'explore')}
   base.leave(.38)
   const n=options.rescues??0
   const mix=id==='station'?[1,+(n>=3),+(n>=6),+(n>=9)]:options.boss?[1,1,0,0]:options.pigments!==undefined?[1,options.pigments&1,(options.pigments>>1)&1,(options.pigments>>2)&1]:[1,1,1,1]
   await Promise.all([bank.play(id,mix),ambience])
  },
  settings(values){
   base.volumes(values)
   for(const key of ['master','music','effects','ambience','speech','rumble'])if(values[key]!==undefined)bank.level(key,values[key])
   if(values.mute)bank.level('master',0)
  },
  stop(){bank.stop();bank.ambience(null);for(const v of bank.voices)v.node.stop();bank.cache.clear()}
 }
}