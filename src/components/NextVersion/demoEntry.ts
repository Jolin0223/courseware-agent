import {useNextVersion} from './state';
import { useConversationStore } from '../../store/conversationStore';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useCoursewareStore } from '../../store/coursewareStore';
import { useUIStore } from '../../store/uiStore';
import { wukongFixture } from '../../data/videoCourseware/fixtures';
import { buildVideoShots } from '../../data/videoCourseware/planning';
import { startVideoProject, finishVideoProject, ensureWorkflowMessage } from '../VideoCourseware/workflow';
import { createWindowClone, resolveVideoCloneSnapshot } from '../../utils/cloneWindow';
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

 // Also ensure a bilingual word-book auto-matched lesson sits in the sidebar for quick switching
 const enCid=chat.createNewConversation('盼盼 · 人教三上 Unit 1');
 startVideoProject(enCid,'用盼盼做一个讲人教版三年级上册第一单元单词的视频互动课件，配标准英音。',[],{contentFormat:'video'});
 const enId=`video-${enCid}`;
 const english=useVideoCoursewareStore.getState().projects[enId];
 const reviewOutline=(proj:typeof english,text:string[][])=>({
  framework:{...proj.framework,userRequirement:proj.request,designStyle:'大字号、短句，围绕主角与学习内容组织画面'},
  chapters:proj.chapters?.map((c,i)=>{const [title,content]=text[i]||text[text.length-1];return {...c,title,content,sourceContent:content}})
 });
 store.update(enId,{...reviewOutline(english,[
  ['认识新朋友','盼盼邀请大家走进第一单元，观察图片并说出已经认识的单词。'],
  ['听一听，跟着读','按本单元词表播放教研提供的标准发音。盼盼在词与词之间提示跟读。'],
  ['听音找图','先听标准发音，再选择图片。作答前隐藏答案文字。'],
  ['在情境中运用','盼盼给出生活情境，邀请学生用本单元词汇作答。'],
  ['回顾所学','用本单元词表回顾重点读音。'],
  ['课堂小结','选一个刚学的词，给同桌口头造句。']
 ]),title:'盼盼 · 人教三上 Unit 1',phase:'plan',job:undefined});
 chat.renameConversation(enCid,'盼盼 · 人教三上 Unit 1');

 // Active lesson: 小低布布 · 《甄女》小古文（纯自然语言自动匹配古诗文与 IP，无须手工挂载）
 const cid=chat.createNewConversation('小低布布 · 妙笔《甄女》');
 startVideoProject(cid,'用小低布布做一个讲《甄女》小古文的视频互动课件，讲清通假字和句意。',wukongFixture.attachments,{contentFormat:'video'});
 const id=`video-${cid}`,p=useVideoCoursewareStore.getState().projects[id];
 const basePatch={
  ...reviewOutline(p,[
   ['走近《甄女》','布布带着问题入场，邀请学生观察题目、猜测故事。'],
   ['听读原文','按教材核准的原文逐句朗读，学生跟随字幕感受停顿。'],
   ['读准关键字','对照教研注音与释义理解重点字。只讲教材已标注的通假字。'],
   ['理解句意','学生先试说句意，再对照核准译文，找出人物和行动。'],
   ['复述故事','布布邀请学生用自己的话复述，回顾易读错的字。'],
   ['课堂小结','说说帮助你读懂文章的一个关键词。']
  ]),
  title:'小低布布 · 妙笔《甄女》',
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
