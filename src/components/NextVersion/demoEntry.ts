import {useNextVersion} from './state';
import { useConversationStore } from '../../store/conversationStore';
import { useVideoComposer, useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useCoursewareStore } from '../../store/coursewareStore';
import { useUIStore } from '../../store/uiStore';
import { wukongFixture } from '../../data/videoCourseware/fixtures';
import { buildVideoShots } from '../../data/videoCourseware/planning';
import { startVideoProject, finishVideoProject, ensureWorkflowMessage, restoreVideoConversations } from '../VideoCourseware/workflow';
import { createWindowClone, resolveVideoCloneSnapshot } from '../../utils/cloneWindow';
// A review deep link opens a single deterministic sample. Never seed other lessons or overwrite a teacher's project.
export async function openReview1222Demo(cancelled:()=>boolean,step:'outline'|'brand'|'words'|'home'|'partner'|'scenes'|'preview'|'discussion'='outline'){
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 restoreVideoConversations();
 if(step==='home'||step==='partner'){
  useNextVersion.getState().setPartner('new');
  useVideoComposer.getState().setFormat('video');useNextVersion.getState().setMode('new','discuss');
  useConversationStore.getState().setActiveConversation(null);useUIStore.getState().closePreview();return;
 }
 const prepared=['preview','scenes','discussion'].includes(step);
 const request=step==='brand'?'请用双语 PW 的 Cindy 和 Oscar 带三年级学生练习英语问候，两人轮流提问，再请同桌互换角色。':prepared?wukongFixture.request:step==='words'?'用盼盼带三年级学人教版上册第一单元英语单词，只教 book 和 ruler，配标准英音。':'用小低布布讲解妙笔三年级秋《甄女》，保留原文，讲清句意和通假字。';
 const key=(step==='outline'||step==='brand'?'courseware-review-brand-':'courseware-review-v13-')+step;
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 const title=step==='brand'?'Cindy 和 Oscar · 英语课堂':prepared?step==='preview'?'雨字头 · 课堂预览':step==='discussion'?'雨字头 · 讨论方案':'雨字头 · 场景方案':step==='words'?'盼盼 · 英语单词':'布布 · 《甄女》';
 const old=localStorage.getItem(key)||'';
 const saved=store.projects['video-'+old];
 const resume=saved?.request===request&&chat.conversations.some(x=>x.id===old);
 const cid=resume?old:chat.createNewConversation(title);
 if(!resume){
  startVideoProject(cid,request,prepared?wukongFixture.attachments:[],{contentFormat:'video'});
  localStorage.setItem(key,cid);
 }else chat.setActiveConversation(cid);
 const id='video-'+cid,p=useVideoCoursewareStore.getState().projects[id];
 if(prepared&&!resume){
  store.update(id,{shots:buildVideoShots(p),job:undefined,phase:step==='scenes'?'assets-review':'ready',outlineConfirmed:true,readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:p.segments.map(s=>s.id),readyPageIds:p.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
  if(step==='scenes')ensureWorkflowMessage(useVideoCoursewareStore.getState().projects[id],'assets');
  else finishVideoProject(id);
 }
 if(step==='discussion')useNextVersion.getState().setMode(cid,'discuss');
 if(step==='preview')useUIStore.getState().openPreview(p.coursewareId,'v1');
 else useUIStore.getState().closePreview();
 if(!resume)chat.renameConversation(cid,title);
 useUIStore.getState().setSidebarCollapsed(false);
}
export async function openNextVersionDemo(cancelled:()=>boolean,discussion=false){
 return openReview1222Demo(cancelled,discussion?'discussion':'scenes');
}

export async function openVideoCloneDemo(cancelled:()=>boolean, cloneImmediately=true){
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 const cid=chat.createNewConversation('源视频课件 · 悟空借芭蕉扇');
 startVideoProject(cid,wukongFixture.request,wukongFixture.attachments,{contentFormat:'video'});
 const id=`video-${cid}`,p=useVideoCoursewareStore.getState().projects[id];
 store.update(id,{shots:buildVideoShots(p),job:undefined,phase:'ready',readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:p.segments.map(s=>s.id),readyPageIds:p.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
 finishVideoProject(id);
 // Simulate v2 as latest published version, and v3 as an unpublished author draft to verify latest-published snapshot isolation
 finishVideoProject(id, undefined, '优化场景5搬石衔接提示，发布至集团资源库。');
 store.update(id,{
  publishedTargets:[{id:'pub-wukong-v2',name:'悟空借芭蕉扇',currentVersion:'v2',urlLabel:'集团资源库 · 已发布',resourceScope:'group',subject:'语文'}],
  publishedVersions:{v2:{publishTargetId:'pub-wukong-v2',isCurrentPublished:true}},
 });
 const latestProj=useVideoCoursewareStore.getState().projects[id];
 useCoursewareStore.getState().updateCourseware(latestProj.coursewareId,{isPublished:true,resourceScope:'group'});
 chat.renameConversation(cid,'悟空借芭蕉扇');
 if(!cloneImmediately){
  useUIStore.getState().closePreview();
  useUIStore.getState().setSidebarCollapsed(false);
  return;
 }
 const sourceCw=useCoursewareStore.getState().coursewares.find(c=>c.id===latestProj.coursewareId)!;
 const resolved=resolveVideoCloneSnapshot(sourceCw,undefined,true)!;
 const clone=createWindowClone({courseware:sourceCw,...resolved});
 useUIStore.getState().setSidebarCollapsed(false);
 useUIStore.getState().openPreview(clone.coursewareId,'v1');
}
