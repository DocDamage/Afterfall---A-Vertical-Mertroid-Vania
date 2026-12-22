export type Mode='explore'|'combat'|'boss'|'rest'|'win'
export type Bus='music'|'ambience'|'ui'|'warning'|'impact'|'bell'|'movement'
export type Settings={master:number;music:number;effects:number;ambience:number;mute:boolean}
export type CueOptions={x?:number;at?:number;volume?:number;bus?:Bus;rate?:number;tag?:string;priority?:number}
export type World={name:string;id:string;bpm:number;title:string;stems:string[];loopFrames:number;score:string;album:string}
export interface Voice {stop():void}
export interface VerticalAudio {
 context:AudioContext
 manifest:{schema:number;sampleRate:number;levels:Record<Bus,number>;worlds:Record<string,World>;cues:Record<string,{label:string;bus:Bus;frames:number;caption?:string}>}
 volumes(settings:Partial<Settings>):void
 enter(id:string,mode?:Mode,offsetSeconds?:number):Promise<boolean>
 setMode(mode?:Mode,at?:number):void
 leave(seconds?:number):void
 warm(keys:string[]):Promise<AudioBuffer[]>
 release(keys:string[]):void
 cue(key:string,options?:CueOptions):Promise<Voice|undefined>
 play(event:string,id?:string,x?:number,ticks?:number):Promise<Voice|undefined>
 pause():Promise<void>
 resume():Promise<void>
 dispose():Promise<void>
 status():{world?:string;mode?:Mode;phase:number;voices:number;worlds:number}
}
export function createAudio(base?:string,options?:{caption?:(event:{key:string;text:string;x:number;when:number})=>void;autoFocus?:boolean}):Promise<VerticalAudio>
