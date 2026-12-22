import {D,type Progress} from './rules.ts'
export interface Revision {id:string;profile:string;ancestors:string[];valid:boolean}
export function resolve(local:Revision,remote:Revision){
 if(!local.valid&&!remote.valid)return 'recover'
 if(!local.valid)return 'remote'
 if(!remote.valid)return 'local'
 if(local.profile!==remote.profile)return 'split'
 if(local.id===remote.id)return 'same'
 const l=local.ancestors.includes(remote.id),r=remote.ancestors.includes(local.id)
 return l===r?'split':l?'local':'remote'
}
export function journal(p:Progress){
 const items=[
 ...D.branches.map(b=>[b.name,p.letters.includes(b.id)] as const),
 ...D.weapons.map(w=>[w.name,p.unlocked.includes(w.id)] as const),
 ...D.forms.map(f=>[f.name,p.forms.includes(f.id)] as const),
 ...D.quantum.map(q=>[q.name,p.seen.includes(q.id)] as const),
 ...D.bosses.map(b=>[b.name,p.seals.includes(b.id)] as const),
 ...D.events.map(e=>[e.reward,p.cosmetics.includes(e.id)] as const),
 ...['letter','chorus','rest'].map(k=>[k,p.endings.includes(k)] as const)]
 const n=items.filter(v=>v[1]).length
 return {earned:n,total:items.length,percent:Math.floor(n*100/items.length),missing:items.filter(v=>!v[1]).map(v=>v[0])}
}
export function achievements(p:Progress){
 const flags=[p.letters.length>0,p.letters.length===9,p.seals.length===8,p.forms.length===7,
 D.weapons.every(w=>p.unlocked.includes(w.id)),p.bestStyle>=2200,
 D.quantum.every(w=>p.seen.includes(w.id)),D.events.every(e=>p.cosmetics.includes(e.id)),
 p.endings.includes('rest'),journal(p).percent===100]
 const keys=['post','station','seals','forms','armory','style','observer','omens','rest','archive']
 const fresh=keys.filter((k,i)=>flags[i]&&!p.trophies.includes(k))
 p.trophies.push(...fresh)
 return fresh
}
