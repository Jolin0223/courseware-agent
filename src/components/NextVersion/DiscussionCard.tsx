import { MessageCircle, FilePenLine } from 'lucide-react';
import type { DiscussionPlan } from './state';
import { handoff } from './state';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import toast from '../../utils/toast';
import './nextVersion.css';
export default function DiscussionCard({plan}:{plan:DiscussionPlan}) {
 const current=useVideoCoursewareStore(s=>plan.projectId?s.projects[plan.projectId]:undefined);
 const stale=Boolean(plan.projectId&&current?.revision!==plan.baseVersion);
 return <section className="nv-discussion">
  <header><MessageCircle size={18}/><strong>一起完善课件方案</strong><span>对话模式</span></header>
  <p className="nv-context">{plan.projectId?`基于第 ${plan.baseVersion} 版 · 已关联当前场景方案`:'基于本次需求与已选教学材料'}{plan.attachments.length?` · ${plan.attachments.length} 份材料`:''}</p>
  <div className="nv-proposal">{plan.proposal}</div>
  <details><summary>查看本轮方案依据（{plan.context.length} 条）</summary>{plan.context.map((v,i)=><p key={i}>{i+1}. {v}</p>)}</details>
  <footer><small>演示回复 · 可继续提出想法；讨论不会修改课件</small><button className="vc-btn primary" disabled={stale} onClick={()=>{
   if(handoff({conversationId:plan.conversationId,projectId:plan.projectId,baseVersion:plan.baseVersion,text:plan.proposal,attachments:plan.attachments}))toast('方案已填入生成模式，可编辑后发送');
  }}><FilePenLine size={15}/>{stale?'版本已更新，请重新讨论':'用此方案生成课件'}</button></footer>
 </section>;
}
