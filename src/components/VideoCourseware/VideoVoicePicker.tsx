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
  return videoVoices.find(v => v.id === match)?.preview;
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
 const [all,setAll]=useState(false);
 const [language,setLanguage]=useState<VoiceLanguage>('zh-CN');
 const [category,setCategory]=useState<VoiceCategory|'all'>('all');
 const [query,setQuery]=useState('');
 const [choice,setChoice]=useState('');
 const [playing,setPlaying]=useState('');
 const [hint,setHint]=useState('');
 const [scope,setScope]=useState<'one'|'all'>('one');
 const provider=demoVoiceOptions.find(v=>v.id===selectedVoice)?.platformVoiceId || selectedVoice;
 const current=videoVoices.find(v=>v.id===provider);
 const lang=current?.language || preferredLanguage || 'zh-CN';
 const type=current?.category || (character || context==='temporary'?'child':'female');
 const candidates=videoVoices.filter(v=>v.language===lang);
 const top=[...candidates.filter(v=>v.id===provider),...candidates.filter(v=>v.id!==provider && v.category===type),...candidates.filter(v=>v.id!==provider && v.category!==type)].slice(0,3);
 const word=query.trim().toLowerCase();
 const rows=all?videoVoices.filter(v=>v.language===language && (category==='all'||v.category===category) && (!word||(v.name+' '+v.description).toLowerCase().includes(word))):top;
 const selected=rows.find(v=>v.id===choice);
 function stop(){
   const a=player.current;player.current=null;
   if(a){a.onended=null;a.onerror=null;a.pause()}
   setPlaying('');setHint('');
 }
 function close(){stop();setOpen(false);trigger.current?.focus()}
 function clear(){stop();setChoice('')}
 function show(){window.dispatchEvent(new Event('courseware-voice-picker-open'));clear();setLanguage(lang);setAll(false);setCategory('all');setQuery('');setScope('one');setOpen(true)}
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
 <div className="vvp-title"><strong>{context==='temporary'?name+' · 本课临时声音':'为'+name+'选择声音'}</strong><button type="button" className="vvp-close" aria-label="关闭声音选择" onClick={close}><X size={17}/></button></div>
 <p className="vvp-desc">{context==='temporary'?'官方声音暂不可用。选定后只用于本课，不改变角色的默认声音。':'先听一段示例，试听不会改动课件。'}</p>
 <div className="vvp-head"><div className="vvp-tabs">{[false,true].map(t=><button type="button" key={String(t)} className={all===t?'selected':''} aria-pressed={all===t} onClick={()=>{clear();setAll(t);setLanguage(lang);setCategory('all');setQuery('')}}>{t?'全部声音':'推荐'}</button>)}</div>
 {all?<label className="vvp-search"><Search size={15}/><input aria-label="搜索声音" placeholder="搜索名称或用途" value={query} onChange={e=>{clear();setQuery(e.target.value)}}/></label>:<small>{lang==='en-GB'?'英语':'普通话'} · {rows.length} 个推荐</small>}</div>
 {all&&<div className="vvp-categories">
 {(['zh-CN','en-GB'] as const).map(k=><button type="button" key={k} className={language===k?'selected':''} onClick={()=>{clear();setLanguage(k);setCategory('all');setQuery('')}}>{k==='en-GB'?'英语':'普通话'}</button>)}<i/>
 {([{id:'all',name:'不限'} as const,...videoVoiceCategories]).map(c=><button type="button" key={c.id} className={category===c.id?'selected':''} onClick={()=>{clear();setCategory(c.id)}}>{c.name}</button>)}
 </div>}
 <div className="vvp-list">
 {rows.map(v=><div key={v.id} className={'vvp-option '+(choice===v.id?'selected':'')}>
 <button type="button" className={'vvp-play '+(playing===v.id?'is-playing':'')} aria-label={(playing===v.id?'停止':'试听')+v.name} onClick={()=>play(v)}>{playing===v.id?<Square size={13} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}</button>
 <button type="button" className="vvp-pick" onClick={()=>setChoice(v.id)} aria-pressed={choice===v.id}><span className="vvp-copy"><strong>{v.name}{v.id===current?.id&&<em>当前</em>}</strong><small>{v.description}</small></span>{choice===v.id&&<Check className="vvp-check-icon" size={18}/>}</button>
 </div>)}
 {!rows.length&&<p className="vvp-empty">没有匹配的声音，试试换个关键词或取消分类。</p>}
 </div>
 {hint&&<div role="status" className="vvp-sample-hint">{hint}</div>}
 {context==='line'&&totalLineCount>1&&<div className="vvp-range">
 <label><input name={id} type="radio" checked={scope==='one'} onChange={()=>setScope('one')}/> 仅这一句</label>
 <label><input name={id} type="radio" checked={scope==='all'} onChange={()=>setScope('all')}/> {name}全部 {totalLineCount} 句</label></div>}
 {isPublished&&context==='line'&&<div className="vvp-sample-hint">若声音已在视频中，采用后需要重做关联镜头，画面可能变化。</div>}
 <div className="vvp-v2-foot"><small>{selected?'已选 · '+selected.name:'点击播放试听，点击名称选择'}</small><button type="button" className="vvp-gen-btn" disabled={!selected} onClick={()=>{if(selected){close();onRegenerate(selected,{scope:context==='line'?scope:'all'})}}}>{context==='line'?'生成试听':context==='temporary'?'仅本课使用':'确认更换'}</button></div>
 </div></div>,document.body)}
 </>;
}
