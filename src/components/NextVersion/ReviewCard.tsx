import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileSearch, Loader2, ChevronDown, FilePenLine, Image as ImageIcon, X } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { handoff } from './state';
import toast from '../../utils/toast';
import './ReviewCard.css';
type Report={status:'checking'|'ready'|'failed'; selected:string[]; submitted?:boolean; deferred?:boolean};
const useReports=create<{reports:Record<string,Report>;save:(key:string,report:Report)=>void}>()(persist(set=>({reports:{},save:(key,report)=>set(s=>({reports:{...s.reports,[key]:report}}))}),{name:'next-video-demo-reviews-v2'}));
function suggestions(project:VideoProject){
 const intro=project.segments[0],interaction=project.segments.find(s=>s.id==='move')||project.segments.find(s=>s.kind!=='video')||intro;
 const learn=project.segments.find(s=>s.id==='learn')||interaction;
 if(project.fixtureId==='wukong')return [
  {
   id: 'stones', scene: interaction, image: 'rain-stones.png',
   title: '视频中有 3 块石头，互动中却有 4 块',
   summary: '把互动里的石头改为 3 块。搬走顶上一块后，洞口还剩 2 块。',
   instruction: '与前一段视频一致：总共 3 块石头，两块在下、一块紧贴在上并堵住洞口。只移动顶石；搬完原处剩 2 块、左侧多 1 块，再出现雨字线索。保留点选和拖动两种操作。',
  },
  {
   id: 'instruction', scene: learn, image: '',
   title: '读完 5 张字卡，还要找喇叭才能闯关',
   summary: '学生点读完全部字卡后，自动讲解雨字头，再显示「去闯关」。',
   instruction: '五张卡都被孩子点过、最后一个词读完后，自动播放共同特征讲解，亮出雨字头并出现“去闯关”。保留自由点读与重听；播放失败也允许已完成观察的孩子继续，不替孩子点卡。',
  },
 ];
 return [
  {
   id: 'instruction', scene: intro, image: '',
   title: '第一次操作时，学生不知道要点哪里',
   summary: '操作前加一句提示，指明要点哪个物品或拖到哪里。',
   instruction: '首次操作前给出一句简短指令，明确要点什么或拖到哪里；保留教学内容与原玩法。',
  },
  {
   id: 'feedback', scene: interaction, image: '',
   title: '答错后，学生不知道怎么重试',
   summary: '给一句提示，保留已完成的进度，让学生再试一次。',
   instruction: '答错后保留已完成进度，给一句具体提示并恢复可操作状态，不直接揭示答案。',
  },
 ];
}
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
 const [expanded,setExpanded]=useState(true),[evidence,setEvidence]=useState<string|null>(null);
 const items=suggestions(project);
 const stale=current?.revision!==version;
 const busy=current?.phase!=='ready'||current?.courseDraft?.status==='generating'||Object.values(current?.sceneRevisions||{}).some(r=>r.status==='generating');
 useEffect(()=>{
  if(!report&&!stale)save(key,{status:'checking',selected:[]});
  if(report?.status!=='checking')return;
  const timer=setTimeout(()=>save(key,{status:'ready',selected:items.map(i=>i.id)}),1600);
  return()=>clearTimeout(timer);
 },[key,report?.status,stale,save]);
 useEffect(()=>{if(!evidence)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setEvidence(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[evidence]);
 if(!report)return null;
 const selected=items.filter(i=>report.selected.includes(i.id));
 const transfer=(send:boolean)=>{
  if(stale||busy||!selected.length||report.submitted)return;
  if(send&&current.courseDraft){toast('已有场景修改草稿，请先处理草稿，或将建议填入场景修改');return;}
  const edits:Record<string,string>={};
  selected.forEach(i=>edits[i.scene.id]=[edits[i.scene.id],i.instruction].filter(Boolean).join('\n'));
  if(handoff({conversationId:project.conversationId,projectId:project.id,baseVersion:version,edits,send})){
   save(key,{...report,submitted:send,deferred:false});
   toast(send?'已发送选中的审查建议':'已按场景填入，已有意见已保留，可继续编辑');
  }
 };
 const readOnly = Boolean(stale || report.submitted || busy);
 const checking = report.status === 'checking';
 const stateLabel = stale ? '历史版本' : report.submitted ? '修改已发送' : report.deferred ? '暂不修改' : '';
 return (
  <section className="nv-review" aria-label={`第 ${version} 版自动审查`}>
   <header>
    <FileSearch size={21} strokeWidth={1.7} aria-hidden="true" />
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
     <div className="nv-review-select">
      <label><input type="checkbox" aria-label="全选建议" checked={selected.length === items.length}
       ref={node => { if (node) node.indeterminate = selected.length > 0 && selected.length < items.length; }}
       disabled={readOnly} onChange={e => save(key, {...report, selected:e.target.checked ? items.map(i => i.id) : []})} />全选</label>
      <span>{items.length} 项修改建议</span>
     </div>
     {items.map(item => (
      <article key={item.id} className="nv-issue">
       <label className="nv-issue-heading">
        <input type="checkbox" aria-label={item.title} checked={report.selected.includes(item.id)}
         disabled={readOnly} onChange={e => save(key, {...report, selected:e.target.checked
          ? [...report.selected, item.id] : report.selected.filter(id => id !== item.id)})} />
        <span className="nv-scene-number">场景 {project.segments.findIndex(s => s.id === item.scene.id) + 1}</span>
        <strong>{item.title}</strong>
       </label>
       <div className="nv-issue-detail">
        <p>{item.summary}</p>
        {item.image && <button type="button" aria-label="查看问题截图" onClick={() => setEvidence(item.image)}>
         <ImageIcon size={14} aria-hidden="true" />看截图
        </button>}
       </div>
      </article>
     ))}
     {!stale && !report.submitted && (
      <footer>
       <button type="button" className="vc-text-btn" disabled={busy} onClick={() => {
        save(key, {...report, deferred:true}); setExpanded(false);
       }}>暂不修改</button>
       <button type="button" className="vc-btn" disabled={busy || !selected.length} onClick={() => transfer(false)}>
        <FilePenLine size={14} />填入场景修改
       </button>
       <button type="button" className="vc-btn primary" disabled={busy || !selected.length} onClick={() => transfer(true)}>
        确认并发送修改{selected.length > 0 && `（${selected.length}）`}
       </button>
      </footer>
     )}
    </>}
   {evidence && createPortal(
    <div className="nv-evidence-mask" onClick={e => { if (e.target === e.currentTarget) setEvidence(null); }}>
     <section role="dialog" aria-modal="true" aria-label="问题截图">
      <header><strong>搬石互动 · 修改前</strong><button autoFocus aria-label="关闭截图" onClick={() => setEvidence(null)}><X size={18} /></button></header>
      <img src={'/review-evidence/' + evidence} alt="搬石互动的历史截图，背景有三块石头，上方又叠了一块可移动的石头" />
     </section>
    </div>, document.body)}
  </section>
 );
}
