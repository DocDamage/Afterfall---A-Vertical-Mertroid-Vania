// Attach to AfterfallSound. Shares its clock, limiter and bus gains.
export async function createLiving(bank,root='/living/'){
 const manifest=await (await fetch(root+'index.json')).json()
 const ctx=bank.ctx
 const buffers=new Map()
 const read=path=>{
 if(!buffers.has(path))buffers.set(path,fetch(root+path).then(r=>{if(!r.ok)throw Error(path);return r.arrayBuffer()}).then(x=>ctx.decodeAudioData(x)))
 return buffers.get(path)
 }
 const audio=manifest.audio
 let current=[],ticket=0
 function stop(){
  ++ticket
  for(let {source,gain,key} of current){
   bank.fade(gain,0,.22);source.stop(ctx.currentTime+.25)
   source.onended=()=>{gain.disconnect();buffers.delete(key)}
  }
  current=[]
 }
 function mix(levels){current.forEach((v,j)=>bank.fade(v.gain,levels[j]*v.volume,60/v.bpm))}
 const filter=ctx.createBiquadFilter()
 filter.type='lowpass';filter.frequency.value=19000;filter.connect(bank.buses.silence)
 const delay=ctx.createDelay(1);delay.delayTime.value=.139
 let wet=ctx.createGain();wet.gain.value=0;filter.connect(delay);delay.connect(wet);wet.connect(bank.buses.silence)
 return {manifest,stop,mix,
 environment(underwater,hall){
 filter.frequency.setTargetAtTime(underwater?850:19000,ctx.currentTime,.09)
 bank.fade(wet,hall?.21:0,.25)
 },
 async play(id,levels=[1,1,1,1]){
 stop();const version=ticket,row=audio.music[id]
 const clips=await Promise.all(row.files.map(f=>read('audio/'+f)))
 if(version!==ticket)return
 const when=ctx.currentTime+.06
 current=clips.map((b,i)=>{
 let source=ctx.createBufferSource(),gain=ctx.createGain()
 source.buffer=b;source.loop=true;source.loopEnd=row.loopEnd/48000
 source.connect(gain);gain.gain.value=levels[i]*row.gain;gain.connect(filter);source.start(when)
 return {source,gain,key:'audio/'+row.files[i],volume:row.gain,bpm:row.bpm}
 })
 },
 async effect(id,pan=0){
 const row=audio.effects[id];if(!row)throw Error(id)
 const k='living.'+id,path=root+'audio/'+row.file
 bank.fx[k]={path,bus:'effects',caption:id,frames:row.frames}
 const clip=read('audio/'+row.file);bank.cache.set(path,clip)
 await clip
 return bank.effect(k,pan)
 },
 async rig(id,clips){
 const {loadRig}=await import('../view/animation.js')
 return loadRig(id,root,clips)
 }}
}
export function drawScene(g,im,w,h,clock,id,num,low=false){
 const z=Math.max(w/im.width,h/im.height),t=low?0:clock/120
 g.drawImage(im,(w-im.width*z)/2,(h-im.height*z)/2,im.width*z,im.height*z)
 g.save()
 if(id==='train'){
 for(let i=0;i<Math.min(9,num);i++){
 let x=w*(.157+.084*i),y=h*.43
 g.fillStyle='#141d2a';g.beginPath();g.ellipse(x,y,h*.018,h*.022,0,0,7);g.fill()
 g.fillRect(x-h*.026,y+h*.019,h*.053,h*.034)
 if(i===5){g.fillStyle='#bf4434';g.fillRect(x-h*.026,y+h*.013,h*.053,3)}
 }}
 if(id==='recursive')for(let i=1;i<=Math.min(3,num);i++){
 let r=h*.35**i
 g.save();g.beginPath();g.arc(w*.5,h*.5,r,0,7);g.clip()
 g.drawImage(im,w*.5-r*1.9,h*.5-r,r*3.8,r*2);g.restore()
 }
 if(id==='names')for(let i=0;i<num;i++){
 const x=w*(.15+.09*i),y=h*(.72+.06*Math.sin(i)),r=h*.018
 g.strokeStyle='#547653';g.lineWidth=4;g.beginPath();g.moveTo(x,y);g.lineTo(x,y-4*r);g.stroke()
 for(let j=0;j<6;j++){g.beginPath();g.fillStyle=['#ffc37c','#ebabc9','#f5e3bd'][i%3];g.arc(x+r*Math.cos(j),y-4*r+r*Math.sin(j),.7*r,0,7);g.fill()}
 }
 let count=id==='descent'?num:id==='letters'?96:id==='sunrise'?42:0
 for(let i=0;i<count;i++){
 let x=w*(.5+.43*Math.sin(i*4.9+t*.31)),y=h*((i*.67+t*.12)%1)
 g.fillStyle='#fff3c9';g.save();g.translate(x,y);g.rotate(Math.sin(t+i))
 if(id==='letters'){g.fillRect(-8,-5,16,10);g.fillStyle='#b24432';g.fillRect(-2,-2,4,4)}
 else {for(let d of [-1,1]){g.beginPath();g.ellipse(4*d,0,2+2*Math.abs(Math.sin(t*5+i)),6,d*.68,0,7);g.fill()}}
 g.restore()
 }
 g.restore()
}
export function drawTitle(g,img,w,h,stage,tick,sprite){
 drawScene(g,img,w,h,tick,'bridge',0)
 if(stage>=1)sprite('bell',.78,.32)
 if(stage>=2)sprite('train',.66,.61)
 if(stage>=3)for(let n=0;n<3;n++)sprite('wave',.36+.07*n,.56)
 if(stage>=4)sprite('home',.5+.23*Math.cos(tick/270),.4+.07*Math.sin(tick/180))
 if(stage>=5)for(let n=0;n<9;n++)sprite('lamp',.52+.041*n,.55)
 if(stage>=6)for(let n=0;n<17;n++)sprite('firefly',.5+.39*Math.sin(n*4+tick/540),.16+.08*Math.sin(n))
 if(stage>=7)sprite('sit',.48,.55)
 if(stage>=8){const r=h*.47;g.save();g.fillStyle='#09122a';g.beginPath();g.rect(0,0,w,h);g.arc(w/2,h/2,r,0,7);g.fill('evenodd');g.restore()}
}
