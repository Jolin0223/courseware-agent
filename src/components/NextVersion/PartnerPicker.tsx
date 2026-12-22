import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {BookOpen, ChevronDown, PlusCircle, X} from 'lucide-react';
import {useNextVersion} from './state';
import {resolveReading} from '../../data/videoCourseware/teachingPlan';
import './partner.css';

import {partnerName} from './classicPartner';

export function PartnerPicker({id,text,disabled,focus}:{id:string;text:string;disabled:boolean;focus:()=>void}){
 const [pos,setPos]=useState<{left:number;top:number;width:number}>();
 const trigger=useRef<HTMLButtonElement>(null);
 const popup=useRef<HTMLDivElement>(null);
 const choice=useNextVersion(s=>s.partners[id]);
 const suggested=!choice && Boolean(resolveReading(text).book || /古诗|小古文|文言文|《甄女》/.test(text));
 const change=(value:'classic'|'off')=>{
   useNextVersion.getState().setPartner(id,value);
   setPos(undefined);
   focus();
 };
 useEffect(()=>{setPos(undefined)},[id,disabled]);
 useEffect(()=>{
   if(!pos)return;
   const close=()=>setPos(undefined);
   const outside=(e:Event)=>{if(!popup.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))close()};
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){close();trigger.current?.focus()}};
   document.addEventListener('mousedown',outside);
   document.addEventListener('touchstart',outside);
   document.addEventListener('focusin',outside);
   document.addEventListener('keydown',key);
   window.addEventListener('resize',close);
   window.addEventListener('scroll',outside,true);
   popup.current?.querySelector('button')?.focus({preventScroll:true});
   return ()=>{
    document.removeEventListener('mousedown',outside);
    document.removeEventListener('touchstart',outside);
    document.removeEventListener('focusin',outside);
    document.removeEventListener('keydown',key);
    window.removeEventListener('resize',close);
    window.removeEventListener('scroll',outside,true);
   };
 },[pos]);
 if(choice==='classic')return <span className="nv-partner nv-partner-on"><BookOpen size={16}/>{partnerName}
  <button type="button" disabled={disabled} aria-label="移除古诗文视频课件搭子" title="移除搭子" onClick={()=>change('off')}><X size={15}/></button></span>;
 return <>
  <button type="button" ref={trigger} disabled={disabled} className={'nv-partner'+(suggested?' nv-suggest':'')} aria-expanded={!!pos} aria-haspopup="dialog"
   onClick={()=>{
    if(pos){setPos(undefined);return}
    const rect=trigger.current!.getBoundingClientRect();
    const width=Math.min(328,window.innerWidth-24);
    setPos({left:Math.min(window.innerWidth-width-12,Math.max(12,rect.left)),width,
      top:rect.top>178?rect.top-164:Math.min(window.innerHeight-166,rect.bottom+8)});
   }}>
   {suggested?<BookOpen size={16}/>:<PlusCircle size={16}/>}
   {suggested?'选择搭子 · 推荐古诗文':'选择搭子'}<ChevronDown size={14}/>
  </button>
  {pos&&createPortal(<div ref={popup} role="dialog" aria-label="选择备课搭子" className="nv-partner-popup" style={pos}>
   <div>选择搭子<span>仅在本次对话使用</span></div>
   <button type="button" onClick={()=>change('classic')}>
    <i><BookOpen size={22}/></i><span><b>{partnerName}</b><small>按教材查原文和译注，一起设计提问、互动和分镜。</small></span>
   </button>
  </div>,document.body)}
 </>;
}
