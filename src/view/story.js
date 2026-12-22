// Screen-space anchors hand fitted in review/Mouths.jpg. Portrait crop is 180 by 216 logical units.
const lips=[
 [118,90,120,92,120,85],[115,104,114,106,114,101],[115,96,116,99,115,94],
 [116,87,117,88,119,83],[106,90,106,94,106,85],[112,87,113,88,112,84],
 [114,94,114,95,114,91],[113,95,114,96,113,91],[124,93,124,93,121,91]]
export const cast=['bellspring','balcony','kitchen','mint','ferry','ash','root','glass','lake']
export function portrait(g,img,key,mood,left,top,width,height,tick,talking,mirror=false){
 const i=cast.indexOf(key),index=['neutral','doubt','relief'].indexOf(mood)
 if(i<0||index<0)throw Error('unknown portrait')
 const [x,y]=lips[i].slice(index*2)
 const open=talking&&[1,0,1,1,0,1,0,0][Math.floor(tick/10)%8]
 g.save();g.translate(left+width*(mirror?1:0),top)
 g.scale((mirror?-1:1)*width/180,height/216)
 g.drawImage(img,0,0,180,216)
 if(index===1?!open:open){
  g.translate(x,y);g.rotate(-.13)
  g.beginPath();g.ellipse(0,0,5.9,index===1?4.9:3.05,0,0,Math.PI*2)
  g.fillStyle=index===1?['#eeae79','#dc9967','#d49567','#bc7954','#bd805c','#914f36','#ecb584','#ebac82','#eaac78'][i]:'#532329'
  g.fill()
  g.beginPath();g.moveTo(-5,0);g.quadraticCurveTo(0,index===2?2:-1,4,-.3)
  g.strokeStyle=index===1?'#703c32':'#ffddbb';g.lineWidth=.95;g.stroke()
 }
 g.restore()
}
export function cinemaSequence(choices,ending){
 if(!ending)return ['seal','open','moth']
 if(!['rest','letter','chorus'].includes(ending))throw Error('unknown ending')
 return [...cast.filter(k=>choices[k]===0||choices[k]===1).map(k=>k+'.'+choices[k]),ending]
}
export function panelAt(book,sequence,age){
 for(let id of sequence){
  const p=book[id]
  if(age<p.ticks)return {id,...p,elapsed:age,progress:age/p.ticks}
  age-=p.ticks
 }
 return null
}
export function illustrate(g,card,im,w,h,clock,low=false){
 const ease=t=>t*t*(3-2*t),u=ease(Math.min(1,card.elapsed/36))
 let zoom=low?1:1+(card.id==='rest'?.21:.045)*card.progress
 let z=zoom*Math.min(w/im.width,h/im.height)
 g.save();g.fillStyle='#0b1523';g.fillRect(0,0,w,h);g.globalAlpha=low?1:.34+.66*u
 g.drawImage(im,(w-z*im.width)/2,(h-z*im.height)/2,z*im.width,z*im.height)
 if(card.id==='chorus')for(let i=0;i<9;i++){
  const x=w*(.16+.085*i),y=h*(.38+.05*Math.sin(i))
  if(card.elapsed<i*33)continue
  const a=g.createRadialGradient(x,y,0,x,y,h*.063);a.addColorStop(0,'#ffe395bf');a.addColorStop(1,'#ffb33600')
  g.fillStyle=a;g.fillRect(x-h*.07,y-h*.07,h*.14,h*.14)
 }
 if(!low&&card.id==='moth')for(let k=0;k<17;k++){
  g.fillStyle='#fddda8';g.beginPath();g.arc(w*(.5+.19*Math.sin(k*2+clock*.02)),h*(.53+.17*Math.cos(k*3+clock*.01)),1+k%3,0,Math.PI*2);g.fill()
 }
 g.restore()
}
export function dialogue(g,actors,width,height,tick){
 for(let [i,actor] of actors.entries()){
 const h=height*.82,w=h*actor.img.width/actor.img.height
 const ease=Math.min(tick/36,1)
 const x=width*(i?2/3:1/3)-w*.5+(i?1:-1)*width*.09*(1-ease)**2
 portrait(g,actor.img,actor.id,actor.mood,x,height-h,w,h,tick,actor.talking,!!i)
 }
}
