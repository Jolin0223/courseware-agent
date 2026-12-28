import type { UploadedAttachment } from '../../../types';
import type { LessonFixture, PlaybackSettings, VideoProject, VideoSegment } from '../../../data/videoCourseware/model';
import { originalIn, timeLabel, type Original } from './media';

// Local demo only. Read the teacher's written question, never infer facts from the filename or frames.
export function practiceText(request: string) {
  const question = request.match(/(?:问题|题目|提问|问)[：:]\s*([^\n。?？]+[?？]?)/)?.[1]
    || request.match(/[“「]([^”」]+[?？])[”」]/)?.[1]
    || request.match(/[^。！；，,\n：:]+[？?]/)?.[0];
  const answer = request.match(/(?:正确答案|答案)[：:]\s*([^。；\n]+)/)?.[1];
  const distractors = request.match(/(?:其他选项|干扰项)[：:]\s*([^。；\n]+)/)?.[1];
  const task = request.match(/(?:请|让)(?:学生|小朋友们?|同学们?|孩子们?)\s*((?:复述|说一说|讲一讲|想一想|分享|说说|描述|讨论)[^。！；\n]+)/)?.[1];
  const title = question?.trim() || (task ? '请你' + task.trim() + '。' : '看完视频，你有什么发现？');
  return answer && distractors ? title + '\n正确答案：' + answer + '\n其他选项：' + distractors : title;
}

export function parsePractice(text: string) {
  const details = text.trim().split('\n');
  const question = details.filter(line => !/^(?:正确答案|其他选项)[：:]/.test(line)).join(' ').trim() || '看完视频，你有什么发现？';
  const correct = details.find(line => /^正确答案[：:]/.test(line))?.slice(5).trim();
  const other = details.find(line => /^其他选项[：:]/.test(line))?.slice(5).split(/[、，,]/).map(x=>x.trim()).filter(Boolean) || [];
  const options = [...new Set(other)].filter(x=>x!==correct).slice(0,3);
  if (correct && options.length) options.splice(1, 0, correct);
  else options.length = 0;
  return { question, correct, options };
}

export function uploadedFixture(clip: Original, request: string, attachments: UploadedAttachment[]): LessonFixture {
  const title = clip.name.replace(/\.mp4$/i,'');
  const prompt = practiceText(request);
  const first: VideoSegment = {
    id:'original', chapter:'播放原片', title:'观看视频', kind:'video', seconds:clip.seconds,
    purpose:clip.name+' · '+timeLabel(clip.seconds)+'，保留原声，播完进入互动。',
    visual:'直接使用上传的视频', next:'片后互动', interaction:'', dialogue:'', speakerId:'', transition:'自然播放结束'
  };
  const next: VideoSegment = {
    id:'practice', chapter:'片后互动', title:'看完练一练',
    kind:'h5', seconds:0, purpose:prompt, content:prompt, visual:'', next:'完成练习',
    interaction:prompt, dialogue:'', speakerId:'', transition:'可重新观看'
  };
  const image = attachments.find(a => a.type==='image' && a.url);
  return {
    id:'uploaded', title:title+' · 片后互动', request, attachments, segments:[first,next],
    grade:request.match(/[一二三四五六]年级|幼儿园/)?.[0] || '不限年级',
    subject:/英语|英文/.test(request)?'英语':'综合',
    framework:{ userRequirement:request,featureDesign:'观看原片 → 片后互动',designStyle:'简洁明亮的互动卡片，突出问题和选项。' },
    speakers:[{ id:'feedback',name:'互动反馈',role:'narrator',voiceName:'智能匹配' }],
    assets:[
      {id:'cover',kind:'image',name:'互动插图',url:image?.url || '/images/animal.png',prompt:'互动页配图',segmentIds:['practice']},
      {id:'feedback',kind:'audio',name:'互动反馈配音',url:'/demo-history/make-a-word-jelly/assets/audio/great_job.mp3',prompt:'完成练习时播放',text:'Great job!',audioUse:'interaction',speakerId:'feedback',seconds:1.47,segmentIds:['practice']}
    ]
  };
}

export function playbackData(project: VideoProject, settings: PlaybackSettings) {
  const media = (kind: 'image'|'audio') => {
    const asset = project.assets.find(a=>a.kind===kind && a.segmentIds.includes('practice'));
    return asset && (settings.assetOverrides[asset.id] || asset.url);
  };
  return {
    clip:originalIn(project.attachments)!,
    practice:project.segments.find(s=>s.id==='practice')?.content || practiceText(project.request),
    image:media('image'), audio:media('audio'), initial:project.segments[0]?.id
  };
}
