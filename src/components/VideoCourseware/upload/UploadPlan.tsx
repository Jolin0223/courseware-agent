import type { VideoProject } from '../../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../../store/videoCoursewareStore';
import AutoGrowPlanTextarea from '../AutoGrowPlanTextarea';
import OriginalClip from './OriginalClip';
import { originalIn } from './media';
import { parsePractice, practiceText } from './lesson';

export function UploadPlan({project,readOnly}:{project:VideoProject;readOnly:boolean}) {
  const store = useVideoCoursewareStore();
  const clip = originalIn(project.attachments)!;
  const question = project.chapters![1].content;
  const setQuestion = (next: string) => store.update(project.id, {
    chapters:project.chapters!.map((chapter,i)=>i===1?{...chapter,content:next}:chapter)
  });
  return <>
    <p className="uv-notice">完整播放上传的视频，播完再互动。互动内容来自文字要求，原视频的画面和声音保持不变。</p>
    <label className="vc-plan-goal">教学要求<AutoGrowPlanTextarea aria-label="教学要求" readOnly={readOnly} value={project.framework.userRequirement} onChange={e=>{
      const text=e.target.value;
      if (practiceText(project.framework.userRequirement)===question) setQuestion(practiceText(text));
      store.update(project.id,{framework:{...project.framework,userRequirement:text}});
    }}/></label>
    <div className="uv-steps">
      <section><b><i>1</i>播放原片</b><OriginalClip clip={clip}/></section>
      <section><b><i>2</i>片后互动</b><AutoGrowPlanTextarea value={question} aria-label="片后互动" readOnly={readOnly}
        onChange={e=>setQuestion(e.target.value)} placeholder="输入想问学生的问题"/>
        {!readOnly && <small>{parsePractice(question).options.length?'学生点选答案，选错可重试。':'学生先说一说。也可另起两行填写“正确答案：…”和“其他选项：甲、乙”做选择题。'}</small>}
      </section>
    </div>
    <p className="uv-notice">互动页的图片和配音可在生成后通过「编辑资源」手动更换。</p>
  </>;
}
