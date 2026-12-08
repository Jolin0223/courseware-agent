import { create } from 'zustand';
import { useConversationStore } from '../../store/conversationStore';
import { useNextVersion, type DiscussionPlan } from './state';
import { dialogueMarkdown } from './dialogueMarkdown';

export const useDialogueStream = create<{active:Record<string,string>}>()(()=>({active:{}}));
const timers = new Map<string, ReturnType<typeof setTimeout>>();
function save(plan:DiscussionPlan) {
  const chat = useConversationStore.getState();
  useConversationStore.setState({conversations:chat.conversations.map(c=>c.id===plan.conversationId ? {...c,messages:c.messages.map(m=>m.type==='video-discussion' && (m.content as DiscussionPlan).id===plan.id ? {...m,content:plan}:m)} : c)});
  const conversation=useConversationStore.getState().conversations.find(c=>c.id===plan.conversationId);
  if(conversation)useNextVersion.getState().remember(conversation);
}
function clear(plan:DiscussionPlan) {
  if(plan.id) {clearTimeout(timers.get(plan.id));timers.delete(plan.id);}
  useDialogueStream.setState(s=>{const active={...s.active};delete active[plan.conversationId];return {active};});
}
export function interruptDialogue(conversationId:string,status:'stopped'|'error'='stopped') {
  const id=useDialogueStream.getState().active[conversationId];
  const plan=useConversationStore.getState().conversations.find(c=>c.id===conversationId)?.messages.find(m=>m.type==='video-discussion'&&(m.content as DiscussionPlan).id===id)?.content as DiscussionPlan|undefined;
  if(!plan)return;
  clear(plan);save({...plan,stream:{status,body:plan.stream?.body||''}});
  useConversationStore.getState().setWaitingForUserAction(conversationId,false);
}
// Local chunk source only. Production replaces it with server delta events.
export function startDialogueStream(plan:DiscussionPlan) {
  if(!plan.id || useDialogueStream.getState().active[plan.conversationId])return;
  const id=plan.id;
  const full=dialogueMarkdown(plan.reply || {kind:'legacy',text:plan.proposal},plan.request);
  let offset=0;
  useDialogueStream.setState(s=>({active:{...s.active,[plan.conversationId]:id}}));
  save({...plan,stream:{status:'streaming',body:''}});
  const step=()=>{
    if(useDialogueStream.getState().active[plan.conversationId]!==id)return;
    offset=Math.min(full.length,offset+Math.max(12,Math.ceil(full.length/65)));
    const done=offset===full.length;
    save({...plan,stream:{status:done?'complete':'streaming',body:full.slice(0,offset)}});
    if(done){clear(plan);useConversationStore.getState().setWaitingForUserAction(plan.conversationId,Boolean(plan.reply?.confirmation));}
    else timers.set(id,setTimeout(step,65));
  };
  timers.set(id,setTimeout(step,250));
}
