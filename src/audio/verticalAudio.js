// Vertical Vania. Call createAudio from a user gesture. Browser and Tauri Web Audio.
export async function createAudio(base = './audio/', {caption = () => {}, autoFocus = true} = {}) {
  const context = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
  await context.resume()
  const url = new URL(base, document.baseURI)
  const manifest = await fetch(new URL('library.json', url)).then(x => x.json())
  const db = n => 10 ** (n/20)
  const gain = (to, value=1) => {
    const g=context.createGain()
    g.gain.value=value
    g.connect(to)
    return g
  }
  const limit=context.createWaveShaper()
  // Unity for quietly mixed material, smooth saturation with an absolute -1 dBFS sample ceiling.
  const ceiling=db(-1)
  limit.curve=Float32Array.from({length:65537},(_,i)=>{
    const v=(i/32768-1)*8, x=Math.abs(v)
    return Math.sign(v)*(x<=.70?x:.70+(ceiling-.70)*Math.tanh((x-.70)/(ceiling-.70)))
  })
  limit.connect(context.destination)
  const master=gain(limit,1/8)
  const groups={music:gain(master),effects:gain(master),ambience:gain(master)}
  const music=gain(groups.music),air=gain(groups.ambience)
  const buses=Object.fromEntries(Object.entries(manifest.levels).map(([k,v])=>[k,gain(k==='music'?music:k==='ambience'?air:groups.effects,db(v))]))
  const settings={master:80,music:70,effects:85,ambience:70,mute:false}
  function volumes(options={}){
    Object.assign(settings,options)
    for(const k of ['master','music','effects','ambience']){
      let param=k==='master'?master.gain:groups[k].gain
      const value=(Math.min(100,Math.max(0,settings[k]))/100)**2
      param.setTargetAtTime(k==='master'?settings.mute?0:value/8:value,context.currentTime,.015)
    }
  }
  volumes()
  const cache=new Map(), voices=[], loops=new Set()
  let scene=null,serial=0,closed=false,lastIndex={},transition=0
  function read(key){
    if(cache.has(key))return cache.get(key)
    const p=fetch(new URL(key+'.wav',url)).then(r=>{
      if(!r.ok)throw Error(key+' returned '+r.status)
      return r.arrayBuffer()
    }).then(x=>context.decodeAudioData(x)).catch(e=>{cache.delete(key);throw e})
    cache.set(key,p);return p
  }
  const warm=keys=>Promise.all(keys.map(read))
  const fade=(p,value,t,d)=>{
    if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t)
    else {p.cancelScheduledValues(t);p.setValueAtTime(p.value,t)}
    p.linearRampToValueAtTime(value,t+Math.max(.003,d))
  }
  function duck(g,seconds,level,t){
    fade(g.gain,db(level),t,.008)
    g.gain.setValueAtTime(db(level),t+seconds)
    g.gain.linearRampToValueAtTime(1,t+seconds+.085)
  }
  function variant(group){
    const j=((lastIndex[group]??-1)+1)%4
    lastIndex[group]=j
    return 'fx/'+group+j
  }
  async function cue(key,{x=0,at=0,volume=1,bus,rate=1,tag='',owner=null,priority=1}={}){
    if(closed)return
    const info=manifest.cues[key]
    if(!info)throw Error('Unknown audio cue '+key)
    bus=bus||info.bus
    const generation=transition,buffer=await read(key)
    if(closed||(owner&&owner!==scene)||(tag==='transition'&&transition!==generation))return
    const t=Math.max(context.currentTime,at)
    if(bus==='warning'){priority=5;rate=1;duck(music,.35,-5,t)}
    if(voices.length>=24){
      const lowest=voices.reduce((a,b)=>a.priority<=b.priority?a:b)
      if(lowest.priority>priority)return
      lowest.stop()
    }
    const source=context.createBufferSource(),pan=context.createStereoPanner()
    source.buffer=buffer
    source.playbackRate.value=rate
    pan.pan.value=Math.max(-.7,Math.min(.7,x/14*.7))
    const level=gain(buses[bus],volume)
    source.connect(pan).connect(level)
    const entry={priority,tag,owner,stop:()=>{source.stop();remove()}}
    function remove(){
      const index=voices.indexOf(entry)
      if(index>=0)voices.splice(index,1)
      source.onended=null
      source.disconnect();pan.disconnect();level.disconnect()
    }
    source.onended=remove
    voices.push(entry);source.start(t)
    if(info.caption)caption({key,text:info.caption,x,when:t})
    return entry
  }
  function kill(tag){for(const v of [...voices])if(v.tag===tag)v.stop()}
  function setMode(mode='explore',at){
    if(!scene)throw Error('Await enter before setting mode')
    if(!['explore','combat','boss','rest','win'].includes(mode))throw Error('Unknown mix mode')
    const s=scene,t=Math.max(context.currentTime+.012,s.start,at||0),bar=s.bar
    if(mode===s.mode)return
    const previous=s.mode
    s.mode=mode
    if(!(['boss','combat'].includes(previous)&&['boss','combat'].includes(mode))){transition++;kill('transition')}
    s.filter.frequency.cancelScheduledValues(t)
    s.filter.frequency.setTargetAtTime(mode==='rest'?1250:21000,t,.13)
    const fighting=mode==='boss'||mode==='combat'
    const ramp=(id,n,d)=>{if(s.stems[id])fade(s.stems[id].gain,n,t,d)}
    ramp('percussion',fighting?1:0,fighting?bar:mode==='win'?.04:.14)
    ramp('boss',mode==='boss'?1:0,.04)
    if(fighting&&previous!=='combat'&&previous!=='boss'){
      ramp('melody',0,.035)
      s.stems.melody.gain.setValueAtTime(0,t+bar*2)
      s.stems.melody.gain.linearRampToValueAtTime(.8,t+bar*2+.28)
      void cue(s.id+'/answer',{at:t+bar*2,tag:'transition',bus:'music',owner:s})
    }else if(fighting){
      // Upgrading an ongoing fight keeps its current two-bar entrance.
    }else if(mode==='win'){
      ramp('melody',0,.04)
      s.stems.melody.gain.setValueAtTime(0,t+bar/2+.04)
      s.stems.melody.gain.linearRampToValueAtTime(1,t+bar/2+.40)
    }else{
      ramp('melody',mode==='rest'?0:1,.26)
      if(mode==='rest')void cue(s.id+'/motif',{rate:.5,at:t,tag:'transition',owner:s,bus:'music'})
    }
  }
  function retire(old,at,seconds){
    for(const g of Object.values(old.out))fade(g.gain,0,at,seconds)
    for(const node of old.nodes)node.stop(at+seconds+.02)
    for(const v of [...voices])if(v.owner===old)v.stop()
  }
  async function enter(id,mode='explore',offsetSeconds=0){
    const token=++serial, def=manifest.worlds[id]
    if(!def)throw Error('Unknown world '+id)
    const keys=def.stems.map(n=>id+'/'+n)
    const buffers=await warm([...keys,...['answer','motif','shard','recover'].map(k=>id+'/'+k)])
    if(token!==serial||closed){keys.forEach(k=>cache.delete(k));return false}
    const t=context.currentTime+.08,prior=scene
    if(prior)retire(prior,t,2)
    const out={ambience:gain(buses.ambience,0),music:gain(buses.music,0)}
    const filter=context.createBiquadFilter()
    filter.type='lowpass';filter.frequency.value=21000;filter.Q.value=-3;filter.connect(out.ambience)
    const s={start:t,id,bar:240/def.bpm,filter,out,nodes:[],stems:{},mode:null,offset:offsetSeconds}
    loops.add(s);scene=s
    for(const g of Object.values(out))fade(g.gain,1,t,prior?2:.2)
    let left=keys.length
    keys.forEach((key,i)=>{
      const k=def.stems[i],src=context.createBufferSource()
      src.buffer=buffers[i];src.loop=true;src.loopEnd=src.buffer.duration
      s.stems[k]=gain(k==='ambience'?filter:out.music,k==='ambience'||k==='melody'?1:0)
      src.connect(s.stems[k]);s.nodes.push(src)
      src.onended=()=>{
        src.onended=null
        src.disconnect();s.stems[k].disconnect()
        if(--left===0){loops.delete(s);s.nodes.length=0;filter.disconnect();Object.values(out).forEach(g=>g.disconnect())}
      }
      src.start(t,((offsetSeconds%src.buffer.duration)+src.buffer.duration)%src.buffer.duration)
      cache.delete(key)
    })
    setMode(mode,t)
    return true
  }
  function release(keys){
    for(const key of keys) cache.delete(key)
  }
  function leave(seconds=.25){
    ++serial
    if(scene)retire(scene,context.currentTime,seconds)
    scene=null
  }
  function play(event,id='',x=0,ticks=120){
    const key=({step:()=>variant('steps'+id),impact:()=>variant('impact'),strike:()=>variant('strike'),move:()=>'traversal/'+id,combat:()=>'combat/'+id,boss:()=>'attacks/'+id,warning:()=>ticks<24?'fx/shortWarning':'fx/warning0',shard:()=>scene.id+'/shard',recover:()=>scene.id+'/recover',story:()=>'story/'+id,super:()=>'fx/'+id+'Super0'})[event]?.()||'fx/'+event+'0'
    if(event==='death')duck(air,.4,-14,context.currentTime)
    return cue(key,{x,priority:event==='step'?0:event==='bell'||event==='story'?3:1})
  }
  const pause=()=>context.suspend(),resume=()=>context.resume()
  function onBlur(){if(context.state==='running')void pause()}
  if(autoFocus)window.addEventListener('blur',onBlur)
  function dispose(){
    closed=true;leave(.01);window.removeEventListener('blur',onBlur)
    for(const v of [...voices])v.stop()
    cache.clear();return context.close()
  }
  return {context,manifest,volumes,enter,leave,setMode,cue,play,warm,release,pause,resume,dispose,
    status:()=>({world:scene?.id,mode:scene?.mode,phase:scene?(Math.max(0,context.currentTime-scene.start)+scene.offset)%scene.nodes[0].buffer.duration:0,voices:voices.length,worlds:loops.size})}
}
