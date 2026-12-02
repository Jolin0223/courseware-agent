import { useNextVersion, type DiscussionPlan } from './state';
import { useConversationStore } from '../../store/conversationStore';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { restoreVideoConversations } from '../VideoCourseware/workflow';
export async function restoreDiscussions(cancelled:()=>boolean){
 for(const store of [useNextVersion,useVideoCoursewareStore])if(!store.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=store.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 restoreVideoConversations();
 for(const saved of Object.values(useNextVersion.getState().history)){
  useConversationStore.setState(s=>{
   const existing=s.conversations.find(c=>c.id===saved.id);
   const additions=saved.messages.filter(m=>!existing?.messages.some(e=>e.id===m.id)).map(m=>({...m,timestamp:new Date(m.timestamp)}));
   if(!additions.length)return s;
   if(!existing)return {conversations:[{...saved,messages:additions,isPinned:false,isGenerating:false,waitingForUserAction:true},...s.conversations]};
   const messages=[...existing.messages];
   // Each saved user/assistant pair belongs before generation or after its reviewed version.
   for(let i=0;i<additions.length;i+=2){
    const pair=additions.slice(i,i+2),plan=pair.find(m=>m.type==='video-discussion')?.content as DiscussionPlan|undefined;
    const nextResult=messages.findIndex(m=>m.type==='courseware-result'&&typeof m.content==='object'&&'version' in m.content&&Number(String(m.content.version).replace('v',''))>(plan?.baseVersion??0));
    if(!plan?.projectId){const firstWorkflow=messages.findIndex(m=>m.type==='video-courseware-workflow');messages.splice(Math.max(0,firstWorkflow-1),0,...pair);}
    else if(nextResult>=0)messages.splice(nextResult,0,...pair);else messages.push(...pair);
   }
   return {conversations:s.conversations.map(c=>c.id===saved.id?{...c,messages}:c)};
  });
 }
}
