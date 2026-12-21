import {useNextVersion} from './state';
import { useConversationStore } from '../../store/conversationStore';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useCoursewareStore } from '../../store/coursewareStore';
import { useUIStore } from '../../store/uiStore';
import { wukongFixture } from '../../data/videoCourseware/fixtures';
import { buildVideoShots } from '../../data/videoCourseware/planning';
import { startVideoProject, finishVideoProject, ensureWorkflowMessage } from '../VideoCourseware/workflow';
import { createWindowClone, resolveVideoCloneSnapshot } from '../../utils/cloneWindow';
import { CLASSIC_TEXT_CATALOG, classicTextToSource } from '../../data/classicTexts';
let review1222Run: Promise<void> | null = null;
export async function openReview1222Demo(cancelled:()=>boolean, step:'outline'|'scenes'|'preview'='outline'){
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 if(review1222Run){
  await review1222Run;
  if(cancelled())return;
 }
 const applyState=()=>{
  const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
  const existingActive=chat.conversations.find(c=>c.title==='小低布布 · 妙笔《甄女》');
  if(existingActive){
   chat.setActiveConversation(existingActive.id);
   const existingProj=Object.values(store.projects).find(p=>p.conversationId===existingActive.id);
   if(existingProj){
    if(step==='preview'&&existingProj.coursewareId){
     if(!existingProj.resultMessages.length){
      store.update(existingProj.id,{shots:buildVideoShots(existingProj),job:undefined,phase:'ready',outlineConfirmed:true,readyAssetIds:existingProj.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:existingProj.segments.map(s=>s.id),readyPageIds:existingProj.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
      finishVideoProject(existingProj.id);
     }
     useUIStore.getState().openPreview(existingProj.coursewareId,'v1');
    }else if(step==='scenes'){
     store.update(existingProj.id,{shots:buildVideoShots(existingProj),job:undefined,phase:'assets-review',outlineConfirmed:true,readyAssetIds:existingProj.assets.filter(a=>a.url).map(a=>a.id)});
     if(!useVideoCoursewareStore.getState().projects[existingProj.id]?.workflowRuns?.assets)ensureWorkflowMessage(useVideoCoursewareStore.getState().projects[existingProj.id],'assets');
     useUIStore.getState().closePreview();
    }else{
     store.update(existingProj.id,{phase:'plan',job:undefined});
     useUIStore.getState().closePreview();
    }
   }
   useUIStore.getState().setSidebarCollapsed(false);
   return true;
  }
  return false;
 };
 if(applyState())return;
 let release!:()=>void;
 review1222Run=new Promise<void>(r=>{release=r;});
 try{
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 // Also ensure a ready wukong lesson sits in the sidebar for quick switching
 const readyCid=chat.createNewConversation('雨字头的秘密 · 视频课件');
 startVideoProject(readyCid,wukongFixture.request,wukongFixture.attachments,{contentFormat:'video'});
 const readyId=`video-${readyCid}`,rp=useVideoCoursewareStore.getState().projects[readyId];
 store.update(readyId,{shots:buildVideoShots(rp),job:undefined,phase:'ready',readyAssetIds:rp.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:rp.segments.map(s=>s.id),readyPageIds:rp.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
 finishVideoProject(readyId);
 chat.renameConversation(readyCid,'雨字头的秘密 · 视频课件');

 // Active lesson: 小低布布与妙笔《甄女》
 const classicSource=classicTextToSource(CLASSIC_TEXT_CATALOG[0],'classic-gw009-review');
 const cid=chat.createNewConversation('小低布布 · 妙笔《甄女》');
 startVideoProject(cid,'用小低布布讲解妙笔三年级秋《甄女》，保留原文和通假字注音。',[
  ...wukongFixture.attachments,
  {id:classicSource.id,type:'classic-text',name:classicSource.name,teachingSource:classicSource},
 ],{contentFormat:'video'});
 const id=`video-${cid}`,p=useVideoCoursewareStore.getState().projects[id];
 const patchedSpeakers=p.speakers.map((s,idx)=>idx===0?{...s,name:'布布',ipRoleId:'bubu' as const,ipStage:'lower' as const,voiceName:'待补录（可先选临时声）'}:s);
 const basePatch={
  title:'小低布布 · 妙笔《甄女》',
  speakers:patchedSpeakers,
  ipBindings:[{ipRoleId:'bubu' as const,stage:'lower' as const,tempVoice:false}],
  attachments:[
   ...p.attachments,
   {id:classicSource.id,type:'classic-text' as const,name:classicSource.name,teachingSource:classicSource},
  ],
 };
 if(step==='outline'){
  store.update(id,{...basePatch,phase:'plan',job:undefined});
  useUIStore.getState().closePreview();
 }else if(step==='scenes'){
  store.update(id,{...basePatch,shots:buildVideoShots(p),job:undefined,phase:'assets-review',outlineConfirmed:true,readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id)});
  ensureWorkflowMessage(useVideoCoursewareStore.getState().projects[id],'assets');
  useUIStore.getState().closePreview();
 }else{
  store.update(id,{...basePatch,shots:buildVideoShots(p),job:undefined,phase:'ready',outlineConfirmed:true,readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:p.segments.map(s=>s.id),readyPageIds:p.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
  finishVideoProject(id);
  const doneProj=useVideoCoursewareStore.getState().projects[id];
  useUIStore.getState().openPreview(doneProj.coursewareId,'v1');
 }
 chat.renameConversation(cid,'小低布布 · 妙笔《甄女》');
 useUIStore.getState().setSidebarCollapsed(false);
 }finally{
  review1222Run=null;
  release();
 }
}
export async function openNextVersionDemo(cancelled:()=>boolean, discussion=false){
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 const cid=chat.createNewConversation('雨字头的秘密 · 视频课件');
 startVideoProject(cid,wukongFixture.request,wukongFixture.attachments,{contentFormat:'video'});
 const id=`video-${cid}`,p=useVideoCoursewareStore.getState().projects[id];
 store.update(id,{shots:buildVideoShots(p),job:undefined,phase:'ready',readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:p.segments.map(s=>s.id),readyPageIds:p.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
 finishVideoProject(id);if(discussion)useNextVersion.getState().setMode(cid,'discuss');chat.renameConversation(cid,'雨字头的秘密 · 视频课件');useUIStore.getState().closePreview();useUIStore.getState().setSidebarCollapsed(false);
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
