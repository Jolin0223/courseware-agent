import {startResourceUpdate} from './sceneRevisionActions';
import {useVideoCoursewareStore} from '../../store/videoCoursewareStore';
import {useConversationStore} from '../../store/conversationStore';
import {useUIStore} from '../../store/uiStore';
import {wukongFixture} from '../../data/videoCourseware/fixtures';
import {buildVideoShots,materialsKey,videoPlanKey} from '../../data/videoCourseware/planning';
import {sceneSnapshot} from '../../data/videoCourseware/sceneRevision';
import {startVideoProject,finishVideoProject,confirmOutline,ensureWorkflowMessage} from './workflow';
import type {UserMaterialMessage} from '../../types';

export const failureDemoEntries={
 'failure-plan':'大纲出来前',
 'failure-outline':'大纲确认后',
 'failure-scenes':'场景方案确认后',
 'edit-failure':'输入框修改失败',
 'audio-failure':'替换音频失败',
} as const;
export type FailureDemoEntry=keyof typeof failureDemoEntries;
export const failureDemoAvailable=import.meta.env.DEV||['coursewareagent.chenjialing.cn','courseware-agent.pages.dev'].includes(location.hostname)||location.hostname.endsWith('.courseware-agent.pages.dev');
// An explicit demo entry creates a separate conversation and uses prepared local assets only.
export async function openFailureDemo(entry:FailureDemoEntry,cancelled:()=>boolean){
 if(!failureDemoAvailable)return;
 // Let React cancel the first StrictMode effect before creating any demo data.
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 const title=`${failureDemoEntries[entry]} · 交互演示`,cid=chat.createNewConversation(title);
 startVideoProject(cid,wukongFixture.request,wukongFixture.attachments,{contentFormat:'video'});
 const id=`video-${cid}`,initial=useVideoCoursewareStore.getState().projects[id];
 if(entry==='failure-plan'||entry==='failure-outline'){
  if(entry==='failure-outline'){
   store.update(id,{phase:'plan',job:undefined});
   if(!confirmOutline(id))throw new Error('Demo outline could not be confirmed');
  }
  store.update(id,{phase:'failed',error:entry==='failure-plan'?'模型输出结构无效':'场景规划输出格式无效'});
  chat.setWaitingForUserAction(cid,true);useUIStore.getState().closePreview();return;
 }

 store.update(id,{shots:buildVideoShots(initial),job:undefined,phase:'ready',readyAssetIds:initial.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:initial.segments.map(s=>s.id),readyPageIds:initial.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
 if(entry==='failure-scenes'){
  const ready=useVideoCoursewareStore.getState().projects[id];
  store.update(id,{approvedMaterialsKey:materialsKey(ready),approvedPlanKey:videoPlanKey(ready)});
  ensureWorkflowMessage(useVideoCoursewareStore.getState().projects[id],'video-plan');
  chat.addUserMessage(cid,'确认全部场景方案，生成课件。');
  ensureWorkflowMessage(useVideoCoursewareStore.getState().projects[id],'production');
  store.start(id,'scenes');store.update(id,{phase:'failed',error:'整课产物检查未通过'});
  chat.setWaitingForUserAction(cid,true);useUIStore.getState().closePreview();return;
 }
 // The delivered lesson is the prepared Wukong demo, not a newly generated result.
 finishVideoProject(id);
 chat.renameConversation(cid,title);
 const p=useVideoCoursewareStore.getState().projects[id];
 if(entry==='audio-failure'){
  const draft=structuredClone(p),audio=draft.assets.filter(a=>a.kind==='audio'&&a.url&&a.segmentIds.length),selected=audio[0],replacement=audio.find(a=>a.url!==selected?.url);
  if(!selected||!replacement)throw new Error('Demo audio is missing');
  selected.url=replacement.url;selected.seconds=replacement.seconds;
  const error=startResourceUpdate(id,draft,selected.segmentIds);
  if(error)throw new Error(error);
  const current=useVideoCoursewareStore.getState().projects[id],revision=current.sceneRevisions!['resource-update'];
  store.update(id,{sceneRevisions:{...current.sceneRevisions,'resource-update':{...revision,status:'failed',error:'HTML上传失败'}},workflowEvents:current.workflowEvents?.map(e=>e.runId===revision.id?{...e,status:'failed',error:'HTML上传失败'}:e)});
  chat.setWaitingForUserAction(cid,true);useUIStore.getState().setSidebarCollapsed(false);return;
 }

 const scenes=p.segments.slice(0,2),requests=['开场文字再大一点，方便学生看清。','把这一场的讲解改得简短一些。'];
 const images=p.assets.filter(a=>a.kind==='image'&&a.url),sceneImageId=`scene-reference-${scenes[0].id}-demo-image`;
 const directText='整体配色参考下面这张图，文字保持清晰。';
 const content:UserMaterialMessage={
  text:scenes.map((s,i)=>`场景「${s.title}」：${requests[i]}`).join('\n')+'\n直接描述的修改要求：'+directText,
  displayText:directText,
  sceneEdits:scenes.map((s,i)=>({sceneId:s.id,sceneNumber:i+1,sceneTitle:s.title,instruction:requests[i],attachmentIds:i===0?[sceneImageId]:[]})),
  sceneEditIds:scenes.map(s=>s.id),sceneEditRequests:Object.fromEntries(scenes.map((s,i)=>[s.id,requests[i]])),
  attachments:[{id:sceneImageId,type:'image',name:'开场参考图.png',url:images[0].url},{id:'demo-general-image',type:'image',name:'整体配色参考图.png',url:images[1].url}],
  generationPreferences:{contentFormat:'video'}
 };
 chat.addUserMessage(cid,content);
 const message=useConversationStore.getState().conversations.find(c=>c.id===cid)!.messages.at(-1)!;
 const startedAt=Date.now();
 store.update(id,{submittedEdits:[{baseVersion:p.revision,message:structuredClone(message)}],pendingEdit:content.text,courseDraft:{baseVersion:p.revision,messageId:message.id,snapshot:sceneSnapshot(p),composition:structuredClone(p.composition),sceneIds:scenes.map(s=>s.id),instruction:content.text,status:'failed',startedAt,error:'完整执行次数已用尽'}});
 chat.addAssistantMessage(cid,{videoProjectId:id,stage:'revision-progress',runId:String(startedAt),baseVersion:p.revision},'video-courseware-workflow');
 chat.setWaitingForUserAction(cid,true);
 useUIStore.getState().setSidebarCollapsed(false);
}
