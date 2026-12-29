import {restoreFailedEdit,inputFailureRequest} from './restoreFailedEdit';
import TaskFailureReply from './TaskFailureReply';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Film, Gamepad2, Layers, Play, PencilLine, CheckCircle2, Circle, Loader2, AlertCircle } from 'lucide-react';
import type { VideoProject } from '../../data/videoCourseware/model';
import { VideoModal } from './Shared';
import { runtimeURL, sendRuntimeSettings } from './runtime';
import { handoffNestedScroll } from './nestedScroll';
import SceneEditor from './SceneEditor';
import SceneKindBadge from './SceneKindBadge';
import { courseDraftProject, discardCourseDraft, saveCourseSceneDraft, startCourseDraft } from './courseDraftActions';
import toast from '../../utils/toast';

const kinds=[{kind:'video',label:'纯视频',Icon:Film},{kind:'h5',label:'纯互动页面',Icon:Gamepad2},{kind:'mixed',label:'视频＋互动',Icon:Layers}] as const;

function CourseDraftBar({project}:{project:VideoProject}){
 const [discarding,setDiscarding]=useState(false);
 const draft=project.courseDraft;
 const busy=draft?.status==='generating';
 if(!draft)return null;
 if(draft.status==='failed'&&draft.startedAt&&draft.messageId)return null;
 if(draft.status==='failed')return <TaskFailureReply error={draft.error||''} editing adjustBeforeRetry={Boolean(inputFailureRequest(project))} onDirectRetry={!draft.error?.includes('未接入')&&inputFailureRequest(project)?()=>startCourseDraft(project.id):undefined} onRetry={!draft.error?.includes('未接入')?()=>inputFailureRequest(project)?restoreFailedEdit(project.id):startCourseDraft(project.id):undefined}/>;
 return <section className="vc-course-draft" aria-label="视频互动课件修改草稿">
  <div className="vc-course-draft-heading"><strong>{busy?'修改已提交':`${draft.sceneIds.length} 个场景有待生成修改`}</strong><span>基于第 {draft.baseVersion} 版</span></div>
  <p>{busy?'生成进度见下方对话，当前仍可查看上一版。':'可继续逐场景修改；全部生成后，更新为一个新的视频互动课件版本。'}</p>
  <div className="vc-draft-scenes">{draft.sceneIds.map(id=><span key={id}>{draft.snapshot.segments.find(s=>s.id===id)?.title}</span>)}</div>
  {draft.instruction&&<details className="vc-draft-instruction"><summary>查看修改意见</summary><p>{draft.instruction}</p></details>}
  <div className="vc-course-draft-actions">
   <span role="status">{busy?'完成后可预览，当前仍可查看上一版':'草稿已保存，当前预览为上一版'}</span>
   <button className="vc-text-btn" disabled={busy} onClick={()=>setDiscarding(true)}>放弃草稿</button>
   <button className="vc-btn primary" disabled={busy||Object.values(project.sceneRevisions||{}).some(r=>r.status==='generating')} onClick={()=>startCourseDraft(project.id)}>{busy?'已提交':'全部生成'}</button>
  </div>
  {discarding&&<div className="vc-draft-discard" role="dialog" aria-label="放弃视频互动课件草稿"><strong>放弃这次已保存的全部修改？</strong><div><button className="vc-btn" onClick={()=>setDiscarding(false)}>取消</button><button className="vc-btn danger" onClick={()=>discardCourseDraft(project.id)}>放弃草稿</button></div></div>}
 </section>;
}

export function SceneDeliveryList({project,complete=false,version=project.revision,expanded=true,sceneListId}:{project:VideoProject;complete?:boolean;version?:number;expanded?:boolean;sceneListId?:string}){
 const [selected,setSelected]=useState<string|null>(null),[editing,setEditing]=useState<string|null>(null);
 const current=useVideoCoursewareStore(s=>s.projects[project.id]);
 const frame=useRef<HTMLIFrameElement>(null);
 const latest=version===current?.revision;
 const busy=current?.courseDraft?.status==='generating'||current?.phase!=='ready';
 // This previews a section of the existing complete lesson, not a separate build.
 const previewProject=selected?{...project,segments:project.segments.filter(s=>s.id===selected)}:project;
 const url=selected?runtimeURL(previewProject,project.composition,selected):undefined;
 const editorProject=current&&latest?courseDraftProject(current):project;
 return <>
  <div id={sceneListId} hidden={!expanded}>
  <div className="vc-delivery-types" aria-label="场景类型">{kinds.map(({kind,label,Icon})=><span key={kind} className={'vc-kind vc-kind-'+kind}><Icon size={13}/>{label}<b>{project.segments.filter(s=>s.kind===kind).length}</b></span>)}</div>
  <div className="vc-result-scene-list vc-delivery-list" role="region" aria-label="按教学顺序排列的场景" tabIndex={0} onWheel={handoffNestedScroll}>{project.segments.map((scene,i)=><div className="vc-result-scene" data-delivery-scene={scene.id} key={scene.id}>
   <span className="vc-order">{i+1}</span>
   <span className="vc-result-scene-copy"><b>{scene.title}</b><SceneKindBadge kind={scene.kind}/></span>
   <div className="vc-scene-row-actions">{complete&&<><button className="vc-text-btn" onClick={()=>setSelected(scene.id)}><Play size={13}/>预览</button>{!(project.fixtureId==='uploaded'&&scene.id==='original')&&<button className="vc-text-btn" disabled={latest&&busy} onClick={()=>setEditing(scene.id)}><PencilLine size={13}/>{latest?'修改':'查看方案'}</button>}</>}{latest&&current?.courseDraft?.sceneIds.includes(scene.id)&&<small className="vc-draft-marker">已保存修改</small>}</div>
  </div>)}</div>
  </div>
  {complete&&latest&&current&&<CourseDraftBar project={current}/>}
  {editing&&<SceneEditor key={editing} project={editorProject} sceneId={editing} readOnly={!latest} onClose={()=>setEditing(null)} onSaveDraft={(draft,scope)=>{const saved=saveCourseSceneDraft(editorProject,draft,editing,scope);toast(saved?'已保存到视频互动课件草稿':'当前无法保存，请重新打开场景后再试');return saved;}}/>}
  {selected&&<VideoModal title={'场景预览 · '+project.segments.find(s=>s.id===selected)?.title} onClose={()=>setSelected(null)}><iframe ref={frame} className="vc-lesson" title="场景课件预览" src={url+'&previewOnly=1'} onLoad={()=>sendRuntimeSettings(frame.current?.contentWindow,previewProject,project.composition)} allow="autoplay; fullscreen"/><p className="vc-hint">正在预览第 {version} 版中的这一场景；完整课件可在右侧查看。</p></VideoModal>}
 </>;
}

// Estimated progress shares one clock with all four rows; only the result completes it.
export const GENERATION_DEMO_DURATION=29000;
export default function SceneDeliveryCard({project,children,demoElapsedMs}:{project:VideoProject;children?:ReactNode;demoElapsedMs?:number}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{if(!['scenes-loading','video-loading','assembling'].includes(project.phase))return;const timer=window.setInterval(()=>setNow(Date.now()),300);return()=>clearInterval(timer);},[project.phase]);
 // A failure is a conversation result, never an estimated progress step.
 if(project.phase==='failed')return null;
 const stopped=project.phase==='paused';
 const jobElapsed=project.job?Math.max(0,(stopped?0:now-project.job.start)+project.job.elapsed):0;
 // Preserve the common demo clock when its internal job moves from scenes (14s) to assembly (15s).
 const uploaded=project.fixtureId==='uploaded';
 const elapsed=demoElapsedMs??(jobElapsed+(!uploaded&&project.job?.kind==='assembly'?14000:0));
 const duration=uploaded&&project.job?project.job.duration:GENERATION_DEMO_DURATION;
 const percent=project.phase==='ready'?100:Math.min(99,Math.max(0,Math.floor(elapsed/duration*99)));
 const step=percent===100?4:Math.min(3,Math.floor(percent/25));
 const rows=[
  uploaded?{title:'使用上传视频',active:'准备原片',complete:'已保留原片画面和声音',pending:'直接使用原片'}:{title:'视频片段生成',active:'正在生成场景视频',complete:'视频片段已就绪',pending:'按已确认的场景方案生成视频'},
  {title:'互动课件编排',active:'正在串联视频、讲解与互动练习',complete:'整课页面与互动已编排完成',pending:'将视频与互动内容编排为完整课件'},
  {title:'交互与音画校验',active:'正在核对场景串联、字幕与素材引用',complete:'场景串联与资源校验已完成',pending:'核对场景切换、字幕配置与素材完整性'},
  {title:'课件打包',active:'正在整理课件资源，即将可以预览',complete:'视频互动课件已生成',pending:'装配运行配置、校验资源并打包'},
 ];
 return <section className="vc-card vc-delivery-card">
  <div className="vc-card-header"><div><h3><Layers size={17}/>生成整体视频互动课件</h3><p>{uploaded?'保留原片，正在组装视频和片后互动。':'整体视频互动课件预计约 10–30 分钟内生成，可离开当前会话，稍后返回查看。'}</p></div></div>
  <div className="vc-progress-track" role="progressbar" aria-label="视频互动课件生成进度" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:percent+'%',transition:percent===100?'none':undefined}}/></div>
  <ol className="vc-generation-steps" aria-label="课件生成阶段">{rows.map((row,i)=>{
   const complete=i<step,active=i===step&&!complete;
   const Icon=complete?CheckCircle2:active?(stopped?AlertCircle:Loader2):Circle;
   return <li key={row.title} data-state={complete?'complete':active?'active':'pending'} aria-current={active?'step':undefined}>
    <Icon size={18} className={active&&!stopped?'vc-spin':''}/><strong>{row.title}</strong><span>{complete?row.complete:active?(stopped?'处理已暂停':row.active):row.pending}</span>
   </li>;
  })}</ol>
  {children}
 </section>;
}
