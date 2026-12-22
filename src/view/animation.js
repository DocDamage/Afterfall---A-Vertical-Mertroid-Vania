// Coordinates are screen pixels. clip time is in 120 Hz action ticks.
export function frameIndex(clip,age,ticks=clip.ticks){
 age=Math.max(0,age)
 if(ticks){
  let from=0
  for(let i=0;i<ticks.length;i++){
   const n=clip.phases[i]
   if(age<ticks[i])return from+Math.floor(n*age/ticks[i])
   age-=ticks[i];from+=n
  }
  return clip.frames.length-1
 }
 const f=Math.floor(clip.fps*age/120)
 return clip.loop?f%clip.frames.length:Math.min(clip.frames.length-1,f)
}
export async function loadRig(id,root='/afterfall/',only=null){
 const dir=root+'motion/'+id+'/'
 const res=await fetch(dir+'rig.json');if(!res.ok)throw Error(id)
 const rig=await res.json(),pages=[]
 let needed=new Set((only||Object.keys(rig.clips)).flatMap(k=>rig.clips[k].frames.map(f=>rig.frames[f].page)))
 await Promise.all([...needed].map(async i=>{
  const im=new Image;im.src=dir+rig.pages[i];await im.decode();pages[i]=im
 }))
 return {
  id,rig,pages,
  sample(clip,time,ticks){
   const c=rig.clips[clip],i=frameIndex(c,time,ticks),f=rig.frames[c.frames[i]]
   if(!pages[f.page])throw Error(id+' unprepared clip '+clip)
   return {f,i}
  },
  draw(g,clip,age,x,y,scale=1,sign=1,ticks,attach=null){
   const {f,i}=this.sample(clip,age,ticks),[u,v,w,h]=f.rect
   const [px,py]=attach?f.sockets[attach]:f.pivot
   const size=w*scale/rig.pixelsPerUnit
   g.save();g.translate(x,y);g.scale(sign,1)
   g.drawImage(pages[f.page],u,v,w,h,-px*size,-py*size,size,size);g.restore()
   const sockets={}
   for(let [k,[a,b]] of Object.entries(f.sockets))sockets[k]=[x+sign*size*(a-px),y+size*(b-py)]
   return {sockets,i}
  }
 }
}
export function drawCourier(g,body,form,clip,age,x,y,s=1,dir=1,ticks,clock=age){
 const {f}=body.sample(clip,age,ticks)
 const position=k=>[x+(f.sockets[k][0]-f.pivot[0])*dir*f.rect[2]*s/body.rig.pixelsPerUnit,y+(f.sockets[k][1]-f.pivot[1])*f.rect[3]*s/body.rig.pixelsPerUnit]
 let shoulder=position('scarf'),head=position('head'),hip=position('hip')
 if(form)form.draw(g,'mantle',clock,...shoulder,s,dir,null,'attach')
 const draw=body.draw(g,clip,age,x,y,s,dir,ticks)
 if(form){
  form.draw(g,'torso',clock,(hip[0]+shoulder[0])/2,(hip[1]+shoulder[1])/2,s,dir,null,'attach')
  form.draw(g,'head',clock,...head,s,dir,null,'attach')
 }
 return draw
}
export class Cloth {
 constructor(n,length,color){this.n=n;this.len=length;this.color=color;this.nodes=[];this.acc=0}
 reset(x,y,dir=1){
  this.nodes=Array.from({length:this.n+1},(_,i)=>{let a=x-dir*i*this.len,b=y+Math.sin(i*.5)*this.len;return [a,b,a,b]})
 }
 update(dt,x,y,dir=1,wall=(a,b)=>[a,b],low=false){
  if(!this.nodes.length||low||dt>.2||Math.hypot(this.nodes[0][0]-x,this.nodes[0][1]-y)>this.n*this.len*2)this.reset(x,y,dir)
  if(low)return
  this.acc+=dt*60
  while(this.acc>=1){
   this.acc--
   this.nodes[0]=[x,y,x,y]
   for(let p of this.nodes.slice(1)){
    let [a,b,c,d]=p;p[2]=a;p[3]=b;p[0]+=(a-c)*.88-dir*.25;p[1]+=(b-d)*.88+.19
   }
   for(let it=0;it<2;it++)for(let i=1;i<=this.n;i++){
    let p=this.nodes[i-1],q=this.nodes[i],a=q[0]-p[0],b=q[1]-p[1],u=1-this.len/(Math.hypot(a,b)||1)
    if(i>1){p[0]+=a*u*.5;p[1]+=b*u*.5}
    const v=i===1?u:u*.5
    ;[q[0],q[1]]=wall(q[0]-a*v,q[1]-b*v)
   }
  }
 }
 draw(g,width){
  g.save();g.strokeStyle=this.color;g.lineCap='round'
  for(let i=1;i<=this.n;i++){
   const p=this.nodes[i-1],q=this.nodes[i]
   g.lineWidth=width*(1-.76*i/this.n);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()
  }g.restore()
 }
}
export function secondary(scale=1){return [new Cloth(3,4*scale,'#613827'),new Cloth(6,9*scale,'#ba3e2e'),new Cloth(4,6*scale,'#33415d')]}
export function backdrop(g,image,w,h,offset=0){
 const ratio=image.width/image.height
 const zoom=Math.max(h/image.height,Math.min(w/h,1.78)*h/image.width)
 const width=image.width*zoom,height=image.height*zoom
 const x=(w-width)/2+offset*.12,y=(h-height)/2
 for(let i=-1;i<=1;i++){
  g.save();g.translate(x+(i===0?0:i===1?2*width:0),y);g.scale(i===0?1:-1,1)
  g.drawImage(image,0,0,width+.5,height);g.restore()
 }
}
export function layers(g,[mid,near],w,h,offset,time,low=false){
 const v=low?0:Math.sin(time*1.4)
 for(let [i,im] of [mid,near].entries()){
  if(!im)continue
  let s=Math.min(w*(i?.26:.34)/im.width,h*.8/im.height),a=im.width*s,b=im.height*s
  g.save();g.globalAlpha=i?.18:.86
  g.translate((i?w-a:0)+offset*(i?.8:.35),h-b+v*2)
  g.drawImage(im,0,0,a,b);g.restore()
 }
}
export function shadow(g,x,y,width,heightAbove){
 g.save();g.globalAlpha=.56*Math.max(0,1-heightAbove/6);g.fillStyle='#101322'
 g.beginPath();g.ellipse(x,y,width*.55,width*.1,0,0,Math.PI*2);g.fill();g.restore()
}
export function reflection(g,y,w,h,paint){
 g.save();g.beginPath();g.rect(0,y,w,h);g.clip();g.translate(0,2*y);g.scale(1,-1);g.globalAlpha=.3;paint();g.restore()
}
export class Surface {
 constructor(state={marks:[],broken:[],footprints:[],ripples:[]}){this.state=state}
 impact(id,x,y,broken=false){
  this.state.marks.push({x,y});this.state.marks=this.state.marks.slice(-16)
  if(broken&&!this.state.broken.includes(id))this.state.broken.push(id)
 }
 touch(x,tick,water=false){this.state[water?'ripples':'footprints'].push({x,tick})}
 draw(g,x,y,w,unit,tick,start,color='#ddd8c3'){
  const a=this.state
  g.save();g.fillStyle=color
  a.footprints=a.footprints.filter(f=>tick-f.tick<3600)
  for(let i=0;i<w;i+=2){
   let age=tick-start
   for(let f of a.footprints)if(Math.abs(f.x-(x+i))<unit*.3)age=Math.min(age,tick-f.tick)
   g.fillRect(x+i,y,2,-Math.max(0,Math.min(3,age/1200)))
  }
  a.ripples=a.ripples.filter(f=>tick-f.tick<48)
  g.strokeStyle='#cefaff'
  for(let f of a.ripples){
   let t=(tick-f.tick)/48;g.globalAlpha=1-t;g.beginPath();g.ellipse(f.x,y,2*unit*t,unit*t*.35,0,0,Math.PI*2);g.stroke()
  }
  g.globalAlpha=.65;g.strokeStyle='#281b29'
  for(let f of a.marks){g.beginPath();g.moveTo(f.x-6,f.y-4);g.lineTo(f.x,f.y+3);g.lineTo(f.x+5,f.y-1);g.stroke()}
  g.restore()
 }
}
export function bend(distance,ticksSinceTouch){return Math.sign(distance)*Math.PI/10*Math.max(0,1-ticksSinceTouch/60)}
