import { useConversationStore } from '../../store/conversationStore';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { useUIStore } from '../../store/uiStore';
import { wukongFixture } from '../../data/videoCourseware/fixtures';
import { buildVideoShots } from '../../data/videoCourseware/planning';
import { startVideoProject, finishVideoProject } from '../VideoCourseware/workflow';
export async function openNextVersionDemo(cancelled:()=>boolean){
 await Promise.resolve();
 if(!useVideoCoursewareStore.persist.hasHydrated())await new Promise<void>(resolve=>{const stop=useVideoCoursewareStore.persist.onFinishHydration(()=>{stop();resolve();});});
 if(cancelled())return;
 const chat=useConversationStore.getState(),store=useVideoCoursewareStore.getState();
 const cid=chat.createNewConversation('下一版本 · 对话与审查演示');
 startVideoProject(cid,wukongFixture.request,wukongFixture.attachments,{contentFormat:'video'});
 const id=`video-${cid}`,p=useVideoCoursewareStore.getState().projects[id];
 store.update(id,{shots:buildVideoShots(p),job:undefined,phase:'ready',readyAssetIds:p.assets.filter(a=>a.url).map(a=>a.id),readySceneIds:p.segments.map(s=>s.id),readyPageIds:p.segments.filter(s=>s.kind!=='video').map(s=>s.id)});
 finishVideoProject(id);chat.renameConversation(cid,'下一版本 · 对话与审查演示');useUIStore.getState().closePreview();useUIStore.getState().setSidebarCollapsed(false);
}
