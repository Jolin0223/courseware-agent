import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Loader2, ChevronDown, Check, FilePenLine, ScanSearch, X, ArrowUpRight } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { handoff } from './state';
import toast from '../../utils/toast';
import './nextVersion.css';
type Report={status:'checking'|'ready'|'failed'; selected:string[]; submitted?:boolean; deferred?:boolean};
const useReports=create<{reports:Record<string,Report>;save:(key:string,report:Report)=>void}>()(persist(set=>({reports:{},save:(key,report)=>set(s=>({reports:{...s.reports,[key]:report}}))}),{name:'next-video-demo-reviews-v2'}));
const examples=[
 {title:'还没作答，正确答案已经亮出来',course:'宝石寻宝',impact:'孩子直接看对勾选答案，练习失去检验作用。',fix:'作答前隐藏对勾与叉号；选错只反馈当前项，保留重试。',image:'answer-reveal.png'},
 {title:'角色赴宴，礼袋却像浮空按钮',course:'悟空赴宴 · 搭配小课堂',impact:'选出来的礼物没有变成故事里的真实动作。',fix:'改成悟空手提礼袋走向宫门；四套服装分别承接孩子的选择。',image:'wukong-arrival.png'},
 {title:'总结页图文挤在一起，教学重点难找',course:'布布帮奶奶 · 认识和画线段',impact:'布料和插图压住文字，孩子难以看清线段特征。',fix:'四张卡图上字下、等距留白，放大教具并限制在图像区。',image:'bubu-summary.png'},
];
function suggestions(project:VideoProject){
 const intro=project.segments[0],interaction=project.segments.find(s=>s.id==='move')||project.segments.find(s=>s.kind!=='video')||intro;
 const learn=project.segments.find(s=>s.id==='learn')||interaction;
 if(project.fixtureId==='wukong')return [
  {id:'stones',scene:interaction,dimension:'教学画面一致性',severity:'优先处理',title:'视频里 3 块石头，互动里却变成 4 块',location:'搬石互动 · 初始画面与搬完后',problem:'石堆背景里已有 3 块，上面又叠了一块可移动石头。搬走后原处仍有 3 块，前后情境对不上。',instruction:'与前一段视频一致：总共 3 块石头，两块在下、一块紧贴在上并堵住洞口。只移动顶石；搬完原处剩 2 块、左侧多 1 块，再出现雨字线索。保留点选和拖动两种操作。',image:'rain-stones.png'},
  {id:'instruction',scene:learn,dimension:'教学流程',severity:'建议优化',title:'五张字卡都读完了，孩子却不知道如何继续',location:'认读雨字家族 · 五张字卡点读完成',problem:'全部点读后，还要再找讲解喇叭并听完，才能出现“去闯关”。这一步没有明确引导，容易停在原地。',instruction:'五张卡都被孩子点过、最后一个词读完后，自动播放共同特征讲解，亮出雨字头并出现“去闯关”。保留自由点读与重听；播放失败也允许已完成观察的孩子继续，不替孩子点卡。',image:''},
 ];
 return [
  {id:'instruction',scene:intro,dimension:'教学适配',severity:'建议优化',title:'首次操作缺少清楚的动作指令',location:'进入互动前',problem:'学生需要从长段旁白里提取操作步骤，下一步不够突出。',instruction:'首次操作前给出一句简短指令，明确要点什么或拖到哪里；保留教学内容与原玩法。',image:''},
  {id:'feedback',scene:interaction,dimension:'交互健壮性',severity:'优先处理',title:'错误反馈后，需要能直接再次尝试',location:'互动 · 答错后',problem:'错误提示停留后，学生可能不清楚如何再试。',instruction:'答错后保留已完成进度，给一句具体提示并恢复可操作状态，不直接揭示答案。',image:''},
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
 const [expanded,setExpanded]=useState(true),[evidence,setEvidence]=useState<string|null>(null),[showCases,setShowCases]=useState(false),[caseIndex,setCaseIndex]=useState(0);
 const items=suggestions(project),isReplay=project.fixtureId==='wukong';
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
 const example=examples[caseIndex];
 return <section className="nv-review" aria-label={`第 ${version} 版自动审查`}>
  <header><span className="nv-review-icon"><ShieldCheck size={22}/></span><div><strong>AI 自动审查确认</strong><span>第 {version} 版</span></div><small>{isReplay?'真实案例复现':'审查流程演示'}</small></header>
  {report.status==='checking'?<p className="nv-checking" role="status"><Loader2 size={16} className="vc-spin"/>正在整理教学、交互、视觉和音画建议…</p>:<>
   <button className="nv-review-summary" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}><span>{report.submitted?'已发送修改，等待新版':report.deferred?'已保留当前版本，可随时查看建议':`有 ${items.length} 项建议需要你确认`}</span><ChevronDown size={17} style={{transform:expanded?'rotate(180deg)':undefined}}/></button>
   <p className="nv-review-note">{isReplay?'复现「悟空雨字头」的真实复核问题。你来决定改哪些，AI 按场景执行。':'你来决定改哪些，AI 按场景执行。以下为审查交互样例。'}</p>
   {expanded&&<>
    <div className="nv-review-select"><label><input type="checkbox" checked={selected.length===items.length} disabled={stale||report.submitted||busy} onChange={e=>save(key,{...report,selected:e.target.checked?items.map(i=>i.id):[]})}/>全选建议</label><span>已选 {selected.length} / {items.length} 项</span></div>
    <div className="nv-issues">{items.map(item=><article className="nv-issue" key={item.id}><input aria-label={item.title} type="checkbox" checked={report.selected.includes(item.id)} disabled={stale||report.submitted||busy} onChange={e=>save(key,{...report,selected:e.target.checked?[...report.selected,item.id]:report.selected.filter(id=>id!==item.id)})}/><div><div className="nv-issue-heading"><strong>{item.title}</strong><em className={item.severity==='优先处理'?'priority':''}>{item.severity}</em></div><small>场景 {project.segments.findIndex(s=>s.id===item.scene.id)+1} · {item.scene.title} · {item.dimension}</small><p>{item.problem}</p><p className="nv-suggestion"><b>建议修改：</b>{item.instruction}</p><div className="nv-location">{item.location}{item.image&&<button type="button" onClick={()=>setEvidence(item.image)}><ScanSearch size={13}/>查看问题截图<ArrowUpRight size={12}/></button>}</div></div></article>)}</div>
   </>}
   {stale?<p className="nv-status">这是旧版报告，请查看最新版本的审查结果。</p>:report.submitted?<p className="nv-status"><Check size={15}/>本报告已提交；修改后将重新审查新版。</p>:<footer><button className="vc-text-btn" disabled={busy} onClick={()=>{save(key,{...report,deferred:true});setExpanded(false);}}>暂不修改</button><button className="vc-btn" disabled={busy||!selected.length} onClick={()=>transfer(false)}><FilePenLine size={14}/>填入场景修改</button><button className="vc-btn primary" disabled={busy||!selected.length} onClick={()=>transfer(true)}>确认并发送修改{selected.length?`（${selected.length}）`:''}</button></footer>}
   <div className="nv-case-gallery"><button className="nv-cases-toggle" onClick={()=>setShowCases(!showCases)} aria-expanded={showCases}><ScanSearch size={15}/>看看真实审查还能发现什么<span>3 个案例</span><ChevronDown size={15}/></button>{showCases&&<><nav aria-label="审查案例">{examples.map((e,i)=><button key={e.course} aria-pressed={caseIndex===i} onClick={()=>setCaseIndex(i)}>{e.course.split(' · ')[0]}</button>)}</nav><strong>{example.title}</strong><p>{example.impact}</p><button className="nv-case-image" onClick={()=>setEvidence(example.image)} aria-label={`放大${example.course}改前改后截图`}><img src={'/review-evidence/'+example.image} alt={`${example.course}真实改前改后对比`}/></button><p><b>修改方案：</b>{example.fix}</p><small>取自 15 节课件复核记录 · 历史截图与结果，仅供查看，不会提交到当前课件。</small></>}</div>
  </>}
  {evidence&&createPortal(<div className="nv-evidence-mask" onClick={e=>{if(e.target===e.currentTarget)setEvidence(null);}}><section role="dialog" aria-modal="true" aria-label="真实复核截图"><header><strong>真实复核截图</strong><button autoFocus onClick={()=>setEvidence(null)} aria-label="关闭截图"><X size={20}/></button></header><img src={'/review-evidence/'+evidence} alt="课件历史复核截图"/><p>历史案例证据，不代表当前 Demo 或线上最新课件仍存在该问题。</p></section></div>,document.body)}
 </section>;
}
