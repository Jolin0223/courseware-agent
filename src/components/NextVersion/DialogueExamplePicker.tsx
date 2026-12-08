import {useState,useRef,useEffect} from 'react';
import {createPortal} from 'react-dom';
import {X,RotateCw,Search,ChevronDown,Check} from 'lucide-react';
import {dialogueExamples,exampleRequirement,teacherDialoguePrompts} from './dialogueExamples';
import './dialogue.css';

const reviewCorpusMode=()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('demoCorpus')==='51';

export default function DialogueExamples({onSelect,hasProject=false,disabled=false}:{onSelect:(text:string)=>void;hasProject?:boolean;disabled?:boolean}){
 const fullCorpus=reviewCorpusMode();
 const availablePrompts=teacherDialoguePrompts.filter(item=>hasProject||!item.requiresProject);
 const baseGroups=fullCorpus?[...new Set(dialogueExamples.map(x=>x[0]))]:[...new Set(availablePrompts.map(x=>x.category))];
 const orderedGroups=hasProject
  ?['查看内容',...baseGroups.filter(g=>g!=='查看内容')]
  :['构思想法',...baseGroups.filter(g=>g!=='构思想法')];
 const [open,setOpen]=useState(false),[group,setGroup]=useState(orderedGroups[0]||'构思想法'),[page,setPage]=useState(0),[filter,setFilter]=useState('全部'),[search,setSearch]=useState('');
 const [categoryMenu,setCategoryMenu]=useState<{left:number;top:number}|null>(null);
 const categoryTrigger=useRef<HTMLButtonElement>(null),categoryPanel=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
 const activeGroup=orderedGroups.includes(group)?group:orderedGroups[0];
 const chipItems=fullCorpus
  ?dialogueExamples.filter(([g,q])=>g===activeGroup&&(hasProject||exampleRequirement(q)==='可先聊想法')).map(([,q])=>({label:q,question:q}))
  :availablePrompts.filter(item=>item.category===activeGroup).map(item=>({label:item.label,question:item.question}));
 const pageCount=Math.max(1,Math.ceil(chipItems.length/3));
 const chips=chipItems.slice((page%pageCount)*3,(page%pageCount)*3+3);
 const toggleCategory=()=>{
  if(categoryMenu){setCategoryMenu(null);return;}
  const rect=categoryTrigger.current!.getBoundingClientRect(),height=Math.min(220,orderedGroups.length*42+16);
  setCategoryMenu({left:Math.max(12,Math.min(rect.left,window.innerWidth-276)),top:rect.bottom+height+8<window.innerHeight?rect.bottom+8:Math.max(12,rect.top-height-8)});
 };
 useEffect(()=>{
  if(!categoryMenu)return;
  categoryPanel.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
  const close=(e:PointerEvent)=>{if(!categoryPanel.current?.contains(e.target as Node)&&!categoryTrigger.current?.contains(e.target as Node))setCategoryMenu(null);};
  const resize=()=>setCategoryMenu(null);
  document.addEventListener('pointerdown',close);window.addEventListener('resize',resize);window.addEventListener('scroll',resize,true);
  return()=>{document.removeEventListener('pointerdown',close);window.removeEventListener('resize',resize);window.removeEventListener('scroll',resize,true);};
 },[categoryMenu]);
 const choose=(q:string)=>{setOpen(false);requestAnimationFrame(()=>onSelect(q));};
 useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}if(e.key==='Tab'){const items=panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select');if(!items?.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[open]);
 const drawerEntries=fullCorpus
  ?orderedGroups.filter(g=>filter==='全部'||filter===g).map(g=>({
   group:g,
   rows:dialogueExamples.filter(([category,q])=>category===g&&q.includes(search.trim())).map(([,q])=>({question:q,hint:exampleRequirement(q)})),
  }))
  :orderedGroups.filter(g=>filter==='全部'||filter===g).map(g=>({
   group:g,
   rows:availablePrompts.filter(item=>item.category===g&&(item.question.includes(search.trim())||item.label.includes(search.trim()))).map(item=>({question:item.question,hint:item.label})),
  }));
 const hasMatches=drawerEntries.some(entry=>entry.rows.length>0);
 return <>
  <div className="nv-example-row" aria-label="试问示例">
   <span>试问示例</span>
   <button ref={categoryTrigger} className="nv-category-trigger" aria-label={`示例分类：${activeGroup}`} aria-haspopup="menu" aria-expanded={Boolean(categoryMenu)} disabled={disabled} onClick={toggleCategory} onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();toggleCategory();}}}>{activeGroup}<ChevronDown size={13}/></button>
   {categoryMenu&&createPortal(<div ref={categoryPanel} className="nv-category-menu" role="menu" aria-label="示例分类" style={categoryMenu} onKeyDown={e=>{
    const items=Array.from(categoryPanel.current!.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')),index=items.indexOf(document.activeElement as HTMLButtonElement);
    if(e.key==='Escape'){e.preventDefault();setCategoryMenu(null);categoryTrigger.current?.focus();}
    else if(e.key==='Tab'){setCategoryMenu(null);categoryTrigger.current?.focus();}
    else if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const offset=e.key==='ArrowDown'?2:e.key==='ArrowUp'?-2:e.key==='ArrowLeft'?-1:1;items[e.key==='Home'?0:e.key==='End'?items.length-1:(index+offset+items.length)%items.length]?.focus();}
   }}>{orderedGroups.map(g=><button role="menuitemradio" aria-checked={g===activeGroup} key={g} onClick={()=>{setGroup(g);setPage(0);setCategoryMenu(null);categoryTrigger.current?.focus();}}><span>{g}</span>{g===activeGroup&&<Check size={14}/>}</button>)}</div>,document.body)}
   <div className="nv-example-chips">{chips.map(item=><button key={item.question} disabled={disabled} aria-label={item.question} onClick={()=>choose(item.question)}>{item.label}</button>)}</div>
   {pageCount>1&&<button className="nv-example-refresh" aria-label="换一组示例" disabled={disabled} onClick={()=>setPage((page+1)%pageCount)}><RotateCw size={13}/></button>}
   <button ref={trigger} className="nv-examples-trigger" disabled={disabled} onClick={()=>{setFilter('全部');setSearch('');setOpen(true);}}>{fullCorpus?'全部 51 条':'更多示例'}</button>
  </div>
  {open&&createPortal(<div className="nv-examples-mask" onClick={e=>{if(e.target===e.currentTarget){setOpen(false);trigger.current?.focus();}}}>
   <section ref={panel} className="nv-examples-panel" role="dialog" aria-modal="true" aria-label="试问示例列表">
    <header><div><h3>试问示例</h3><small>{hasProject?'围绕当前课件查看台词、润色内容或排查问题':'围绕新课构思想法、设计互动或整理备课材料'}</small></div><button autoFocus aria-label="关闭示例" onClick={()=>{setOpen(false);trigger.current?.focus();}}><X size={18}/></button></header>
    <div className="nv-example-search"><Search size={15}/><input aria-label="搜索示例" placeholder="搜索问题关键词" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <nav className="nv-example-categories" aria-label="全部示例分类">{['全部',...orderedGroups].map(g=><button aria-pressed={filter===g} key={g} onClick={()=>setFilter(g)}>{g}</button>)}</nav>
    {drawerEntries.map(({group:g,rows})=>rows.length?<div key={g}><h4>{g} <small>{rows.length}</small></h4>{rows.map(row=><button className="nv-example" key={row.question} onClick={()=>choose(row.question)}><span>{row.question}</span><small>{row.hint}</small></button>)}</div>:null)}
    {!hasMatches&&<p>没有找到匹配问题，可以直接在输入框里提问。</p>}
   </section>
  </div>,document.body)}
 </>;
}
