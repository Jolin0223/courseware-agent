import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronDown, Check, Search, X, Trash2 } from 'lucide-react';
import type { TeachingContentSource, TeachingWordItem } from '../../types';
import './WordBookPicker.css';
import toast from '../../utils/toast';

type Word = TeachingWordItem & { unit?:string; book?:string };
const grades=['一年级','二年级','三年级','四年级','五年级','六年级'];
const terms=['上册','下册','全一册'];
const seriesList=['人教一起','人教PEP','外研一起','北京版','北师大一起','沪教一起','牛津上海版','冀教一起','译林一起','清华大学版','沪教口语交际','新思维英语'];
// Observed editor samples. Unobserved books/units remain empty, rather than borrowing another book's words.
const books:Record<string,string[][]>={
 '人教一起 一年级上册':[['book','ruler','pencil','schoolbag','teacher','I','have','a/an'],[],[],[],[],[]],
 '人教一起 二年级上册':[['father','mother','brother','sister','grandmother','grandfather','who','he','she'],['classmate','friend','woman','girl','man','boy','look','his','name','her','or'],[],[],[],[]],
};
const meanings:Record<string,string>={book:'书',ruler:'尺子',pencil:'铅笔',schoolbag:'书包',teacher:'老师',I:'我',have:'有','a/an':'一个',father:'爸爸',mother:'妈妈',brother:'兄弟',sister:'姐妹',grandmother:'奶奶；外婆',grandfather:'爷爷；外公',who:'谁',he:'他',she:'她',classmate:'同学',friend:'朋友',woman:'女人',girl:'女孩',man:'男人',boy:'男孩',look:'看',his:'他的',name:'名字',her:'她的',or:'或者','Father Christmas':'圣诞老人',apple:'苹果'};
const wordItem=(word:string,unit?:string):Word=>({id:`dictionary-${word.toLowerCase()}`,word,meaning:meanings[word],unit});
const MAX_WORDS=10;
const readCache=()=>{try{return JSON.parse(localStorage.getItem('courseware-demo-wordbook')||'null') as TeachingContentSource['wordBook'];}catch{return undefined;}};

function Filter({label,value,options,onChange,width}:{label:string;value:string;options:string[];onChange:(value:string)=>void;width:number}){
 const [open,setOpen]=useState(false);const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const close=(e:MouseEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close);},[open]);
 return <div className="wb-filter" style={{width}} ref={ref}><button type="button" aria-label={label} aria-expanded={open} onClick={()=>setOpen(!open)}>{value||`请选择${label}`}<ChevronDown size={12}/></button>{open&&<div className="wb-options" role="listbox" aria-label={label}>{options.length?options.map(o=><button type="button" role="option" aria-selected={o===value} key={o} onClick={()=>{onChange(o);setOpen(false);}}>{o}</button>):<p>暂无词书</p>}</div>}</div>;
}
export default function WordBookPicker({initial,onCancel,onConfirm}:{initial?:TeachingContentSource;onCancel:()=>void;onConfirm:(source:TeachingContentSource)=>void}){
 const [cached]=useState(()=>initial?.wordBook||readCache());
 const [grade,setGrade]=useState(cached?.grade||'一年级'),[term,setTerm]=useState(cached?.term||'上册');
 const [series,setSeries]=useState(cached?.series??'人教一起'),[book,setBook]=useState(cached?.book??'人教一起 一年级上册');
 const [unit,setUnit]=useState('Unit 1'),[selected,setSelected]=useState<Word[]>(initial?.wordItems||[]),[query,setQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false),[allOpen,setAllOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null);const previousFocus=useRef(document.activeElement as HTMLElement|null);
 useEffect(()=>{root.current?.focus();return()=>previousFocus.current?.focus();},[]);
 const availableBooks=Object.keys(books).filter(b=>b===`${series} ${grade}${term}`);
 const words=(books[book]?.[Number(unit.split(' ')[1])-1]||[]).map(w=>({...wordItem(w,unit),book}));
 const dictionary=Array.from(new Set([...(books[book]||[]).flat(),...(book==='人教一起 二年级上册'?['Father Christmas']:[])])).map(w=>({...wordItem(w),book}));
 const matches=query.trim()?dictionary.filter(w=>w.word.toLowerCase().startsWith(query.trim().toLowerCase())):[];
 const has=(word:Word)=>selected.some(w=>w.word.toLowerCase()===word.word.toLowerCase());
 const toggle=(word:Word)=>{if(!has(word)&&selected.length>=MAX_WORDS){toast('最多添加10个单词哦～');return;}setSelected(prev=>prev.some(w=>w.word.toLowerCase()===word.word.toLowerCase())?prev.filter(w=>w.word.toLowerCase()!==word.word.toLowerCase()):[...prev,word]);};
 const all=words.length>0&&words.every(has);
 const allRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(allRef.current)allRef.current.indeterminate=!all&&words.some(has);},[selected,unit,book]);
 let used=0;const simple=selected.filter(w=>{used+=Math.min(w.word.length,11)+3;return used<=40;});
 const chooseBook=(next:string)=>{setBook(next);setUnit('Unit 1');setQuery('');setSelected([]);};
 const reset=()=>{setSeries('');setBook('');setUnit('Unit 1');setQuery('');setSelected([]);};
 useEffect(()=>{try{localStorage.setItem('courseware-demo-wordbook',JSON.stringify({grade,term,series,book}));}catch{/* Cache is optional. */}},[grade,term,series,book]);
 const confirm=()=>{if(!selected.length){toast('请先选择单词');return;}if(selected.length>MAX_WORDS){toast('最多添加10个单词哦～');return;}const units=Array.from(new Set(selected.map(w=>w.unit).filter(Boolean))).join('、');const sourceBooks=Array.from(new Set(selected.map(w=>w.book).filter(Boolean)));const sourceName=sourceBooks.length>1?'多本词书':sourceBooks[0]||book||'双语词书';onConfirm({id:initial?.id||`word-book-${Date.now()}`,type:'word-book',name:`${sourceName} · ${selected.length}个单词`,sourceLabel:'双语词书',summary:`${sourceName}${units?' · '+units:''} · 已选 ${selected.length} 个单词`,itemCount:selected.length,items:selected.map(w=>w.word),wordItems:selected,unit:units,wordBook:{grade,term,series,book}});};
 const chip=(w:Word)=><span className="wb-chip" key={w.word}>{w.word}<button type="button" aria-label={`删除 ${w.word}`} onClick={()=>toggle(w)}><X size={11}/></button></span>;
 return createPortal(<div className="wb-mask" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel();}}><div ref={root} tabIndex={-1} className="wb-dialog" role="dialog" aria-modal="true" aria-label="从双语词书选词" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onCancel();}if(e.key==='Tab'){const elements=Array.from(root.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,[tabindex="0"]'));const first=elements[0],last=elements.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
  <header className="wb-header"><div className="wb-title"><span><BookOpen size={16}/></span>词书选词</div><div className="wb-controls">
   <Filter label="年级" value={grade} options={grades} width={72} onChange={v=>{setGrade(v);reset();}}/>
   <Filter label="学期" value={term} options={terms} width={72} onChange={v=>{setTerm(v);reset();}}/>
   <Filter label="教材版本" value={series} options={seriesList} width={100} onChange={v=>{setSeries(v);setBook('');setUnit('Unit 1');setSelected([]);setQuery('');}}/>
   <Filter label="词书" value={book} options={availableBooks} width={148} onChange={chooseBook}/>
   <div className="wb-search"><Search size={13}/><input disabled={!book} aria-label="搜索单词" placeholder="搜索你想要的单词" value={query} onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true);}}/>{query&&searchOpen&&<div className="wb-suggestions">{matches.length?matches.map(w=><button type="button" key={w.id} onClick={()=>{if(selected.length>=MAX_WORDS){toast('最多添加10个单词哦～');return;}if(has(w)){toast('已选择该单词，不要重复选择哦~');return;}setSelected([...selected,w]);setQuery('');setSearchOpen(false);}}>{w.word}{has(w)&&<Check size={12}/>}</button>):<p>没有匹配的单词</p>}</div>}</div>
  </div></header>
  <div className="wb-body"><aside>{book&&Array.from({length:6},(_,i)=>`Unit ${i+1}`).map(u=><button type="button" className={u===unit?'active':''} key={u} onClick={()=>setUnit(u)}>{u}</button>)}</aside><div className="wb-main"><div className="wb-word-area">
   {!book?<p className="wb-empty"><BookOpen size={36}/>当前内容空空的哦，请先选择词书～</p>:<><label className="wb-select-all"><input ref={allRef} type="checkbox" checked={all} disabled={!words.length} onChange={()=>setSelected(all?selected.filter(s=>!words.some(w=>w.word===s.word)):[...selected,...words.filter(w=>!has(w))])}/>全选</label><div className="wb-grid">{words.map(w=><button type="button" key={w.id} aria-pressed={has(w)} onClick={()=>toggle(w)}>{w.word}</button>)}</div>{!words.length&&<p className="wb-empty">本 Demo 暂无该单元样例</p>}</>}
  </div><footer className="wb-footer"><div className="wb-selection" onMouseEnter={()=>setAllOpen(true)} onMouseLeave={()=>setAllOpen(false)}><button type="button" className="wb-selected-label" onClick={()=>setAllOpen(!allOpen)}>已选择单词</button><div className="wb-chips">{simple.map(chip)}{simple.length<selected.length&&<button type="button" className="wb-more" onClick={()=>setAllOpen(!allOpen)}>{selected.length}</button>}</div>{allOpen&&selected.length>0&&<section className="wb-selected-popover" aria-label="全部已选单词"><header>已选择 {selected.length} 个单词<button type="button" onClick={()=>setSelected([])}><Trash2 size={12}/>清空</button></header><div>{selected.map(chip)}</div></section>}</div><button type="button" className="wb-cancel" onClick={onCancel}>取消</button><button type="button" className="wb-confirm" onClick={confirm}>确定</button></footer>{selected.length>MAX_WORDS&&<div className="wb-limit" role="alert">一次最多选择 {MAX_WORDS} 个单词，请移除多选的词。</div>}</div></div>
 </div></div>,document.body);
}
