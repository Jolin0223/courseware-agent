import { useEffect, useState } from 'react';
import { ShieldCheck, Loader2, ChevronDown, Check, FilePenLine } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { handoff } from './state';
import toast from '../../utils/toast';
import './nextVersion.css';
type Report={status:'checking'|'ready'|'failed'; selected:string[]; submitted?:boolean; deferred?:boolean};
const useReports=create<{reports:Record<string,Report>;save:(key:string,report:Report)=>void}>()(persist(set=>({reports:{},save:(key,report)=>set(s=>({reports:{...s.reports,[key]:report}}))}),{name:'next-video-demo-reviews'}));
function suggestions(project:VideoProject){
 const intro=project.segments[0],interaction=project.segments.find(s=>s.kind!=='video')||intro,last=project.segments.at(-1)!;
 return [
  {id:'instruction',scene:intro,dimension:'教学适配',severity:'建议优化',title:'操作指令可以更明确',location:'首次进入 · 操作前',problem:'示例：学生需要从长段旁白里提取操作步骤，下一步不够突出。',instruction:'在首次操作前给出一句简短指令，明确要点什么或拖到哪里；保留教学内容与原玩法。'},
  {id:'feedback',scene:interaction,dimension:'交互健壮性',severity:'优先处理',title:'错误反馈需要支持再次尝试',location:'互动 · 答错后的状态',problem:'示例：错误提示停留后，学生可能不清楚如何再试。',instruction:'答错后保留已完成进度，给一句具体提示并恢复可操作状态；不要直接揭示答案。'},
  {id:'subtitle',scene:last,dimension:'视觉与音画',severity:'建议优化',title:'字幕与场景收尾需要协调',location:'片尾 · 切换下一场前',problem:'示例：字幕可能遮挡关键教学物体，片尾提示未及时退出。',instruction:'字幕避开关键教学物体，随台词出现并在场景结束时清理；保留视频内容，先调整字幕与切场时序。'},
 ];
}
export default function ReviewCard({project,version}:{project:VideoProject;version:number}){
 const current=useVideoCoursewareStore(s=>s.projects[project.id]);
 const key=`${project.id}:${version}`,report=useReports(s=>s.reports[key]),save=useReports(s=>s.save);
 const [expanded,setExpanded]=useState(true);
 const items=suggestions(project);
 const stale=current?.revision!==version;
 const busy=current?.phase!=='ready'||current?.courseDraft?.status==='generating'||Object.values(current?.sceneRevisions||{}).some(r=>r.status==='generating');
 useEffect(()=>{
  if(!report&&!stale)save(key,{status:'checking',selected:[]});
  if(report?.status!=='checking')return;
  const timer=setTimeout(()=>save(key,{status:'ready',selected:['instruction','feedback','subtitle']}),1600);
  return()=>clearTimeout(timer);
 },[key,report?.status,stale,save]);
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
 return <section className="nv-review" aria-label={`第 ${version} 版自动审查`}>
  <header><ShieldCheck size={19}/><div><strong>AI 自动审查</strong><span>第 {version} 版</span></div><small>演示报告</small></header>
  {report.status==='checking'?<p className="nv-checking" role="status"><Loader2 size={16} className="vc-spin"/>正在整理教学、交互、视觉和音画建议…</p>:<>
   <button className="nv-review-summary" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}><span>{report.submitted?'已发送修改，等待新版':report.deferred?'已保留当前版本，可随时查看建议':`发现 ${items.length} 项可优化问题，等待你确认`}</span><ChevronDown size={17} style={{transform:expanded?'rotate(180deg)':undefined}}/></button>
   <p className="nv-review-note">以下为交互演示的问题示例，尚未对当前课件执行真实审查。</p>
   {expanded&&<>
    <div className="nv-coverage"><b>审查范围</b><span>知识准确性</span><span>教学适配</span><span>交互健壮性</span><span>视觉与音画</span></div>
    <p className="nv-review-note">知识核验、完整音画听辨：待核验。</p>
    <div className="nv-review-select"><label><input type="checkbox" checked={selected.length===items.length} disabled={stale||report.submitted||busy} onChange={e=>save(key,{...report,selected:e.target.checked?items.map(i=>i.id):[]})}/>全选建议</label><span>已选 {selected.length} / {items.length} 项</span></div>
    <div className="nv-issues">{items.map(item=><label className="nv-issue" key={item.id}><input type="checkbox" checked={report.selected.includes(item.id)} disabled={stale||report.submitted||busy} onChange={e=>save(key,{...report,selected:e.target.checked?[...report.selected,item.id]:report.selected.filter(id=>id!==item.id)})}/><div><div className="nv-issue-heading"><strong>{item.title}</strong><em className={item.severity==='优先处理'?'priority':''}>{item.severity}</em></div><small>场景 {project.segments.findIndex(s=>s.id===item.scene.id)+1} · {item.scene.title} · {item.dimension}</small><p>{item.problem}</p><p className="nv-suggestion"><b>建议修改：</b>{item.instruction}</p><div className="nv-location">定位：{item.location} · 示例无实测证据</div></div></label>)}</div>
   </>}
   {stale?<p className="nv-status">这是旧版报告，请查看最新版本的审查结果。</p>:report.submitted?<p className="nv-status"><Check size={15}/>本报告已提交；修改后将重新审查新版。</p>:<footer><button className="vc-text-btn" disabled={busy} onClick={()=>{save(key,{...report,deferred:true});setExpanded(false);}}>暂不修改</button><button className="vc-btn" disabled={busy||!selected.length} onClick={()=>transfer(false)}><FilePenLine size={14}/>填入场景修改</button><button className="vc-btn primary" disabled={busy||!selected.length} onClick={()=>transfer(true)}>确认并发送修改{selected.length?`（${selected.length}）`:''}</button></footer>}
  </>}
 </section>;
}
