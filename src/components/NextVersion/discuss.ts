import { startDialogueStream, useDialogueStream } from './dialogueStream';
import { replyToDialogue } from './dialogueReply';
import type { UploadedAttachment } from '../../types';
import type { VideoProject } from '../../data/videoCourseware/model';
import type { DiscussionPlan } from './state';
import { useNextVersion } from './state';
import { useConversationStore } from '../../store/conversationStore';
// Deterministic UI fixture. No model or automatic content review is claimed here.
export function discuss(conversationId:string,request:string,attachments:UploadedAttachment[],project?:VideoProject){
 if(useDialogueStream.getState().active[conversationId])return;
 const chat=useConversationStore.getState();
 const previous=chat.conversations.find(c=>c.id===conversationId)?.messages.filter(m=>m.type==='video-discussion').map(m=>m.content as DiscussionPlan).findLast(p=>!p.stream||p.stream.status==='complete');
 const context=[...previous?.context||[],request];
 const allAttachments=Array.from(new Map([...project?.attachments||[],...previous?.attachments||[],...attachments].map(a=>[a.id,a])).values());
 const reply = replyToDialogue(request, previous, project, allAttachments);
 const plan:DiscussionPlan = {
  id:crypto.randomUUID(), discussion:true, conversationId, projectId:project?.id,
  baseVersion:project?.revision, request, context, proposal:reply.text, reply, attachments:allAttachments,
 };
 useNextVersion.getState().markVideo(conversationId);useNextVersion.getState().setMode(conversationId,'discuss');
 chat.addUserMessage(conversationId,{text:request,attachments,generationPreferences:{contentFormat:'video',interactionMode:'discuss'}});
 chat.addAssistantMessage(conversationId,plan,'video-discussion');
 chat.setWaitingForUserAction(conversationId,false);
 startDialogueStream(plan);
 useNextVersion.getState().remember(useConversationStore.getState().conversations.find(c=>c.id===conversationId)!);
}
