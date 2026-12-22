import rows from './brandCatalog.json';
import type { VideoVoice } from './voiceCatalog';
import type { Speaker } from './model';

// Review labels only. Production resolves the approved role, version and audio on the server.
export interface BrandVoice extends VideoVoice {
 subject:string; series:string; gender:string; age:string; count:number;
}
const local=location.hostname==='127.0.0.1' && document.querySelector('meta[name="local-voice-review"]');
export const brands:BrandVoice[]=[];
rows.forEach(([name,subject,series,gender,age],i)=>{
 const prior=brands.find(v=>v.subject===subject&&v.series===series&&v.name===name);
 if(prior){prior.count++;return}
 brands.push({id:'brand-'+name,name,subject,series,gender,age,count:1,
  language:series?'en-GB':'zh-CN',category:age==='儿童'?'child':gender==='男'?'male':'female',
  description:[subject,series,gender==='待核'?'':gender+'声',age==='待核'?'':age,series?'英语':'普通话'].filter(Boolean).join(' · '),
  preview:local?'/local-brand/'+(i+1):undefined});
});
export const brandById=(id?:string)=>brands.find(v=>v.id===id);
export const brandByName=(name:string)=>brands.find(v=>v.name===name);
export function namedBrands(text:string){
 const input=text.toLowerCase().replace(/\b(mrs?|su)\.?\s+(friendly|lin)\b/g,'$1$2').replace(/([a-z])\s+(?=[a-z])/g,'$1|').replace(/\s+/g,'');
 const found:{pos:number;voice:BrandVoice}[]=[];
 let mask=input;
 const names=brands.filter(v=>!['小象布布','小鹿东东'].includes(v.name)).sort((a,b)=>b.name.length-a.name.length);
 for(const voice of names){
  const key=voice.name.toLowerCase().replace(/\s+/g,'');
  let from=0;
  while(from<mask.length){
   const pos=mask.indexOf(key,from);
   if(pos<0)break;
   from=pos+key.length;
   const before=input.slice(0,pos),after=input.slice(from);
   if(/^[a-z]/.test(key)&&(/[a-z]$/.test(before)&&!/(?:pw|pu)$/.test(before)||/^[a-z]/.test(after)))continue;
   mask=mask.slice(0,pos)+'#'.repeat(key.length)+mask.slice(from);
   if(/(?:不用|不要用|不要|不选|移除|排除|别用|不使用|去掉|删除|不要让|不让|不需要|除了|不使用角色)$/.test(before)||/^(?:不说话|只出镜|不发声|没有台词|无台词|只出现|不配音)/.test(after))continue;
   if(voice.name==='天天'&&/^(?:都|学习|向上|练习|读书)/.test(after))continue;
   if(['小女孩','阿姨','大叔','可爱小男孩'].includes(voice.name)&&!/(英语|双语|校内|英文|指定音色)/.test(text))continue;
   if(!found.some(f=>f.voice===voice))found.push({pos,voice});
  }
 }
 return found.sort((a,b)=>a.pos-b.pos).map(f=>f.voice);
}
export function assignBrands(speakers:Speaker[],request:string,english:boolean){
 const named=namedBrands(request);
 const englishLesson=english||/双语|英语|英文|\b(?:pu|pw)\d*\b/i.test(request)||named.some(v=>v.series);
 const subject=englishLesson?'双语':/脑力|思维|数学/.test(request)?'脑力':'博文';
 const series=/\bpw\d*\b/i.test(request)?'PW':/\bpu\d*\b/i.test(request)?'PU':/校内/.test(request)?'校内':'';
 const bind=(s:Speaker,v:BrandVoice)=>Object.assign(s,{voiceId:v.id,voiceName:v.name,voiceLanguage:v.language});
 const narrator=speakers.find(s=>s.role==='narrator');
 const narration=named.find(v=>v.name.includes('旁白')||request.toLowerCase().includes(v.name.toLowerCase()+'做旁白'));
 if(narrator&&narration)bind(narrator,narration);
 const cast=named.filter(v=>v!==narration);
 if(!/只有旁白|不要角色|不需要角色/.test(request)){
  const slot=speakers.find(s=>s.role==='character'&&!s.ipRoleId);
  cast.forEach((voice,i)=>{
   const s:Speaker=(!i&&slot)||{id:'cast-'+i,role:'character',name:voice.name,voiceName:''};
   s.name=voice.name;bind(s,voice);
   if(s!==slot)speakers.push(s);
  });
 }
 for(const s of speakers){
  if(s.ipRoleId||s.voiceId)continue;
  const narr=s.role==='narrator';
  const gender=/女声|女孩|女童|女老师/.test(request)?'女':/男声|男孩|男童|男老师/.test(request)?'男':'';
  const age=narr||/成人|成年/.test(request)?'成人':/儿童|童声|男孩|女孩|小朋友/.test(request)?'儿童':'';
  const matched=brands.filter(v=>v.subject===subject&&(!series||series===v.series)&&(!age||v.age===age)&&(!gender||v.gender===gender)
   && !named.includes(v)&&!['小象布布','小鹿东东'].includes(v.name)&&!request.toLowerCase().includes(v.name.toLowerCase()));
  const v=narr?matched.find(v=>v.name.includes('旁白')):matched.find(v=>!v.name.includes('旁白'));
  if(v)bind(s,v);
 }
}
