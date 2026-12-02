import type {VideoProject,WorkflowStage} from '../../data/videoCourseware/model';
export function failureStage(project:VideoProject):WorkflowStage{
 const kind=project.job?.kind;
 if(kind==='plan')return 'plan';
 if(kind&&['assets','scene-planning','images','audio'].includes(kind))return 'assets';
 if(kind==='video-plan')return 'video-plan';
 if(kind)return 'production';
 const last=project.workflowEvents?.filter(e=>e.stage!=='resource-update').at(-1)?.stage;
 return last==='assembly'?'production':last||'plan';
}
