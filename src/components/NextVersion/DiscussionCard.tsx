import {discuss} from './discuss';
import {partnerName} from './classicPartner';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { dialogueMarkdown } from './dialogueMarkdown';
import { useDialogueStream, startDialogueStream } from './dialogueStream';
import { useState } from 'react';
import { Copy, Check, Pencil, BookOpen, ArrowRight, RefreshCw } from 'lucide-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DiscussionPlan } from './state';
import { handoff, useNextVersion } from './state';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useConversationStore } from '../../store/conversationStore';
import toast from '../../utils/toast';
import './dialogue.css';

const useActions = create<{editing:Record<string,boolean>;sent:Record<string,boolean>;mark:(id:string)=>void}>()(persist(set=>({
 editing:{},sent:{}, mark:id=>set(s=>({sent:{...s.sent,[id]:true}})),
}),{name:'dialogue-confirmations'}));

export default function DiscussionCard({plan}:{plan:DiscussionPlan}) {
 const current=useVideoCoursewareStore(s=>plan.projectId?s.projects[plan.projectId]:Object.values(s.projects).find(p=>p.conversationId===plan.conversationId));
 const latest=useConversationStore(s=>s.conversations.find(c=>c.id===plan.conversationId)?.messages.filter(m=>m.type==='video-discussion').at(-1)?.content as DiscussionPlan|undefined);
 const sent=useActions(s=>Boolean(plan.id && s.sent[plan.id]));
 const editing=useActions(s=>Boolean(plan.id && s.editing[plan.id]));
 const [copied,setCopied]=useState(false);
 const stale=Boolean(plan.projectId ? !current || current.revision!==plan.baseVersion : current);
 const superseded=Boolean(plan.id && latest?.id!==plan.id);
 const reply=plan.reply || {kind:'legacy',text:plan.proposal};
 const active=useDialogueStream(s=>s.active[plan.conversationId]===plan.id && Boolean(plan.id));
 const interrupted=Boolean(plan.stream?.status==='streaming' && !active);
 const streaming=Boolean(plan.stream?.status==='streaming' && active);
 const complete=!plan.stream || plan.stream.status==='complete';
 const text=plan.stream?.body ?? dialogueMarkdown(reply,plan.request);
 const selected=useNextVersion(s=>s.partners[plan.conversationId]);
 const disabled=editing||stale||superseded||sent||!complete;
 const canChange=plan.partner==='classic'&&selected==='classic'&&reply.draft?.text.includes('替甄女接话');
 const transfer=(send:boolean)=>{
  if(disabled||!reply.draft)return;
  const accepted=handoff({
   source:'dialogue',
   conversationId:plan.conversationId,projectId:plan.projectId,baseVersion:plan.baseVersion,
   text:reply.draft.edits ? undefined : reply.draft.text,edits:reply.draft.edits,
   attachments:plan.attachments,send,keepDiscussion:send,
  });
  if(accepted){
   useConversationStore.getState().setWaitingForUserAction(plan.conversationId,false);
   if(plan.id){
    const id=plan.id;
    if(send)useActions.getState().mark(id);
    else useActions.setState(s=>({editing:{...s.editing,[id]:true}}));
   }
   toast(send?'已提交，开始处理':'已填入输入区，可以继续编辑');
  }
 };
 return <section className={'nv-dialogue'+(plan.partner?' nv-partner-reply':'')} data-stream-state={streaming?'streaming':interrupted?'interrupted':plan.stream?.status||'complete'} aria-label="AI 对话回复">
  {plan.partner&&<div className="nv-byline"><BookOpen size={17}/>{partnerName}</div>}
  {plan.projectId && <div className="nv-dialogue-context">基于第 {plan.baseVersion} 版课件</div>}
  <div className="nv-dialogue-text" aria-busy={streaming}>
   <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{img:()=>null, a:({children})=><span>{children}</span>}}>{text}</ReactMarkdown>
   {streaming && <span className="nv-stream-status" role="status">{text?'正在回答…':'正在思考…'}</span>}
  </div>
  {(interrupted || plan.stream?.status==='stopped' || plan.stream?.status==='error') && <div className="nv-stream-status" role="status">
   {plan.stream?.status==='stopped'?'已停止回答': '回答中断，已保留收到的内容'}
   {!superseded && !stale && <button onClick={()=>startDialogueStream(plan)}>重新回答</button>}
  </div>}
  {complete && reply.confirmation && reply.draft && <div className="nv-execution" aria-label="执行确认">
   <strong>{plan.projectId?'确认这次修改':'确认生成内容'}</strong>
   {reply.draft.edits ? <div className="nv-execution-changes">{Object.entries(reply.draft.edits).map(([id,instruction])=><div key={id}>
    <b>{current?.segments.some(s=>s.id===id) ? '第 '+(current.segments.findIndex(s=>s.id===id)+1)+' 场 · '+current.segments.find(s=>s.id===id)?.title : '原场景已变更'}</b><p>{instruction}</p>
   </div>)}</div> : <p className="nv-execution-changes">{reply.draft.text}</p>}
   {!!plan.attachments.length && <p>随本次提交的材料 · {plan.attachments.map(a=>a.name).join('、')}</p>}
   {disabled ? <div className="nv-execution-status">{sent?'已提交':editing?'已填入编辑区，请在编辑区核对后发送':stale?'课件版本已更新，请基于新版重新确认':'后续讨论已更新，请确认最新内容'}</div> :
    <div className="nv-execution-buttons">
     <button className="vc-btn" onClick={()=>transfer(false)}><Pencil size={14}/>继续编辑</button>
     <button className="vc-btn primary" onClick={()=>transfer(true)}>{plan.projectId?'确认修改':'确认生成课件'}</button>
    </div>}
  </div>}
  {!streaming && text && <div className="nv-dialogue-actions">
   {complete&&!disabled&&reply.kind==='reading'&&reply.draft&&!reply.confirmation&&<button className="nv-adopt" onClick={()=>transfer(false)}>带入生成课件<ArrowRight size={15}/></button>}
   {complete&&!disabled&&canChange&&<button className="nv-again" onClick={()=>discuss(plan.conversationId,'把接话换成分角色朗读，保留教学目标和画面。',[])}><RefreshCw size={14}/>换成分角色朗读</button>}
   {complete&&plan.partner&&reply.draft&&disabled&&<span className="nv-past">{stale?'已进入课件确认':superseded?'已有更新的讨论':'已带入生成课件'}</span>}
   <button aria-label="复制回复"  onClick={async()=>{
    try{await navigator.clipboard.writeText(text);setCopied(true)}catch{toast('复制失败，请选择文本复制')}
   }}>{copied?<Check size={14}/>:<Copy size={14}/>} {copied?'已复制':'复制'}</button>
  </div>}
 </section>;
}
