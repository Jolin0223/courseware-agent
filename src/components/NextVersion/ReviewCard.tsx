import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScanLine, Loader2, ChevronDown, Expand, X } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { handoff, type ComposerHandoff } from './state';
import toast from '../../utils/toast';
import { reviewSuggestions, pictureUrl } from './reviewSuggestions';
import './ReviewCard.css';
type Report={status:'checking'|'ready'|'failed'; selected:string[]; itemIds?:string[]; submitted?:boolean; deferred?:boolean};
const useReports=create<{reports:Record<string,Report>;save:(key:string,report:Report)=>void}>()(persist(set=>({reports:{},save:(key,report)=>set(s=>({reports:{...s.reports,[key]:report}}))}),{name:'next-video-demo-reviews-v2'}));
export function VideoReviewMessage({projectId,version}:{projectId:string;version:number}){
 const current=useVideoCoursewareStore(s=>s.projects[projectId]);
 if(!current||current.workflowVersion!==5)return null;
 const result=current.resultMessages.find(r=>r.version===version);
 const project=result?.snapshot?{...current,...result.snapshot}:current;
 return <ReviewCard key={`${project.id}:${version}`} project={project} version={version}/>;
}
export default function ReviewCard({project,version}:{project:VideoProject;version:number}){
 const current=useVideoCoursewareStore(s=>s.projects[project.id]);
 const key=`${project.id}:${version}`,report=useReports(s=>s.reports[key]),save=useReports(s=>s.save);
 const [expanded,setExpanded]=useState(true);
 const [activeId,setActiveId]=useState('');
 const [imageState,setImageState]=useState<'before'|'after'>('before');
 const [zoom,setZoom]=useState(false);
 const stale=current?.revision!==version;
 const suggestions = reviewSuggestions(project);
 const historicalIds = report?.itemIds || (project.fixtureId === 'wukong' ? ['stones','instruction'] : ['instruction','feedback']);
 const items = stale || report?.submitted ? suggestions.filter(item => historicalIds.includes(item.id)) : suggestions;
 const active = items.find(item => item.id === activeId) || items[0];
 const busy=current?.phase!=='ready'||current?.courseDraft?.status==='generating'||Object.values(current?.sceneRevisions||{}).some(r=>r.status==='generating');
 useEffect(()=>{
  if(!report&&!stale)save(key,{status:'checking',selected:[]});
  if(report?.status!=='checking')return;
  const timer=setTimeout(()=>save(key,{status:'ready',selected:items.map(i=>i.id),itemIds:items.map(i=>i.id)}),1600);
  return()=>clearTimeout(timer);
 },[key,report?.status,stale,save]);
 useEffect(()=>{if(!zoom)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setZoom(false);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[zoom]);
 if(!report)return null;
 const selected=items.filter(i=>report.selected.includes(i.id));
 const transfer=(send:boolean)=>{
  if(stale||busy||!selected.length||report.submitted)return;
  if(send&&current.courseDraft){toast('已有场景修改草稿，请先处理草稿，或将建议填入场景修改');return;}
  const edits:Record<string,string>={};
  const images: NonNullable<ComposerHandoff['sceneImages']> = {};
  for (const item of selected) {
   edits[item.sceneId] = [edits[item.sceneId], item.instruction].filter(Boolean).join('\n');
   if (item.picture) (images[item.sceneId] ||= []).push({
    id:'review-'+item.id, name:item.label+'（问题画面）.webp', url:pictureUrl(item.picture,'before'), type:'image',
   });
  }
  if(handoff({conversationId:project.conversationId,projectId:project.id,baseVersion:version,edits,sceneImages:images,send})){
   save(key,{...report,itemIds:items.map(i=>i.id),submitted:send,deferred:false});
   toast(send?'已发送选中的审查建议':'已按场景填入，已有意见已保留，可继续编辑');
  }
 };
 const readOnly = Boolean(stale || report.submitted || busy);
 const checking = report.status === 'checking';
 const stateLabel = stale ? '历史版本' : report.submitted ? '修改已发送' : report.deferred ? '暂不修改' : '';
 return (
  <section className="nv-review" aria-label={`第 ${version} 版自动审查`}>
   <header>
    <span className="nv-review-mark"><ScanLine size={20} aria-hidden="true" /></span>
    <h3>AI 自动审查</h3>
    <span className="nv-review-version">第 {version} 版</span>
    {stateLabel && <span className="nv-review-state" role="status">{stateLabel}</span>}
    {!checking && <button type="button" className="nv-review-toggle" aria-label={expanded ? '收起修改建议' : '展开修改建议'}
     aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
     <ChevronDown size={16} aria-hidden="true" />
    </button>}
   </header>
   {checking ? <p className="nv-checking" role="status"><Loader2 size={15} className="vc-spin" />正在审查…</p> :
    expanded && <>
     <div className="nv-review-board">
      <div className="nv-review-list">
       <div className="nv-review-select">
        <label><input type="checkbox" aria-label="全选建议" checked={items.length > 0 && selected.length === items.length}
         ref={node => { if (node) node.indeterminate = selected.length > 0 && selected.length < items.length; }}
         disabled={readOnly} onChange={e => save(key, {...report, selected:e.target.checked ? items.map(i => i.id) : []})} />全选</label>
        <span>{items.length} 项修改建议</span>
       </div>
       <div className="nv-review-rows">
        {items.map(item => (
         <div key={item.id} className="nv-issue" data-active={active?.id === item.id}>
          <input type="checkbox" aria-label={item.label} checked={report.selected.includes(item.id)} disabled={readOnly}
           onChange={e => save(key, {...report, selected:e.target.checked ? [...report.selected,item.id] : report.selected.filter(id => id !== item.id)})} />
          <button type="button" aria-pressed={active?.id === item.id} onClick={() => { setActiveId(item.id); setImageState('before'); }}>
           {item.picture && <img src={pictureUrl(item.picture,'before')} alt="" />}
           <span><small>场景 {project.segments.findIndex(scene => scene.id === item.sceneId) + 1}</small><strong>{item.label}</strong></span>
          </button>
         </div>
        ))}
       </div>
      </div>
      {active && <div className="nv-review-detail">
       {active.picture && <>
        <div className="nv-picture-tools">
         <div role="group" aria-label="对照画面">
          {(['before','after'] as const).map(state => <button key={state} aria-pressed={imageState === state}
           onClick={() => setImageState(state)}>{state === 'before' ? '问题画面' : '修改参考'}</button>)}
         </div>
         <button aria-label="放大画面" onClick={() => setZoom(true)}><Expand size={15}/></button>
        </div>
        <button className="nv-review-picture" aria-label="查看大图" onClick={() => setZoom(true)}>
         <img src={pictureUrl(active.picture,imageState)} alt={active.label + (imageState === 'before' ? '，修改前' : '，修改参考')} />
        </button>
       </>}
       <h4>{active.title}</h4>
       <p>{active.instruction}</p>
      </div>}
     </div>
     {!stale && !report.submitted && (
      <footer>
       <button type="button" className="vc-text-btn" disabled={busy} onClick={() => {
        save(key, {...report, deferred:true}); setExpanded(false);
       }}>暂不修改</button>
       <button type="button" className="vc-btn" disabled={busy || !selected.length} onClick={() => transfer(false)}>
        填入场景修改
       </button>
       <button type="button" className="vc-btn primary" disabled={busy || !selected.length} onClick={() => transfer(true)}>
        确认并发送修改{selected.length > 0 && `（${selected.length}）`}
       </button>
      </footer>
     )}
    </>}
   {zoom && active?.picture && createPortal(
    <div className="nv-evidence-mask" onClick={e => { if (e.target === e.currentTarget) setZoom(false); }}>
     <section role="dialog" aria-modal="true" aria-label="问题截图">
      <header><strong>{active.label} · {imageState === 'before' ? '问题画面' : '修改参考'}</strong><button autoFocus aria-label="关闭截图" onClick={() => setZoom(false)}><X size={18} /></button></header>
      <img src={pictureUrl(active.picture,imageState)} alt={active.title} />
     </section>
    </div>, document.body)}
  </section>
 );
}
