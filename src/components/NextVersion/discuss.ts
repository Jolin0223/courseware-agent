import type { UploadedAttachment } from '../../types';
import type { VideoProject } from '../../data/videoCourseware/model';
import type { DiscussionPlan } from './state';
import { useNextVersion } from './state';
import { useConversationStore } from '../../store/conversationStore';
// Deterministic UI fixture. No model or automatic content review is claimed here.
export function discuss(conversationId:string,request:string,attachments:UploadedAttachment[],project?:VideoProject){
 const chat=useConversationStore.getState();
 const previous=chat.conversations.find(c=>c.id===conversationId)?.messages.filter(m=>m.type==='video-discussion').at(-1)?.content as DiscussionPlan|undefined;
 const context=[...previous?.context||[],request];
 const allAttachments=Array.from(new Map([...project?.attachments||[],...previous?.attachments||[],...attachments].map(a=>[a.id,a])).values());
 const words=allAttachments.flatMap(a=>a.teachingSource?.wordItems||[]);
 const target=project?`「${project.title || '当前课件'}」`:words.length?`「${words.map(w=>w.word).join('、')}」词汇课`:context[0];
 const proposal=[`优化目标：${target}`,`本轮要求：${request}`,
  previous?`前面已讨论的要求继续保留：${context.slice(0,-1).join('；')}`:'',
  project?`1. 开场「${project.segments[0]?.title}」：用一句角色任务交代目标，把操作说明放到实际互动前。`:'1. 用一个简短故事引入学习目标，先让学生知道要帮助角色完成什么任务。',
  '2. 互动环节：每次只呈现一个任务；先演示再尝试，答错给具体提示并允许重试，答对用简短反馈继续推进。',
  '3. 视频与互动衔接：视频自然结束后再开放操作；字幕避开关键物体，场景切换时清理上一场提示。',
  words.length?`4. 教学词汇限定为：${words.map(w=>`${w.word}（${w.meaning}）`).join('、')}。`:'4. 保留现有教学目标、角色和知识内容，只调整本轮明确提出的部分。',
 ].filter(Boolean).join('\n\n');
 const plan:DiscussionPlan={discussion:true,conversationId,projectId:project?.id,baseVersion:project?.revision,request,context,proposal,attachments:allAttachments};
 useNextVersion.getState().markVideo(conversationId);useNextVersion.getState().setMode(conversationId,'discuss');
 chat.addUserMessage(conversationId,{text:request,attachments,generationPreferences:{contentFormat:'video',interactionMode:'discuss'}});
 chat.addAssistantMessage(conversationId,plan,'video-discussion');
 chat.setWaitingForUserAction(conversationId,true);
 useNextVersion.getState().remember(useConversationStore.getState().conversations.find(c=>c.id===conversationId)!);
}
