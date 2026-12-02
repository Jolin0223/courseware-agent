import type { UserMaterialMessage } from '../../types';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useConversationStore } from '../../store/conversationStore';
import { taskFailureCopy } from './taskFailureCopy';
import toast from '../../utils/toast';

export const RESTORE_FAILED_EDIT = 'courseware:restore-failed-edit';
export interface RestoreEditDetail { projectId:string; message:UserMaterialMessage; accepted:boolean; }

// Only input-submitted edits have editable request text and attachment associations.
// Saved scene plans and resource replacements keep their own retry action.
export function inputFailureRequest(p:VideoProject):UserMaterialMessage|undefined {
 const draft=p.courseDraft;
 const submitted=draft?.messageId?p.submittedEdits?.find(e=>e.message.id===draft.messageId):p.submittedEdits?.at(-1);
 const content=submitted?.message.content;
 if(!draft||submitted?.baseVersion!==draft.baseVersion||typeof content!=='object'||!('text' in content)||content.sceneSubmission)return;
 if(!draft.messageId&&draft.instruction!==content.text)return;
 return content;
}

export function restoreFailedEdit(projectId:string):boolean {
 const store=useVideoCoursewareStore.getState(),p=store.projects[projectId];
 if(!p||p.phase!=='ready'||p.job||Object.values(p.sceneRevisions||{}).some(r=>r.status==='generating'))return false;
 const draft=p.courseDraft,original=inputFailureRequest(p);
 if(!draft||draft.status!=='failed'||draft.baseVersion!==p.revision||!original){
  toast('当前修改状态已变化，请查看最新版本后再调整');return false;
 }
 const detail:RestoreEditDetail={projectId,message:structuredClone(original),accepted:false};
 window.dispatchEvent(new CustomEvent(RESTORE_FAILED_EDIT,{detail}));
 if(!detail.accepted)return false;
 store.update(projectId,{pendingEdit:undefined,pendingEditAttachments:undefined,courseDraft:undefined});
 // Keep the existing failure wording; restoring the composer adds no new assistant reply.
 useConversationStore.setState(s=>({conversations:s.conversations.map(c=>c.id===p.conversationId?{...c,isGenerating:false,waitingForUserAction:true,messages:c.messages.map(m=>typeof m.content==='object'&&'runId' in m.content&&m.content.runId===String(draft.startedAt)?{...m,type:'text' as const,content:taskFailureCopy(draft.error||'',true)}:m)}:c)}));
 return true;
}
