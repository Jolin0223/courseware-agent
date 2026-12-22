import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { videoProjectStorage } from '../../store/videoProjectStorage';
import type { UploadedAttachment, Conversation } from '../../types';
export interface DialogueDraft {
  text: string;
  edits?: Record<string,string>;
}
export interface DialogueReply {
  kind: string;
  topic?: string;
  choices?: string[];
  rewrite?: { original: string; revised: string; sceneId?: string };
  text: string;
  columns?: string[];
  rows?: string[][];
  draft?: DialogueDraft;
  confirmation?: boolean;
  cancelled?: boolean;
}
export interface DiscussionPlan {
  id?: string;
  stream?: { status: 'streaming' | 'complete' | 'stopped' | 'error'; body: string };
  reply?: DialogueReply;
  partner?: 'classic';
  discussion: true; conversationId: string; projectId?: string; baseVersion?: number;
  request: string; context: string[]; proposal: string; attachments: UploadedAttachment[];
}
export interface ComposerHandoff {
  source?: 'dialogue' | 'review';
  conversationId: string; projectId?: string; baseVersion?: number;
  text?: string; attachments?: UploadedAttachment[]; edits?: Record<string,string>;
  sceneImages?: Record<string, Array<{id:string; type:'image'; name:string; url:string}>>;
  keepDiscussion?: boolean;
  send?: boolean; accepted: boolean;
}
export const HANDOFF = 'courseware:plan-handoff';
export function handoff(detail: Omit<ComposerHandoff,'accepted'>) {
  const payload: ComposerHandoff = {...detail,accepted:false};
  window.dispatchEvent(new CustomEvent(HANDOFF,{detail:payload}));
  return payload.accepted;
}
export const useNextVersion = create<{
  history: Record<string, Pick<Conversation,'id'|'title'|'createdAt'|'messages'>>;
  remember:(conversation:Conversation)=>void;
  partners:Record<string,'classic'|'off'|undefined>;
  setPartner:(id:string,value?:'classic'|'off')=>void;
  modes: Record<string,'generate'|'discuss'>; videoChats: Record<string,boolean>;
  setMode:(id:string,mode:'generate'|'discuss')=>void;
  markVideo:(id:string)=>void;
}>()(persist((set)=>({partners:{},setPartner:(id,value)=>set(s=>({partners:{...s.partners,[id]:value}})),history:{},remember:conversation=>set(s=>({history:{...s.history,[conversation.id]:{id:conversation.id,title:conversation.title,createdAt:conversation.createdAt,messages:conversation.messages.filter(m=>m.type==='video-discussion'||(m.role==='user'&&typeof m.content==='object'&&'generationPreferences' in m.content&&m.content.generationPreferences?.interactionMode==='discuss'))}}})),modes:{},videoChats:{},setMode:(id,mode)=>set(s=>({modes:{...s.modes,[id]:mode}})),markVideo:id=>set(s=>({videoChats:{...s.videoChats,[id]:true}}))}),{name:'video-discussion-demo',storage:createJSONStorage(()=>videoProjectStorage),partialize:s=>({partners:Object.fromEntries(Object.entries(s.partners).filter(([id])=>id!=='new')),history:s.history,videoChats:s.videoChats,modes:Object.fromEntries(Object.entries(s.modes).filter(([id])=>id!=='new'))})}));

export function removeDiscussionHistory(id:string){
 useNextVersion.setState(s=>{
  const history={...s.history},modes={...s.modes},videoChats={...s.videoChats};
  delete history[id];delete modes[id];delete videoChats[id];
  const partners={...s.partners};delete partners[id];return {history,modes,videoChats,partners};
 });
}
export function renameDiscussionHistory(id:string,title:string){
 useNextVersion.setState(s=>s.history[id]?{history:{...s.history,[id]:{...s.history[id],title}}}:s);
}
