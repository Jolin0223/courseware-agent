import { brands,brandById } from '../../data/videoCourseware/brandVoices';
import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Play, Square, Search, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { demoVoiceOptions } from '../../data/augustDemoData';
import { videoVoices, videoVoiceCategories } from '../../data/videoCourseware/voiceCatalog';
import type { VideoVoice, VoiceLanguage, VoiceCategory } from '../../data/videoCourseware/voiceCatalog';
import './videoVoicePicker.css';

export interface VoiceApplyMeta { scope: 'one' | 'all' }
type Props = {
  selectedVoice?: string; assetName: string; disabled?: boolean; speakerName?: string;
  totalLineCount?: number; isPublished?: boolean; triggerLabel?: string; defaultOpen?: boolean;
  context?: 'role'|'temporary'|'line'; preferredLanguage?: VoiceLanguage; character?: boolean;
  onRegenerate: (voice: VideoVoice, meta?: VoiceApplyMeta) => void;
};
export function sampleFor(id?: string) {
  const match = demoVoiceOptions.find(v=>v.id===id)?.platformVoiceId || id;
  return brandById(match)?.preview||videoVoices.find(v => v.id === match)?.preview;
}
export default function VideoVoicePicker({
 selectedVoice,assetName,disabled,speakerName,totalLineCount=1,isPublished=false,triggerLabel='更换声音',
 defaultOpen=false,context='line',preferredLanguage,character=false,onRegenerate
}:Props){
 const name=speakerName || assetName;
 const id=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 const box=useRef<HTMLDivElement>(null);
 const player=useRef<HTMLAudioElement|null>(null);
 const [open,setOpen]=useState(defaultOpen);
 const [general,setGeneral]=useState(false);
 const [filters,setFilters]=useState(['','','','']);
 const [subject,series,gender,age]=filters;
 function resetFilters(){clear();setFilters(['','','','']);setQuery('')}
 function filterRow(title:string,i:number,values:string[]){
  return <div className="brand-filter" key={title}><b>{title}</b>{['',...values].map(v=><button key={v} type="button" aria-pressed={filters[i]===v} onClick={()=>{clear();setFilters(filters.map((old,j)=>j===i?v:i===0&&j===1?'':old))}}>{v||'全部'}</button>)}</div>;
 }
 const [language,setLanguage]=useState<VoiceLanguage>('zh-CN');
 const [category,setCategory]=useState<VoiceCategory|'all'>('all');
 const [query,setQuery]=useState('');
 const [choice,setChoice]=useState('');
 const [playing,setPlaying]=useState('');
 const [hint,setHint]=useState('');
 const [scope,setScope]=useState<'one'|'all'>('one');
 const provider=demoVoiceOptions.find(v=>v.id===selectedVoice)?.platformVoiceId || selectedVoice;
 const current=brandById(provider)||videoVoices.find(v=>v.id===provider);
 const lang=current?.language || preferredLanguage || 'zh-CN';
 const word=query.trim().toLowerCase().replace(/\s+/g,'');
 const matches=(v:VideoVoice)=>!word||(v.name+v.description).toLowerCase().replace(/\s+/g,'').includes(word);
 const score=(v:typeof brands[number])=>v.id===provider?10:v.language!==lang?0:v.series&&v.series===brandById(provider)?.series?5:v.subject===brandById(provider)?.subject?4:character&&v.age==='儿童'?3:2;
 const rows:VideoVoice[]=general?videoVoices.filter(v=>v.language===language && (category==='all'||v.category===category)&&matches(v)):
 brands.filter(v=>(!subject||v.subject===subject)&&(!series||v.series===series)&&(!gender||v.gender===gender)&&(!age||v.age===age)&&matches(v)).sort((a,b)=>score(b)-score(a));
 const selected=rows.find(v=>v.id===choice);
 function stop(){
   const a=player.current;player.current=null;
   if(a){a.onended=null;a.onerror=null;a.pause()}
   setPlaying('');setHint('');
 }
 function close(){stop();setOpen(false);trigger.current?.focus()}
 function clear(){stop();setChoice('')}
 function show(){window.dispatchEvent(new Event('courseware-voice-picker-open'));clear();setLanguage(lang);setGeneral(false);resetFilters();setCategory('all');setQuery('');setScope('one');setOpen(true)}
 function play(v:VideoVoice){
   const same=playing===v.id;stop();if(same)return;
   if(!v.preview){setHint('该声音暂时没有样音。');return}
   const a=new Audio(v.preview);player.current=a;
   setPlaying(v.id);
   const fail=()=>{if(player.current===a){stop();setHint('试听未能播放，请重试。')}};
   a.onended=()=>{if(player.current===a)stop()};a.onerror=fail;
   void a.play().catch(fail);
 }
 useEffect(()=>()=>{player.current?.pause()},[]);
 useEffect(()=>{
   if(!open)return;
   const key=(e:KeyboardEvent)=>{
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
     if(e.key==='Tab'&&box.current){
       const nodes=box.current.querySelectorAll<HTMLElement>('button:not(:disabled),input');
       if(document.activeElement===nodes[e.shiftKey?0:nodes.length-1]){e.preventDefault();nodes[e.shiftKey?nodes.length-1:0]?.focus()}
     }
   };
   box.current?.focus();
   window.addEventListener('keydown',key,true);
   return ()=>window.removeEventListener('keydown',key,true);
 },[open]);
 return <>
 <button ref={trigger} className="vvp-trigger" type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} disabled={disabled} onClick={show}>{triggerLabel}<ChevronDown size={13}/></button>
 {open&&createPortal(<div className="vvp-shade" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="vvp-dropdown vvp-clean" role="dialog" aria-modal="true" tabIndex={-1} aria-label={'为'+name+'选择声音'} ref={box} id={id}>
 <div className="vvp-title"><strong>{context==='temporary'?'为'+name+'更换配音':'为'+name+'选择声音'}</strong><button type="button" className="vvp-close" aria-label="关闭声音选择" onClick={close}><X size={17}/></button></div>
 <p className="vvp-desc">当前使用「{current?.name||name}」{context==='line'?'':'，更换只影响本节课'}</p>
 <div className="vvp-head"><div className="vvp-tabs">{[false,true].map(t=><button type="button" key={String(t)} className={general===t?'selected':''} aria-pressed={general===t} onClick={()=>{resetFilters();setGeneral(t);setLanguage(lang);setCategory('all')}}>{t?'通用声音':'品牌角色声音库'}</button>)}</div>
 <label className="vvp-search"><Search size={15}/><input aria-label="搜索声音" placeholder={general?'搜索名称或用途':'搜索角色或名字'} value={query} onChange={e=>{clear();setQuery(e.target.value)}}/></label></div>
 {!general&&<div className="brand-filters">
 {filterRow('学科',0,['双语','博文','脑力'])}
 {subject==='双语'&&filterRow('体系',1,['PW','PU','校内'])}
 {filterRow('性别',2,['男','女'])}
 {filterRow('年龄',3,['成人','儿童'])}
 <div className="brand-summary"><span>{rows.length} 个声音 · {rows.some(v=>v.preview)?'本机试听原音':'线上演示不提供品牌录音'}</span><button type="button" onClick={resetFilters}>重置筛选</button></div></div>}
 {general&&<div className="vvp-categories">
 {(['zh-CN','en-GB'] as const).map(k=><button type="button" key={k} className={language===k?'selected':''} onClick={()=>{clear();setLanguage(k);setCategory('all');setQuery('')}}>{k==='en-GB'?'英语':'普通话'}</button>)}<i/>
 {([{id:'all',name:'不限'} as const,...videoVoiceCategories]).map(c=><button type="button" key={c.id} className={category===c.id?'selected':''} onClick={()=>{clear();setCategory(c.id)}}>{c.name}</button>)}
 </div>}
 <div className="vvp-list" key={[...filters,query,String(general)].join("/")}>
 {rows.map(v=><div key={v.id} className={'vvp-option '+(choice===v.id?'selected':'')}>
 {v.preview?<button type="button" className={'vvp-play '+(playing===v.id?'is-playing':'')} aria-label={(playing===v.id?'停止':'试听')+v.name} onClick={()=>play(v)}>{playing===v.id?<Square size={13} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}</button>:<span className="brand-letter">{v.name.slice(0,1)}</span>}
 <button type="button" className="vvp-pick" onClick={()=>{stop();setChoice(v.id)}} aria-pressed={choice===v.id}><span className="vvp-copy"><strong>{v.name}{v.id===current?.id&&<em>当前</em>}</strong><small>{v.description}</small></span>{choice===v.id&&<Check className="vvp-check-icon" size={18}/>}</button>
 </div>)}
 {!rows.length&&<p className="vvp-empty">没有匹配的声音，试试换个关键词或取消分类。</p>}
 </div>
 {hint&&<div role="status" className="vvp-sample-hint">{hint}</div>}
 {context==='line'&&totalLineCount>1&&<div className="vvp-range">
 <label><input name={id} type="radio" checked={scope==='one'} onChange={()=>setScope('one')}/> 仅这一句</label>
 <label><input name={id} type="radio" checked={scope==='all'} onChange={()=>setScope('all')}/> {name}全部 {totalLineCount} 句</label></div>}
 {isPublished&&context==='line'&&<div className="vvp-sample-hint">若声音已在视频中，采用后需要重做关联镜头，画面可能变化。</div>}
 <div className="vvp-v2-foot"><small>{selected?'已选 · '+selected.name:'点击名称选择，确认后生效'}</small><button type="button" className="vvp-gen-btn" disabled={!selected} onClick={()=>{if(selected){close();onRegenerate(selected,{scope:context==='line'?scope:'all'})}}}>{context==='line'?'生成试听':'确认更换'}</button></div>
 </div></div>,document.body)}
 </>;
}
