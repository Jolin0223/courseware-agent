import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
 '人教一起 二年级上册':[
  ['father','mother','brother','sister','grandmother','grandfather','who','he','she'],
  ['classmate','friend','woman','girl','man','boy','look','his','name','her','or'],
  ['big','tall','pretty','thin','short','handsome','new','does'],
  ['in','on','under','park','hill','lake','bridge','tree','grass','flower'],
  [],
  [],
 ],
};
const meanings:Record<string,string>={book:'书',ruler:'尺子',pencil:'铅笔',schoolbag:'书包',teacher:'老师',I:'我',have:'有','a/an':'一个',father:'爸爸',mother:'妈妈',brother:'兄弟',sister:'姐妹',grandmother:'奶奶；外婆',grandfather:'爷爷；外公',who:'谁',he:'他',she:'她',classmate:'同学',friend:'朋友',woman:'女人',girl:'女孩',man:'男人',boy:'男孩',look:'看',his:'他的',name:'名字',her:'她的',or:'或者','Father Christmas':'圣诞老人',apple:'苹果',big:'大的',tall:'高的',pretty:'漂亮的',thin:'瘦的',short:'矮的；短的',handsome:'英俊的',new:'新的',does:'助动词（do的第三人称单数）',in:'在……里面',on:'在……上面',under:'在……下面',park:'公园',hill:'小山',lake:'湖',bridge:'桥',tree:'树',grass:'草',flower:'花'};
const phonetics:Record<string,string>={book:'/bʊk/',ruler:'/ˈruːlə(r)/',pencil:'/ˈpensl/',schoolbag:'/ˈskuːlbæɡ/',teacher:'/ˈtiːtʃə(r)/',I:'/aɪ/',have:'/hæv/','a/an':'/ə; æn/',father:'/ˈfɑːðə(r)/',mother:'/ˈmʌðə(r)/',brother:'/ˈbrʌðə(r)/',sister:'/ˈsɪstə(r)/',grandmother:'/ˈɡrænmʌðə(r)/',grandfather:'/ˈɡrænfɑːðə(r)/',who:'/huː/',he:'/hiː/',she:'/ʃiː/',classmate:'/ˈklɑːsmeɪt/',friend:'/frend/',woman:'/ˈwʊmən/',girl:'/ɡɜːl/',man:'/mæn/',boy:'/bɔɪ/',look:'/lʊk/',his:'/hɪz/',name:'/neɪm/',her:'/hɜː(r)/',or:'/ɔː(r)/','Father Christmas':'/ˌfɑːðə ˈkrɪsməs/',apple:'/ˈæpl/',big:'/bɪɡ/',tall:'/tɔːl/',pretty:'/ˈprɪti/',thin:'/θɪn/',short:'/ʃɔːt/',handsome:'/ˈhænsəm/',new:'/njuː/',does:'/dʌz/',in:'/ɪn/',on:'/ɒn/',under:'/ˈʌndə(r)/',park:'/pɑːk/',hill:'/hɪl/',lake:'/leɪk/',bridge:'/brɪdʒ/',tree:'/triː/',grass:'/ɡrɑːs/',flower:'/ˈflaʊə(r)/'};
const wordItem=(word:string,unit?:string):Word=>({id:`dictionary-${word.toLowerCase()}`,word,phonetic:phonetics[word],meaning:meanings[word],audioAvailable:true,unit});
const MAX_WORDS=30;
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
 const initialUnit=(initial?.wordItems as Word[]|undefined)?.find(w=>w.unit)?.unit||'Unit 1';
 const [unit,setUnit]=useState(initialUnit),[selected,setSelected]=useState<Word[]>(initial?.wordItems||[]),[query,setQuery]=useState(''),[searchOpen,setSearchOpen]=useState(false),[allOpen,setAllOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null);const searchRef=useRef<HTMLDivElement>(null);const previousFocus=useRef(document.activeElement as HTMLElement|null);
 useEffect(()=>{root.current?.focus();return()=>previousFocus.current?.focus();},[]);
 useEffect(()=>{if(!searchOpen)return;const close=(e:MouseEvent)=>{if(!searchRef.current?.contains(e.target as Node))setSearchOpen(false);};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close);},[searchOpen]);
 const availableBooks=Object.keys(books).filter(b=>b===`${series} ${grade}${term}`);
 const words=(books[book]?.[Number(unit.split(' ')[1])-1]||[]).map(w=>({...wordItem(w,unit),book}));
 const dictionary=Array.from(new Set([...(books[book]||[]).flat(),...(book==='人教一起 二年级上册'?['Father Christmas']:[])])).map(w=>({...wordItem(w),book}));
 const matches=query.trim()?dictionary.filter(w=>w.word.toLowerCase().startsWith(query.trim().toLowerCase())):[];
 const has=(word:Word)=>selected.some(w=>w.word.toLowerCase()===word.word.toLowerCase());
 const toggle=(word:Word)=>{if(!has(word)&&selected.length>=MAX_WORDS){toast(`最多添加${MAX_WORDS}个单词哦～`);return;}setSelected(prev=>prev.some(w=>w.word.toLowerCase()===word.word.toLowerCase())?prev.filter(w=>w.word.toLowerCase()!==word.word.toLowerCase()):[...prev,word]);};
 const all=words.length>0&&words.every(has);
 const allRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(allRef.current)allRef.current.indeterminate=!all&&words.some(has);},[selected,unit,book]);
 const chipsRef=useRef<HTMLDivElement>(null),measureRef=useRef<HTMLDivElement>(null);
 const [visibleCount,setVisibleCount]=useState(selected.length);
 useLayoutEffect(()=>{
  const rail=chipsRef.current,measure=measureRef.current;if(!rail||!measure)return;
  let alive=true;
  const fit=()=>{
   if(!alive)return;
   const widths=Array.from(measure.querySelectorAll<HTMLElement>('.wb-chip')).map(el=>el.getBoundingClientRect().width);
   const badges=Array.from(measure.querySelectorAll<HTMLElement>('.wb-more')).map(el=>el.getBoundingClientRect().width);
   const gap=parseFloat(getComputedStyle(rail).gap)||0,available=rail.getBoundingClientRect().width;
   let count=widths.length;
   for(;count>0;count--){
    const remaining=widths.length-count;
    const required=widths.slice(0,count).reduce((sum,w)=>sum+w,0)+gap*(count-1)+(remaining?gap+badges[remaining-1]:0);
    if(required<=available)break;
   }
   setVisibleCount(count);
  };
  fit();const observer=new ResizeObserver(fit);observer.observe(rail);
  void document.fonts.ready.then(fit);
  return()=>{alive=false;observer.disconnect();};
 },[selected]);
 const simple=selected.slice(0,visibleCount);
 const chooseBook=(next:string)=>{setBook(next);setUnit('Unit 1');setQuery('');setSelected([]);};
 const reset=()=>{setSeries('');setBook('');setUnit('Unit 1');setQuery('');setSelected([]);};
 useEffect(()=>{try{localStorage.setItem('courseware-demo-wordbook',JSON.stringify({grade,term,series,book}));}catch{/* Cache is optional. */}},[grade,term,series,book]);
 const confirm=()=>{if(!selected.length){toast('请先选择单词');return;}if(selected.length>MAX_WORDS){toast(`最多添加${MAX_WORDS}个单词哦～`);return;}const units=Array.from(new Set(selected.map(w=>w.unit).filter(Boolean))).join('、');const sourceBooks=Array.from(new Set(selected.map(w=>w.book).filter(Boolean)));const sourceName=sourceBooks.length>1?'多本词书':sourceBooks[0]||book||'双语词书';onConfirm({id:initial?.id||`word-book-${Date.now()}`,type:'word-book',name:`${sourceName} · ${selected.length}个单词`,sourceLabel:'双语词书',summary:`${sourceName}${units?' · '+units:''} · 已选 ${selected.length} 个单词`,itemCount:selected.length,items:selected.map(w=>w.word),wordItems:selected,unit:units,wordBook:{grade,term,series,book}});};
 const chip=(w:Word)=><span className="wb-chip" key={w.word}>{w.word}<button type="button" aria-label={`删除 ${w.word}`} onClick={()=>toggle(w)}><X size={11}/></button></span>;
 return createPortal(<div className="wb-mask" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel();}}><div ref={root} tabIndex={-1} className="wb-dialog" role="dialog" aria-modal="true" aria-label="从双语词书选词" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onCancel();}if(e.key==='Tab'){const elements=Array.from(root.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,[tabindex="0"]'));const first=elements[0],last=elements.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
  <header className="wb-header"><div className="wb-heading"><div className="wb-title"><span><BookOpen size={16}/></span>词书选词</div><button type="button" className="wb-close" aria-label="关闭词书选词" onClick={onCancel}><X size={19}/></button></div><div className="wb-controls">
   <Filter label="年级" value={grade} options={grades} width={86} onChange={v=>{setGrade(v);reset();}}/>
   <Filter label="学期" value={term} options={terms} width={86} onChange={v=>{setTerm(v);reset();}}/>
   <Filter label="教材版本" value={series} options={seriesList} width={126} onChange={v=>{setSeries(v);setBook('');setUnit('Unit 1');setSelected([]);setQuery('');}}/>
   <Filter label="词书" value={book} options={availableBooks} width={200} onChange={chooseBook}/>
   <div className="wb-search" ref={searchRef}><Search size={13}/><input disabled={!book} aria-label="搜索单词" placeholder="搜索你想要的单词" value={query} onFocus={()=>setSearchOpen(true)} onChange={e=>{setQuery(e.target.value);setSearchOpen(true);}}/>{query&&searchOpen&&<div className="wb-suggestions">{matches.length?matches.map(w=><button type="button" key={w.id} onClick={()=>{if(selected.length>=MAX_WORDS){toast(`最多添加${MAX_WORDS}个单词哦～`);return;}if(has(w)){toast('已选择该单词，不要重复选择哦~');return;}setSelected([...selected,w]);setQuery('');setSearchOpen(false);}}>{w.word}{has(w)&&<Check size={12}/>}</button>):<p>没有匹配的单词</p>}</div>}</div>
  </div></header>
  <div className="wb-body"><aside>{book&&Array.from({length:6},(_,i)=>`Unit ${i+1}`).map(u=><button type="button" className={u===unit?'active':''} key={u} onClick={()=>setUnit(u)}>{u}</button>)}</aside><div className="wb-main"><div className="wb-word-area">
   {!book?<p className="wb-empty"><BookOpen size={36}/>当前内容空空的哦，请先选择词书～</p>:<><label className="wb-select-all"><input ref={allRef} type="checkbox" checked={all} disabled={!words.length} onChange={()=>setSelected(all?selected.filter(s=>!words.some(w=>w.word===s.word)):[...selected,...words.filter(w=>!has(w))])}/>全选</label><div className="wb-grid">{words.map(w=><button type="button" key={w.id} aria-pressed={has(w)} onClick={()=>toggle(w)}>{w.word}</button>)}</div>{!words.length&&<p className="wb-empty">本 Demo 暂无该单元样例</p>}</>}
  </div><footer className="wb-footer" onMouseLeave={()=>setAllOpen(false)}><div className="wb-selection" onMouseEnter={()=>setAllOpen(true)}><button type="button" className="wb-selected-label" onClick={()=>setAllOpen(!allOpen)}>已选择单词</button><div className="wb-chips" ref={chipsRef}>{simple.map(chip)}{simple.length<selected.length&&<button type="button" className="wb-more" aria-label={`查看其余 ${selected.length-simple.length} 个单词`} onClick={()=>setAllOpen(!allOpen)}>+{selected.length-simple.length}</button>}</div><div className="wb-chip-measure" ref={measureRef} aria-hidden="true">{selected.map(w=><span className="wb-chip" key={w.word}>{w.word}<X size={11}/></span>)}{selected.map((_,i)=><span className="wb-more" key={i}>+{i+1}</span>)}</div>{allOpen&&selected.length>0&&<section className="wb-selected-popover" aria-label="全部已选单词"><header>已选择 {selected.length} 个单词<button type="button" onClick={()=>setSelected([])}><Trash2 size={12}/>清空</button></header><div>{selected.map(chip)}</div></section>}</div><button type="button" className="wb-cancel" onClick={onCancel}>取消</button><button type="button" className={`wb-confirm ${!selected.length||selected.length>MAX_WORDS?'is-disabled':''}`} onClick={confirm}>确定</button></footer>{selected.length>MAX_WORDS&&<div className="wb-limit" role="alert">一次最多选择 {MAX_WORDS} 个单词，请移除多选的词。</div>}</div></div>
 </div></div>,document.body);
}
