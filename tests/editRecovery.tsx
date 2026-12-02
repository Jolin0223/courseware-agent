// @ts-nocheck -- isolated integration fixture for the real composer and recovery action.
import React from 'react';import {createRoot} from 'react-dom/client';
import ChatInput from '../src/components/Generator/ChatInput';
import TaskFailureReply from '../src/components/VideoCourseware/TaskFailureReply';
import {restoreFailedEdit,inputFailureRequest} from '../src/components/VideoCourseware/restoreFailedEdit';
import {useVideoCoursewareStore as store} from '../src/store/videoCoursewareStore';
import {useConversationStore as chat} from '../src/store/conversationStore';
import {wukongFixture as f} from '../src/data/videoCourseware/fixtures';
import {defaultPlayback} from '../src/data/videoCourseware/model';
import {sceneSnapshot} from '../src/data/videoCourseware/sceneRevision';
import '../src/index.css';
await store.persist.rehydrate();
const cid=chat.getState().createNewConversation('修改恢复验收'),id='edit-recovery-test';
const p={...f,id,conversationId:cid,workflowVersion:5,coursewareId:0,preferences:{},composition:defaultPlayback,revision:2,resultMessages:[{id:'v1',version:1,html:'old'},{id:'v2',version:2,html:'current'}],phase:'ready',readyAssetIds:[],publishedVersions:{v2:{isCurrentPublished:true}}};
const sid=p.segments[0].id;
const content={text:'原始完整要求',displayText:'把整体亮度提高',sceneEdits:[{sceneId:sid,sceneNumber:1,sceneTitle:p.segments[0].title,instruction:'把开场改成晴天',attachmentIds:['scene-reference-'+sid+'-ref1']}],attachments:[{id:'scene-reference-'+sid+'-ref1',type:'image',name:'场景参考图',url:'/images/courseware-agent-favicon.png'},{id:'general-image',type:'image',name:'整体参考图',url:'/images/courseware-agent-favicon.png'}]};
chat.getState().addUserMessage(cid,content);
const m=chat.getState().conversations.find(c=>c.id===cid).messages.at(-1);
chat.getState().addAssistantMessage(cid,{videoProjectId:id,stage:'revision-progress',runId:'123'},'video-courseware-workflow');
store.getState().put({...p,pendingEdit:content.text,pendingEditAttachments:content.attachments,submittedEdits:[{baseVersion:2,message:m}],courseDraft:{baseVersion:2,messageId:m.id,snapshot:sceneSnapshot(p),composition:p.composition,sceneIds:[sid],instruction:content.text,status:'failed',startedAt:123,error:'完整执行次数已用尽'}});
window.store=store;window.chat=chat;window.sent=[];window.recover=()=>restoreFailedEdit(id);window.original=JSON.stringify({revision:p.revision,results:p.resultMessages,published:p.publishedVersions,assets:p.assets});
function Fixture(){const p=store(s=>s.projects[id]);return <main style={{maxWidth:1000,margin:'40px auto'}}><TaskFailureReply editing error="完整执行次数已用尽" onRetry={()=>restoreFailedEdit(id)}/><ChatInput onSend={(...args)=>window.sent.push(args)}/><p data-status>{p.courseDraft?.status||'editable'}</p></main>}
window.fixtureRoot?.unmount();window.fixtureRoot=createRoot(document.getElementById('root')!);window.fixtureRoot.render(<Fixture/>);

import {retryResourceUpdate} from '../src/components/VideoCourseware/sceneRevisionActions';
window.verifyDirectResourceRetry=()=>{
 const r={id:'direct-audio',status:'failed',baseVersion:2,sourceVersion:2,scope:'shared',sceneId:sid,base:sceneSnapshot(p),draft:sceneSnapshot(p),candidate:sceneSnapshot(p),composition:p.composition,candidateComposition:p.composition,affectedSceneIds:[sid]};
 store.getState().update(id,{...p,courseDraft:undefined,sceneRevisions:{'resource-update':r},workflowEvents:[{runId:r.id,status:'failed',stage:'resource-update',confirmation:'替换了音频'}]});
 const first=retryResourceUpdate(id,r.id),second=retryResourceUpdate(id,r.id),current=store.getState().projects[id];
 const preserved=JSON.stringify(current.sceneRevisions['resource-update'].draft)===JSON.stringify(r.draft)&&JSON.stringify(current.sceneRevisions['resource-update'].candidate)===JSON.stringify(r.candidate)&&current.sceneRevisions['resource-update'].affectedSceneIds[0]===sid&&current.workflowEvents[0].status==='generating'&&current.revision===2&&current.resultMessages.length===2;
 store.getState().update(id,{revision:3,sceneRevisions:{'resource-update':r}});
 return {first,second,preserved,stale:retryResourceUpdate(id,r.id)};
};

window.verifyInputScope=()=>{
 const draft={baseVersion:2,messageId:m.id,snapshot:sceneSnapshot(p),composition:p.composition,sceneIds:[sid],instruction:content.text,status:'failed'};
 return {input:!!inputFailureRequest({...p,courseDraft:draft,submittedEdits:[{baseVersion:2,message:m}]}),savedScene:!!inputFailureRequest({...p,courseDraft:draft,submittedEdits:[{baseVersion:2,message:{...m,content:{...content,sceneSubmission:{scenes:[]}}}}]})};
};
