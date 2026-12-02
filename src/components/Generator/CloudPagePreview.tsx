import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './cloudPagePreview.css';
export default function CloudPagePreview({page,title,subtitle,onClose}:{page:number;title:string;subtitle?:string;onClose:()=>void}){
 const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;close.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onClose();}if(e.key==='Tab'){e.preventDefault();close.current?.focus();}};window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('keydown',key,true);previous?.focus();};},[onClose]);
 return createPortal(<div className="cloud-large-mask" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section role="dialog" aria-modal="true" aria-label="课件页面大图" className="cloud-large-dialog"><header><strong>原课件第 {page} 页</strong><button ref={close} onClick={onClose} aria-label="关闭大图">关闭 ×</button></header><div className="cloud-large-slide"><i>Go Starters!</i><h2>{title}</h2><p>{subtitle}</p></div><footer>静态页面预览</footer></section></div>,document.body);
}
