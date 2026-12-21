import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import type {VideoProject} from '../../data/videoCourseware/model';
import {useVideoCoursewareStore} from '../../store/videoCoursewareStore';
import {reviewSuggestions} from './reviewSuggestions';
// The review prototype is parked. Do not schedule work, surface cached reports or prompt at publish.
export const autoReviewEnabled = false;
export type Report={status:'checking'|'ready'|'superseded'|'limited';selected:string[];itemIds:string[];pendingIds:string[];submittedIds?:string[];submitted?:boolean;deferred?:boolean};
export const useReports=create<{reports:Record<string,Report>;save:(key:string,report:Report)=>void}>()(persist(set=>({reports:{},save:(key,report)=>set(s=>({reports:{...s.reports,[key]:report}}))}),{name:'next-video-review-v3'}));
export const useReviewDrafts=create<{drafts:Record<string,{hasContent:boolean;sceneIds:string[]}>}>()(()=>({drafts:{}}));
const jobs=new Map<string,ReturnType<typeof setTimeout>>();
export const recommended=(id:string)=>['stones','reward','instruction','retry','targets','feedback'].includes(id);
// Demo report source. Execution is independent of whether the report is expanded.
export function carryReviewToSettingsVersion(project: VideoProject, prevVersion: number, nextVersion: number) {
 if(!autoReviewEnabled)return;
 const prevKey = `${project.id}:${prevVersion}`;
 const nextKey = `${project.id}:${nextVersion}`;
 const timer = jobs.get(prevKey);
 if (timer) { clearTimeout(timer); jobs.delete(prevKey); }
 const prev = useReports.getState().reports[prevKey];
 if (!prev) return;
 useReports.getState().save(prevKey, { ...prev, status: 'superseded' });
 const readyStatus = prev.status === 'checking' ? (project.segments.length > 0 ? 'ready' : 'limited') : prev.status;
 useReports.getState().save(nextKey, {
  ...prev,
  status: readyStatus === 'superseded' ? 'ready' : readyStatus,
  submitted: false,
  selected: prev.selected.length ? prev.selected : prev.itemIds.filter(recommended),
 });
}

export function scheduleReview(project:VideoProject){
 if(!autoReviewEnabled)return;
 if(!project.revision||project.workflowVersion!==5)return;
 if(project.clonedFrom && project.revision===1)return;
 const latestResult=project.resultMessages.find(r=>r.version===project.revision);
 if(latestResult?.settingsOnly)return;
 const key=`${project.id}:${project.revision}`;
 const prior=useReports.getState().reports[key];
 if(prior && prior.status!=='checking')return;
 if(jobs.has(key))return;
 for(const [oldKey,timer] of jobs)if(oldKey.startsWith(project.id+':')&&oldKey!==key){
  clearTimeout(timer);jobs.delete(oldKey);const old=useReports.getState().reports[oldKey];
  if(old)useReports.getState().save(oldKey,{...old,status:'superseded'});
 }
 const items=reviewSuggestions(project);
 const previous=useReports.getState().reports[`${project.id}:${project.revision-1}`];
 const old=project.resultMessages.find(r=>r.version===project.revision-1)?.snapshot;
 const changed=new Set(project.segments.filter(scene=>old && JSON.stringify(old.segments.find(s=>s.id===scene.id))!==JSON.stringify(scene)).map(s=>s.id));
 if(old)for(const asset of project.assets)if(JSON.stringify(old.assets.find(a=>a.id===asset.id))!==JSON.stringify(asset))asset.segmentIds.forEach(id=>changed.add(id));
 const pendingIds=items.filter(item=>changed.has(item.sceneId)||previous?.submittedIds?.includes(item.id)||previous?.pendingIds.includes(item.id)).map(item=>item.id);
 const itemIds=items.filter(i=>!pendingIds.includes(i.id)).map(i=>i.id);
 useReports.getState().save(key,{status:'checking',selected:[],itemIds,pendingIds});
 jobs.set(key,setTimeout(()=>{
  jobs.delete(key);
  const current=useVideoCoursewareStore.getState().projects[project.id];
  const report=useReports.getState().reports[key];
  if(!report)return;
  if(current?.revision!==project.revision){useReports.getState().save(key,{...report,status:'superseded'});return;}
  useReports.getState().save(key,{...report,status:project.segments.length>0?'ready':'limited',selected:itemIds.filter(recommended)});
 },1600));
}
