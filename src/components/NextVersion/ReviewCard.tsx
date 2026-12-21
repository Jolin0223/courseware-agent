import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckCheck,Loader2,ChevronDown,X} from 'lucide-react';
import type {VideoProject} from '../../data/videoCourseware/model';
import {useVideoCoursewareStore} from '../../store/videoCoursewareStore';
import {handoff,type ComposerHandoff} from './state';
import toast from '../../utils/toast';
import {reviewSuggestions,pictureUrl} from './reviewSuggestions';
import {autoReviewEnabled,useReports,useReviewDrafts,scheduleReview,recommended} from './reviewState';
import './ReviewCard.css';
export function VideoReviewMessage({
 projectId,
 version,
 renderShell,
}:{
 projectId:string;
 version:number;
 renderShell?:(card:React.ReactNode)=>React.ReactNode;
}){
 const current=useVideoCoursewareStore(s=>s.projects[projectId]);
 const report=useReports(s=>s.reports[`${projectId}:${version}`]);
 if(!autoReviewEnabled||!current||current.workflowVersion!==5)return null;
 const result=current.resultMessages.find(r=>r.version===version);
 if(!report && ((current.clonedFrom && version===1) || result?.settingsOnly))return null;
 const project=result?.snapshot?{...current,...result.snapshot}:current;
 const card=<ReviewCard key={`${project.id}:${version}`} project={project} version={version}/>;
 return renderShell ? <>{renderShell(card)}</> : card;
}
export default function ReviewCard({project,version}:{project:VideoProject;version:number}){
 const current=useVideoCoursewareStore(s=>s.projects[project.id]);
 const key=`${project.id}:${version}`,report=useReports(s=>s.reports[key]),save=useReports(s=>s.save);
 const draft=useReviewDrafts(s=>s.drafts[project.conversationId]);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{const open=(e:Event)=>{const d=(e as CustomEvent).detail;if(d.projectId===project.id&&d.version===version){setExpanded(true);requestAnimationFrame(()=>document.querySelector(`[data-review-key="${project.id}:${version}"]`)?.scrollIntoView({block:'start'}));}};window.addEventListener('courseware:open-review',open);return()=>window.removeEventListener('courseware:open-review',open);},[project.id,version]);
 const [merge,setMerge]=useState(false);
 const [zoom,setZoom]=useState<{url:string;title:string}|null>(null);
 const stale=current?.revision!==version;
 const busy=current?.phase!=='ready'||current?.courseDraft?.status==='generating'||Object.values(current?.sceneRevisions||{}).some(r=>r.status==='generating');
 useEffect(()=>{if(!stale)scheduleReview(current);},[project.id,version,stale]);
 useEffect(()=>{if(!zoom)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setZoom(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[zoom]);
 if(!report)return null;
 const suggestions=reviewSuggestions(project);
 const items=suggestions.filter(i=>report.itemIds.includes(i.id));
 const pending=suggestions.filter(i=>report.pendingIds.includes(i.id));
 const selected=items.filter(i=>report.selected.includes(i.id));
 const overlap=selected.filter(i=>draft?.sceneIds.includes(i.sceneId)||current.courseDraft?.sceneIds.includes(i.sceneId));
 const hasDraft=draft?.hasContent||Boolean(current.courseDraft);
 const activeSubmitted=Boolean(report.submitted&&(busy||stale));
 const readOnly=stale||busy||activeSubmitted||report.status!=='ready';
 const checking=report.status==='checking';
 const transfer=(send:boolean,confirmed=false)=>{
  if(readOnly||!selected.length)return;
  if(send&&hasDraft){toast('已有修改草稿，请选择填入场景修改');return;}
  if(!send&&overlap.length&&!confirmed){setMerge(true);return;}
  const edits:Record<string,string>={},images:NonNullable<ComposerHandoff['sceneImages']>={};
  for(const item of selected){
   edits[item.sceneId]=[edits[item.sceneId],item.instruction].filter(Boolean).join('\n');
   if(item.picture)(images[item.sceneId] ||= []).push({id:'review-'+item.id,name:item.label+'（问题画面）.webp',url:pictureUrl(item.picture,'before'),type:'image'});
  }
  if(handoff({source:'review',conversationId:project.conversationId,projectId:project.id,baseVersion:version,edits,sceneImages:images,send})){
   save(key,{...report,submitted:send,submittedIds:send?selected.map(i=>i.id):report.submittedIds,deferred:false});setMerge(false);
   if(send)setExpanded(false);
   toast(send?'修改已发送，新版完成后复核':'已合并填入，保留你的原有修改');
  }
 };
 const summary=stale?'历史报告，查看新版检查结果':busy?'修改处理中，旧版建议已暂停':activeSubmitted?'修改已发送，等待新版复核':checking?'正在检查课件':report.status==='limited'?'检查证据不足，暂不能给出结论':pending.length?`${pending.length} 处待复核${items.length?`，${items.length} 处建议`:''}`:`检查完成，有 ${items.length} 处建议${report.deferred&&!expanded?' · 已暂缓':''}`;
 const groups=[{title:'影响理解与操作',items:items.filter(i=>recommended(i.id))},{title:'画面与表达优化',items:items.filter(i=>!recommended(i.id))}];
 return <section className="nv-review" data-review-key={key} data-expanded={expanded} aria-label={`第 ${version} 版自动审查`}>
  <header>
   {checking&&!stale?<Loader2 size={17} className="vc-spin"/>:<CheckCheck size={17}/>}
   <div className="nv-review-heading"><span>AI 自动审查 <small>第 {version} 版</small></span><strong>{summary}</strong></div>
   <button className="nv-review-toggle" aria-label={expanded?'收起修改建议':'查看审查建议'} aria-expanded={expanded} onClick={()=>{setExpanded(!expanded);setMerge(false);}}>
    {expanded?'收起':'查看'}<ChevronDown size={14}/>
   </button>
  </header>
  {expanded&&<div className="nv-review-content">
   {checking?<p className="nv-review-note">正在核对画面和操作流程，你可以先看课件。</p>:report.status==='limited'?<p className="nv-review-note">还缺少当前版本的完整画面和操作证据，不能据此确认问题或发起修改。</p>:<>
    {pending.length>0&&<div className="nv-review-pending"><strong>这些改动还需要复核</strong><p>新版已生成，以下问题尚未取得新版验证结果。</p>{pending.map(i=><div key={i.id}>场景 {project.segments.findIndex(s=>s.id===i.sceneId)+1} · {i.label}<span>待复核</span></div>)}</div>}
    {items.length>0&&<>
     <div className="nv-review-select"><span>{items.length} 项修改建议 · 已选 {selected.length} 项</span><label><input type="checkbox" aria-label="全选建议" checked={selected.length===items.length} ref={n=>{if(n)n.indeterminate=selected.length>0&&selected.length<items.length;}} disabled={Boolean(readOnly)} onChange={e=>save(key,{...report,selected:e.target.checked?items.map(i=>i.id):[]})}/>全选</label></div>
     {groups.filter(g=>g.items.length).map(g=><div className="nv-review-group" key={g.title}><h4>{g.title}</h4>
      {Array.from(new Set(g.items.map(i=>i.sceneId))).map(sceneId=><div className="nv-review-scene" key={sceneId}>
       <div className="nv-review-scene-title">场景 {project.segments.findIndex(s=>s.id===sceneId)+1} · {project.segments.find(s=>s.id===sceneId)?.title}{(draft?.sceneIds.includes(sceneId)||current.courseDraft?.sceneIds.includes(sceneId))&&<span>已有你的修改草稿</span>}</div>
       {g.items.filter(i=>i.sceneId===sceneId).map(item=><article className="nv-review-item" key={item.id}>
        <label className="nv-review-item-title"><input type="checkbox" aria-label={item.label} checked={report.selected.includes(item.id)} disabled={Boolean(readOnly)} onChange={e=>save(key,{...report,selected:e.target.checked?[...report.selected,item.id]:report.selected.filter(id=>id!==item.id)})}/><strong>{item.title}</strong></label>
        <div className="nv-review-item-body">
         {item.picture&&<button className="nv-review-picture" aria-label={`查看问题画面：${item.label}`} onClick={()=>setZoom({url:pictureUrl(item.picture!,'before'),title:item.label})}><img src={pictureUrl(item.picture,'before')} alt={item.label}/><span>查看问题画面</span></button>}
         <p><b>建议</b>{item.instruction}</p>
        </div>
       </article>)}
      </div>)}
     </div>)}
    </>}
    {!stale&&!activeSubmitted&&items.length>0&&<footer>
     {hasDraft&&<p className="nv-review-note">你已有修改草稿，可将建议填入后一起编辑。</p>}
     {merge&&<div className="nv-review-merge" role="alert"><strong>所选场景已有你的修改</strong><p>合并后保留原文，并追加所选建议。请检查两者是否冲突。</p><button className="vc-btn" onClick={()=>setMerge(false)}>返回</button><button className="vc-btn primary" onClick={()=>transfer(false,true)}>合并填入</button></div>}
     <div className="nv-review-footer-actions"><button className="vc-text-btn" onClick={()=>{save(key,{...report,deferred:true});setExpanded(false);setMerge(false);}}>稍后看</button><button className="vc-btn" disabled={Boolean(readOnly)||!selected.length} onClick={()=>transfer(false)}>填入场景修改</button><button className="vc-btn primary" disabled={Boolean(readOnly)||!selected.length||hasDraft} onClick={()=>transfer(true)}>确认并发送修改（{selected.length}）</button></div>
    </footer>}
   </>}
  </div>}
  {zoom&&createPortal(<div className="nv-evidence-mask" onClick={e=>{if(e.target===e.currentTarget)setZoom(null);}}><section role="dialog" aria-modal="true" aria-label="问题截图"><header><strong>{zoom.title}</strong><button autoFocus aria-label="关闭截图" onClick={()=>setZoom(null)}><X size={18}/></button></header><img src={zoom.url} alt={zoom.title}/></section></div>,document.body)}
 </section>;
}
