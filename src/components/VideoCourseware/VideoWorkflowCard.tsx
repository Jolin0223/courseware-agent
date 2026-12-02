import TaskFailureReply from './TaskFailureReply';
import {failureStage} from './failureStage';
import type { WorkflowStage } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import LegacyVideoWorkflowCard from './LegacyVideoWorkflowCard';
import OutlineSceneFlow from './OutlineSceneFlow';
export default function VideoWorkflowCard(props:{projectId:string;stage?:WorkflowStage;runId?:string}){
 const project=useVideoCoursewareStore(s=>s.projects[props.projectId]);
 if(!project)return null;
 const stage=props.stage||'plan';
 const activeRun=!props.runId||!project.workflowRuns?.[stage]||props.runId===project.workflowRuns[stage];
 if(project.phase==='failed'&&activeRun&&stage===failureStage(project))return <TaskFailureReply key={project.job?.start||project.error} error={project.error||''} onRetry={project.job&&!project.error?.includes('未接入')?()=>useVideoCoursewareStore.getState().resume(project.id):undefined}/>;

 return project.workflowVersion===5?<OutlineSceneFlow project={project} stage={props.stage||'plan'} runId={props.runId}/>:<LegacyVideoWorkflowCard {...props}/>;
}
