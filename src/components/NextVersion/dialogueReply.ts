import { planLesson, resolveReading } from '../../data/videoCourseware/teachingPlan';
import type {VideoProject,VideoSegment} from '../../data/videoCourseware/model';
import type {UploadedAttachment} from '../../types';
import type {DialogueReply,DiscussionPlan} from './state';
import {dialogueMarkdown} from './dialogueMarkdown';

const ordinal=(s:string)=>/^\d+$/.test(s)?Number(s):s.includes('十')?(s.startsWith('十')?10:'一二三四五六七八九'.indexOf(s[0])*10+10)+(s.endsWith('十')?0:'一二三四五六七八九'.indexOf(s.at(-1)!)+1):'一二三四五六七八九'.indexOf(s)+1;
const reply=(kind:string,text:string,extra:Partial<DialogueReply>={}):DialogueReply=>({kind,text,...extra});
function lines(project:VideoProject,scene:VideoSegment){
 const audio=project.assets.filter(a=>a.kind==='audio'&&a.segmentIds.includes(scene.id)&&a.text?.trim());
 return audio.length?audio.map(a=>({speaker:project.speakers.find(s=>s.id===a.speakerId)?.name||'未标注说话人',text:a.text!})):scene.dialogue?[{speaker:project.speakers.find(s=>s.id===scene.speakerId)?.name||'未标注说话人',text:scene.dialogue}]:[];
}
function transcript(project:VideoProject,targets:VideoSegment[],heroOnly=false){
 return targets.flatMap(s=>{
  const entries=lines(project,s).filter(a=>!heroOnly||/悟空/.test(a.speaker));
  return entries.length?entries.map(a=>[`场景 ${project.segments.indexOf(s)+1} · ${s.title}`,a.speaker,a.text]):heroOnly?[]:[[`场景 ${project.segments.indexOf(s)+1} · ${s.title}`,'—','没有可读取的台词文本']];
 });
}
// Fixture answers for product review; no external model calls or unverified media inspection.
export function replyToDialogue(q:string,previous:DiscussionPlan|undefined,project:VideoProject|undefined,attachments:UploadedAttachment[]):DialogueReply{
 // Never carry an old revision's draft into a new turn (even via an intervening question).
 if(previous && (previous.projectId!==project?.id || previous.baseVersion!==project?.revision)){
  if(/就按|按刚才|按这个|采用|确认修改|直接改|只改第/.test(q))return reply('clarify','课件已更新。请先基于当前版本核对要采用的内容，再整理执行确认。');
  previous=undefined;
 }
 const parts=q.trim().split(/[，；;](?:并且|同时|另外|并)(?=把|帮|列|润色|整理|分析|给|检查)/).filter(Boolean);
 let answer:DialogueReply;
 if(parts.length>1&&!/确认|按刚才|直接改|发布|删除/.test(q)){
  let context=previous;
  const answers=parts.map(part=>{
   const sceneRef=q.match(/第[一二三四五六七八九十\d]+场/)?.[0];
   const request=sceneRef&&!/第[一二三四五六七八九十\d]+场/.test(part)&&/润色|改写/.test(part)?`${sceneRef}：${part}`:part;
   const result=respond(request,context,project,attachments);
   context={...context,discussion:true,conversationId:previous?.conversationId||'',request,context:[],proposal:result.text,attachments,reply:{...result,draft:result.draft??context?.reply?.draft}};
   return result;
  });
  const drafts=answers.flatMap(a=>a.draft?[a.draft]:[]),edits:Record<string,string>={};
  drafts.forEach(d=>Object.entries(d.edits||{}).forEach(([id,text])=>{edits[id]=[edits[id],text].filter(Boolean).join('\n');}));
  answer={kind:'combined',text:answers.map((a,i)=>`### ${i+1}. ${parts[i]}\n\n${dialogueMarkdown(a,parts[i])}`).join('\n\n'),draft:drafts.length?{text:drafts.map(d=>d.text).join('\n\n'),edits:Object.keys(edits).length?edits:undefined}:context?.reply?.draft,rewrite:answers.findLast(a=>a.rewrite)?.rewrite};
 }else answer=respond(q.trim(),previous,project,attachments);
 const prior=previous?.baseVersion===project?.revision?previous?.reply:undefined;
 const preserve=!answer.cancelled;
 return {...answer,topic:answer.topic??prior?.topic,choices:answer.cancelled?undefined:answer.choices??prior?.choices,rewrite:answer.cancelled?undefined:answer.rewrite??prior?.rewrite,draft:answer.cancelled?undefined:answer.draft??(preserve?prior?.draft:undefined)};
}
function respond(q:string,previous:DiscussionPlan|undefined,project:VideoProject|undefined,attachments:UploadedAttachment[]):DialogueReply{
 const prior=previous?.reply?.cancelled&&previous.reply.kind!=='version'?undefined:previous?.reply;
 const topic=prior?.topic||project?.title||previous?.context[0]||'';
 const color=/颜色|red|blue/.test(topic+q);
 const wukong=project?.fixtureId==='wukong'&&!color;
 const number=q.match(/第\s*([一二三四五六七八九十\d]+)\s*[场段页]/)?.[1];
 const index=number?ordinal(number)-1:undefined;
 const scene=index===undefined?undefined:project?.segments[index];
 const needProject=()=>reply('clarify','当前还没有生成课件，不能提取现成台词或判断某一场的效果。可以先把教学内容贴给我聊方案，生成后再按场景查看。');
 const draft=(kind:string,text:string,edits?:Record<string,string>,extra:Partial<DialogueReply>={})=>reply(kind,text,{draft:{text:project?text:[`教学需求：${extra.topic||topic||q}`,prior?.draft&&['interaction','competition','pacing','develop'].includes(kind)?prior.draft.text:'',text].filter(Boolean).join('\n\n'),edits},...extra});
 const words=[...new Set(attachments.flatMap(a=>a.teachingSource?.wordItems?.map(w=>w.word)||[]))];
 if(/工具栏|倒计时|计分板|聚光灯|放大镜|字幕开关/.test(q))return reply('toolbar','底部工具栏可拖动、可收起，用来翻页、暂停、开关字幕。只有旁白能单独控制时才显示旁白键。倒计时等教学工具放在活动区内。');
 if(!project&&!/取消|撤销|不要改|不采用/.test(q)){
  const ask=prior?.topic&&['reading','version'].includes(prior.kind)&&/^(?:用人教|人教|用妙笔|妙笔|换|改成|再|把|更|想|讲讲|加|保留|只讲|怎么)/.test(q)&&!/[《]|甄女|静夜思|咏鹅/.test(q)?prior.topic+'，'+q:q;
  const reading=resolveReading(ask);
  if(reading.book&&/译文|翻译|逐句|注释|字词释义/.test(q)&&!/课件|设计|玩法|方案/.test(q)){
   const rows=reading.book.lines.map(l=>l.conflict&&!l.conflict.resolved?'第 '+l.index+' 句有字形差异，等待教研核对。':l.index+'. **'+l.text+'**  '+l.translation+'  '+(l.notes||[]).join(' ')+(l.pinyin?'  '+l.pinyin:''));
   return reply('reading',rows.join('\n\n'),{topic:ask});
  }
  if(reading.question)return reply('version',reading.question,{topic:ask,cancelled:true});
  const plan=planLesson(ask,attachments);
  if(plan){
   const focus=plan.rows.map(([title,para],i)=>(i+1)+'. **'+title+'**　'+para).join('\n');
   const notes=reading.book?.title==='甄女'?'\n\n**备课提醒**　“甄”读 zhēn。“女工”中的“工”同“功”，原句保留“工”。第三句有一处字形待核对，先讨论教法，暂不出片。':'';
   const text='**'+plan.source+'**\n\n'+plan.goal+'\n\n'+focus+'\n\n**画面**　'+plan.style+notes;
   return reply('reading',text,{topic:ask,draft:{text:ask+'\n教学目标：'+plan.goal+'\n教学安排：'+plan.rows.map(x=>x[0]).join(' → ')+'\n画面：'+plan.style}});
  }
 }
 if(/布布|东东|Pax|盼盼/.test(q)&&/音色|声音|配音|复刻/.test(q))return reply('ip-voice','有固定声音就全课沿用。固定声音暂不可用时，会注明本节使用的通用配音，可以试听和更换。改语气会保留说话人，已出片的台词需要重做相应镜头。');
 if(/取消|撤销刚才|不要改了|不采用/.test(q))return reply('cancel','这次改稿先不采用。课件保持原样，我们可以继续讨论。',{cancelled:true});
 if(/机票|酒店|股票|彩票/.test(q))return reply('scope','这里不能办理机票预订。如果你要做“旅行”主题的课件，我可以帮你设计情境、台词和互动练习。');
 if(/删除.*课件/.test(q))return reply('external','删除需要你到「我的创作」找到这份课件，从更多菜单发起操作并核对删除范围。这条对话不会删除课件。');
 if(/发布|上架|资源库/.test(q))return reply('external',project?'请打开这份课件的预览，点击「发布」，选择校本资源库并核对目标学校。建议先完成试听和互动检查；当前对话没有执行发布。':'先生成课件，再从预览页点击「发布」并选择目标资源库。当前会话还没有可发布的课件。');
 if(/网上|最新.*课标|https?:/.test(q))return reply('unavailable','这里暂时不能联网核对最新课标。你可以贴出条文或上传可读取的文字，我会分别整理“对应学习目标、课件已有内容、需要补充的环节”，并保留条文来源。');
 if(index!==undefined&&(!project||!scene))return project?reply('clarify',`当前课件有 ${project.segments.length} 个场景，没有第 ${index!+1} 场。请确认场景编号。`):needProject();
 if(/先别|先不|暂时不/.test(q)&&/生成|执行|做|改/.test(q)&&!/比赛|换成/.test(q))return reply('pause','先继续讨论，不启动生成。你可以接着调整内容、玩法或台词，确定后再采用。',{draft:prior?.draft});
 if(/^(用表格|整理成表格|改成表格)/.test(q))return prior?.rows?{...prior,confirmation:false}:reply('clarify','你想把哪部分整理成表格？可以指定台词、素材，或贴出要比较的内容。');
 const executing=/^(就按|按刚才|按这个|采用|确认修改|直接改|开始生成|生成吧)|只改第|把.*应用到/.test(q)&&!/先别|不要|不生成/.test(q);
 if(executing){
  if(previous?.projectId&&previous.baseVersion!==project?.revision)return reply('clarify','课件已更新。请先基于当前版本核对要采用的内容，再整理执行确认。');
  if(!prior?.draft||prior.cancelled)return reply('clarify','还没有明确要采用的改稿。先告诉我具体怎么改；我会把场景和最终内容列出来，再请你确认。');
  const edits=prior.draft.edits;
  if(project&&!edits)return reply('clarify',color?'这份是颜色词新课的构想，当前打开的是另一份课件。请新建课件后采用这份方案，避免覆盖现有课件。':'这份建议还没确定修改范围。告诉我要应用到哪些场景，我再整理确认内容。');
  if(scene&&edits&&!edits[scene.id])return reply('clarify',`刚才的改稿对应的不是第 ${index!+1} 场。请说明这一场要采用哪段内容，避免把其他场景的台词套过来。`);
  return reply('confirm',project?'请核对以下修改范围和内容。确认后生成新版本。':'请核对这份生成要求。确认后开始制作。',{draft:{text:prior.draft.text,edits:scene&&edits?{[scene.id]:edits[scene.id]}:edits},confirmation:true});
 }
 if(scene&&/用在|放到|对应到/.test(q)&&!/提前|第.*场后/.test(q)){
  if(!prior?.draft)return reply('clarify',`可以对应到第 ${index!+1} 场「${scene.title}」，但目前没有前一份改法。请先说明这场要改什么。`);
  if(prior.rewrite?.sceneId&&prior.rewrite.sceneId!==scene.id)return reply('clarify',`前稿是另一场的台词，不能直接替换「${scene.title}」。请说明要借用的是语气还是具体内容，我再改写。`);
  if(prior.kind==='visual'&&scene.kind==='video'&&/天气图|字卡|可搬石头/.test(prior.text)){
   const instruction=scene.id==='opening'?'放大悟空与火焰山的主要叙事画面，减少边缘装饰，字幕避开角色面部和关键动作；保留原台词与故事情节。':'放大本段主要角色和叙事对象，减少无关装饰，给字幕留出安全区域；保留原台词与故事情节。';
   return draft('target',`第 ${index!+1} 场「${scene.title}」是故事视频，上一轮的字卡布局不能直接套用。可以保留“放大主体”的方向，调整为：\n\n${instruction}\n\n只涉及这一场视频画面，采用后需要重新制作并检查字幕衔接；其他场景保持原样。`,{[scene.id]:instruction});
  }
  return draft('target',`只应用到第 ${index!+1} 场「${scene.title}」，其他场景保持原样。\n\n${prior.draft.text}`,{[scene.id]:prior.draft.text});
 }
 if(/上一版|版本.*对比|版本.*变化/.test(q)){
  if(!project)return needProject();
  const old=project.resultMessages.filter(r=>r.version<project.revision&&r.snapshot).at(-1);
  if(!old?.snapshot)return reply('missing','当前只有这一版，没有上一版可比较。等修改生成新版本后，可以逐场对照台词、素材和顺序。');
  const rows:string[][]=[];
  for(const [i,s] of project.segments.entries()){
   const before=old.snapshot.segments.find(v=>v.id===s.id);
   if(!before)rows.push([s.title,'新增场景']);
   else {if(before.dialogue!==s.dialogue)rows.push([s.title,`台词：${before.dialogue||'空'} → ${s.dialogue||'空'}`]);if(before.content!==s.content)rows.push([s.title,`场景要求：${before.content||'空'} → ${s.content||'空'}`]);if(old.snapshot.segments.indexOf(before)!==i)rows.push([s.title,`顺序：第 ${old.snapshot.segments.indexOf(before)+1} 场 → 第 ${i+1} 场`]);}
  }
  for(const s of old.snapshot.segments)if(!project.segments.some(v=>v.id===s.id))rows.push([s.title,'移除场景']);
  for(const a of project.assets){const before=old.snapshot.assets.find(v=>v.id===a.id);if(!before||before.url!==a.url||before.text!==a.text)rows.push([a.name,before?'素材或配音文本已更新':'新增素材']);}
  if(old.composition&&JSON.stringify(old.composition)!==JSON.stringify(project.composition))rows.push(['播放设置','设置已变化，请在课件设置中核对当前值']);
  return reply('compare',`对照第 ${old.version} 版与第 ${project.revision} 版的已保存内容。生成效果仍需预览确认。`,{columns:['位置','变化'],rows:rows.length?rows:[['当前记录','未发现上述字段变化']]});
 }
 if(/提前|调整顺序|重排|合并.*场/.test(q)){
  if(!project)return needProject();
  const destination=q.match(/第\s*([一二三四五六七八九十\d]+)场后/)?.[1];
  if(!scene||!destination)return reply('clarify','请给出要移动的场景及目标位置，例如“把第七场放到第五场后”。');
  const target=project.segments[ordinal(destination)-1];if(target?.id===scene.id)return reply('clarify','移动场景与目标场景相同，请选择另一个位置。');if(!target)return reply('clarify','目标位置超出当前场景范围，请重新确认。');
  const ordered=project.segments.filter(s=>s.id!==scene.id);ordered.splice(ordered.findIndex(s=>s.id===target.id)+1,0,scene);
  return reply('structure',`你的意思是把「${scene.title}」放到「${target.title}」后。调整后的顺序是：\n\n${ordered.map((s,i)=>`${i+1}. ${s.title}`).join('\n')}\n\n${wukong&&scene.id==='learn'?'这样会先认读雨字家族，再揭晓藏着的“雨”字，发现线索的顺序会倒过来。建议保留“搬石→发现雨字→认读”的顺序；如果一定要提前，需要同步修改揭晓台词。':'还需要核对前后场的转场台词与继续入口。'}\n\n当前先讨论顺序，课件尚未改动。`);
 }
 // Specific intent takes precedence over words such as “旁白” or “台词”.
 if(/音乐|音量|声音盖|盖住.*旁白/.test(q))return draft('audio',`先让旁白始终处在前景：\n\n1. 旁白开始时压低背景音乐，旁白结束后再平滑恢复。\n2. 判断、奖励音效避开关键词，快速连续点击不叠声。\n3. 用教室实际音量试听，确认学生能听清每个字。\n\n${project?'当前素材记录里没有明确的背景音乐音轨，不能认定是哪条音轨过响。你可以指出出现问题的场景或时间点，我再定位调整范围。':'这是混音建议，具体音量需要结合实际配音试听。'}`,scene?{[scene.id]:'旁白期间压低背景音乐，避免反馈音效叠加遮盖台词，切场停止旧音效。'}:undefined);
 if(/配音|音色/.test(q)){
  const speaker=project?.speakers.find(s=>q.includes(s.name)||(/悟空/.test(q)&&/悟空/.test(s.name)));
  return draft('voice',speaker?`可以先调整${speaker.name}的角色配音，教学旁白保持原样。\n\n建议用更有精神的少年感语气：邀请时轻快，关键词清楚，句尾自然收住，避免一味加快语速或提高音调。\n\n先试读这句：“${project!.assets.find(a=>a.speakerId===speaker.id&&a.text)?.text||'小伙伴，和我一起出发吧！'}”\n\n确认试听效果后，再统一角色台词；是否需要重做口型和字幕时间轴，也要随受影响视频一起检查。`:'可以先选角色和一段台词试听。你想调整角色声音还是教学旁白？也可以给我参考语气，例如“更活泼，但不要太快”。');
 }
 const quoted=q.match(/[“「"]([^”」"]{4,})[”」"]/);
 if(quoted&&/润色|改写|改短|短一点/.test(q)){
  const original=quoted[1],revised=original.replace(/请大家仔细地|请同学们认真地/g,'请').replace(/我们现在一起来/g,'一起').replace(/进行观察/g,'观察').replace(/然后进行选择/g,'再选一选').replace(/进行选择/g,'选择');
  return reply('rewrite','精简后保留“先观察、再选择”的顺序。',{columns:['原文','修改稿'],rows:[[original,revised]],rewrite:{original,revised,sceneId:scene?.id},draft:{text:revised,edits:scene?{[scene.id]:`本场台词改为：${revised}`}:undefined}});
 }
 if(/原文.*修改稿/.test(q))return prior?.rewrite?reply('rewrite','下面是这次改稿的原文与建议稿。',{columns:['原文','修改稿'],rows:[[prior.rewrite.original,prior.rewrite.revised]],rewrite:prior.rewrite,draft:prior.draft}):reply('clarify','还没有原文和改稿可供对照。先指定要润色的场景，或把原文贴过来。');
 if(/润色|改写|口语|短一点|缩短|改短|翻译|英文|英译/.test(q)&&!/颜色单词/.test(q)){
  const follow=/刚才|再短|再简/.test(q);
  if(follow&&!prior?.rewrite)return reply('clarify','还没有可承接的上一段改稿。请先贴出要处理的原文，或指定要润色的场景。');
  const target=scene||project?.segments.find(s=>s.id===prior?.rewrite?.sceneId);
  if(!target&&!prior?.rewrite)return reply('clarify','你想润色哪一段？可以说“第二场台词”，也可以直接贴出原文。');
  const original=follow?prior!.rewrite!.revised:target?.dialogue|| (target&&project?lines(project,target).map(a=>a.text).join(''):'')||(target?'':prior?.rewrite?.original)||'';
  if(!original)return reply('missing','这场没有可读取的台词。请贴出原文，我再修改。');
  const english=/英文|翻译|英译/.test(q),short=/短|简洁/.test(q);
  let revised='';
  if(target?.id==='opening'&&/火焰山|芭蕉扇/.test(original))revised=english?'Wukong is stuck at the foot of the Flaming Mountain. He wants to borrow Princess Iron Fan’s fan, but she makes it difficult. He must complete the Chinese-character challenges to find the real fan.':short?'火焰山挡路啦！悟空想借芭蕉扇，却遇到了难题。闯过汉字关，才能找到真的芭蕉扇！':'火焰山挡住了去路，悟空正发愁呢！他想找铁扇公主借芭蕉扇，可事情没那么容易。闯过汉字关，才能找到真的芭蕉扇。';
  else if(target?.id==='mission')revised=english?'Friends, let’s move the stone, learn the characters, and try writing them!':short?'一起搬石头、认汉字，再写一写吧！':'小伙伴，来帮帮我吧！我们先搬石头找汉字，再读一读、写一写，最后一起闯关！';
  else if(target?.id==='move')revised=english?'Help me move the glowing stone to the left!':short?'把发光的石头搬到左边吧！':'小伙伴，看见发光的石头了吗？帮我把它搬到左边吧！';
  else if(target?.id==='arrival')revised=english?'We found the cave! But stones are blocking the entrance. Look, one of them is glowing. What could be inside?':'找到洞口啦！可是石头挡住了路。咦，有一块在发光，里面会藏着什么呢？';
  else if(english)return reply('clarify',`要翻译的原文是：\n\n${original}\n\n这段还没有配置可靠的英文演示稿。可以继续讨论表达要求，避免把其他场景的译文当成这一段。`);
  else revised=original.replace(/请大家|请同学们/g,'请').replace(/进行/g,'').replace(/仔细地/g,'').replace(/小伙伴，/g,short?'':'小伙伴，');
  return reply('rewrite',`${target?`第 ${project!.segments.indexOf(target)+1} 场「${target.title}」`:'这段文字'}${english?'的英文建议稿如下。':'可以这样说，保留原来的情节和任务。'}`,{columns:['原文','修改稿'],rows:[[original,revised]],rewrite:{original:prior?.rewrite&&follow?prior.rewrite.original:original,revised,sceneId:target?.id},draft:{text:revised,edits:target?{[target.id]:`将本场台词替换为：${revised}`} : undefined}});
 }
 const isExport=/导出|整理成文档/.test(q);
 if(/台词|旁白|对白/.test(q)&&!/音乐|配音/.test(q)){
  if(!project)return needProject();
  const rows=transcript(project,scene?[scene]:project.segments,/只看悟空|只有悟空/.test(q));
  return reply('transcript',isExport?'可以先整理成可复制的台词稿。当前没有文件导出入口，下面按场景保留说话人和原文。':`以下来自第 ${project.revision} 版已记录的配音文本，按场景列出；没有文本的声音不会补写。`,{columns:['场景','说话人','台词'],rows:rows.length?rows:[['当前范围','—','没有匹配的角色台词']]});
 }
 if(/讲了什么|讲什么/.test(q)){
  if(!project)return needProject();if(!scene)return reply('clarify','你想看哪一场？给我场景编号，我可以整理它讲什么、学生做什么和如何继续。');
  return reply('scene',`### 第 ${index!+1} 场 · ${scene.title}\n\n${scene.purpose}\n\n**学生操作**：${scene.interaction||'观看本段内容'}\n\n**下一步**：${scene.next}${scene.dialogue?`\n\n**角色台词**：${scene.dialogue}`:''}`);
 }
 if(/上传|截图|图片.*问题|提取.*题/.test(q)){
  const files=attachments.filter(a=>a.type=== (/文档|题目/.test(q)?'document':'image'));
  if(!files.length)return reply('materials',`这轮还没有收到可用的${/文档|题目/.test(q)?'文档':'图片'}。请添加材料，或把想分析的内容贴出来。`);
  return reply('materials',`收到的材料有：${files.map(a=>a.name).join('、')}。\n\n${/文档|题目/.test(q)?'当前还不能读取附件正文，不能直接列出其中题目。请粘贴题目文字；我可以按题干、选项、答案和知识点整理，缺少答案的题会单独标出。':'当前只能读取附件信息，尚未取得图片内容，不能凭文件名判断遮挡、错字或构图。你可以说明具体问题或贴出图中文字，我再给出有针对性的改法。'}`);
 }
 if(/词书|单词.*活动|这些词/.test(q))return words.length?draft('wordbook',`用这次选中的 ${words.length} 个词：${words.join('、')}，做一轮“听音找词”。\n\n1. 先逐词看图、听音、跟读。\n2. 每题从本次词表取最多三个选项；词量不足时直接用现有词，不添加范围外词汇。\n3. 听到词后点选，选错重听再试，选对后出现词义并进入下一题。\n4. 每个词至少练一次，最后集中复习刚才容易混淆的词。`):reply('clarify','还没有选中的词书单词。请从「教学内容」选词，或直接贴出词表；我会用这些词设计活动，不自行换成另一组词。');
 if(/素材|图片和音频|音频列表/.test(q)){
  if(!project)return needProject();const assets=project.assets.filter(a=>!/图片和音频/.test(q)||a.kind==='image'||a.kind==='audio');
  return reply('assets',`第 ${project.revision} 版共找到 ${assets.length} 项${/图片和音频/.test(q)?'图片与音频':'素材'}记录。`,{columns:['类型','名称','关联场景'],rows:assets.map(a=>[({image:'图片',audio:'音频',video:'视频'})[a.kind],a.name,a.segmentIds.map(id=>project.segments.findIndex(s=>s.id===id)+1).filter(n=>n>0).join('、')||'未关联场景'])});
 }
 if(/字幕/.test(q)){
  if(!project)return needProject();
  return reply('settings',`当前字幕总开关${project.composition.subtitles?'已开启':'已关闭'}。下面列出有视频和配音文本、可核对字幕的场景；这不是逐帧播放后的字幕验收结论。`,{columns:['场景','可核对文本'],rows:project.segments.filter(s=>s.kind!=='h5'&&lines(project,s).length).map(s=>[`${project.segments.indexOf(s)+1}. ${s.title}`,lines(project,s).map(a=>a.text).join(' ')])});
 }
 if(/多长|时长|多少秒/.test(q)){
  if(!project)return needProject();
  return reply('duration','以下是当前记录的视频时长。互动环节需等学生操作，不能把它当成固定播放时长。',{columns:['场景','记录时长'],rows:(scene?[scene]:project.segments).map(s=>[`${project.segments.indexOf(s)+1}. ${s.title}`,s.seconds>0?`视频约 ${s.seconds.toFixed(1)} 秒${s.kind==='mixed'?'，另含互动停留时间':''}`:'互动页，无固定时长'])});
 }
 if(/教学目标|知识点/.test(q))return project?reply('goals',`### 本课教学目标\n\n${project.framework.userRequirement}\n\n${wukong?'可在课堂上检查三件事：学生能否读出目标字；能否从“雷电、大风”等词中辨认雨字头；能否把字义与天气现象联系起来。认字、字形观察和描写分别检查，不把点过卡片等同于学会。':''}`):reply('clarify','还没有确定课题。告诉我教什么、面向哪个年龄段，我可以把目标写成学生能做出来的表现。');
 if(/所有互动|操作方式|流程|大纲/.test(q)){
  if(!project)return reply('outline','可以先按“情境引入→看一遍示范→学生尝试→反馈重试→回顾”组织。告诉我课题和年级，我再细化每一步。');
  return reply('outline','下面只列含学生操作的场景，纯视频观看段不计入互动。',{columns:['场景','学生操作','完成后'],rows:project.segments.filter(s=>s.kind!=='video').map((s)=>[`${project.segments.indexOf(s)+1}. ${s.title}`,s.interaction,s.next])});
 }
 if(/教师工具/.test(q))return reply('tools',project?`可以。当前教师工具${project.composition.showSceneNavigation===false?'已隐藏':'处于显示状态'}。\n\n打开预览顶部的「课件设置」，关闭「显示教师工具」，再点「保存为新版本」。当前对话只说明操作，尚未修改设置；历史版本保持原样。`:'可以在课件生成后，通过预览顶部「课件设置」关闭「显示教师工具」，保存为新版本。');
 if(/手机|平板|大屏|小屏/.test(q))return reply('device',`放在${/平板/.test(q)?'平板':'目标设备'}上，先按实际使用方向测试：\n\n- 横屏时确认标题、字卡和继续按钮都在可见区域，竖屏需要另做布局核对。\n- 用手指实际点选，保证相邻目标不会误触；拖动不能把整页带着滚动。\n- ${wukong?'描写雨、雪时，检查笔迹跟手、撤销和教师确认是否可用。':'检查拖放、重试及完成按钮。'}\n- 第一次点击后确认声音能播，切换场景不残留旧音频。\n\n这些是适配检查项，尚未在真实平板上完成验收。`);
 if(/总结.*讨论|我们.*定了|整理.*决定/.test(q))return prior?.draft?reply('recap',`当前保留的待采用内容如下，课件还没有因此改变：\n\n${prior.draft.text}\n\n其余备选方向尚未确认。`):reply('clarify','目前还没有明确保留的改法。可以先选一个方向，或直接说你想确定下来的内容。');
 if(/错别字|知识准确|准确性/.test(q))return project?reply('knowledge',wukong?`先按当前可读取的教学目标与配音文字核对：\n\n1. “雨”是独体字；“雪、雷、霞、雾”含雨字头。讲解时不要把“雨”本身说成“带雨字头的字”。\n2. “雨字头的字多与降水、天气现象有关”保留了“多”，不应改成“所有”。\n3. “大风、降水”虽与天气有关，不能据此认定词中有雨字头；第一题要引导看字形。\n4. 图片上的拼音、字幕和实际读音还需要单独核对，不能由这份文字记录判断全部正确。\n\n当前没有发现上述可读文本中的明确冲突；还不能给整课出“全部通过”的结论。`:`可先核对这份目标：\n\n${project.framework.userRequirement}\n\n要检查具体错字和知识错误，还需要逐段原文与对应画面。请指定场景或贴出文字，我会指出具体字句，不只给笼统评分。`):needProject();
 if(/卡住|问题|审查|检查/.test(q))return project?reply('review',wukong?`可以先看三个容易卡住的节点：\n\n- **搬石头后**：旧指令是否退场，学生能否注意到新出现的“雨”字。\n- **读完字卡后**：下一步入口是否明确，避免读完还停在原页。\n- **答错后**：提示是否指向字形观察，学生能否重新选择。\n\n这些是结合本课流程的检查重点。当前版本是否真的出现问题，要看对应操作状态。可以告诉我卡在哪一步，我会结合这一场的内容分析。`:'先检查每个操作前是否有清楚指令、答错后能否再试、完成后是否知道下一步。请指定场景，我再结合具体内容分析。'):needProject();
 if(/为什么/.test(q)&&wukong)return reply('explain','搬石头先让孩子完成故事中的一个动作，再把藏着的“雨”字作为发现结果，识字就有了情境。关键是搬完马上转入字形观察，不能只玩搬石头。建议保留三步：搬开→发现雨字→点字认读，后续再观察雨字头家族。');
 if(/适合|大班/.test(q)&&!/我想|做一个|设计|颜色单词/.test(q))return reply('age',wukong?'这份课件原本面向小学一、二年级。大班可以保留搬石、看天气图、听音点字；雨字头规律让老师带着观察，降低独立读题要求。描写雨、雪可作为可选体验，不把写得规范设成通关条件。字形辨认题也要先示范，再让孩子尝试。':'如果面向大班，建议从少量词汇、单次点击和看图听音开始。每轮只有一个操作目标，先示范再让孩子做，避免同时要求阅读、记规则和精细拖动。');
 if(/标题|名字/.test(q))return draft('titles',`可以选这三个方向：\n\n${(color?['颜色精灵找朋友','一起找红黄蓝','彩虹小队出发啦']:wukong?['跟悟空找雨字头','搬开石头，发现天气汉字','悟空的天气汉字闯关']:['小小发现家','今天的知识探险','一起闯过这一关']).map((t,i)=>`${i+1}. ${t}`).join('\n')}\n\n${color?'第一个更有故事感，第二个更直接突出词汇范围。':wukong?'第一个最简洁，第二个突出搬石与识字的连接。':'确定课题后可以把标题改得更具体。'}`);
 if(/巩固题|练习题|出题/.test(q))return draft('questions',color?'下面是两道颜色词巩固题，答案先留在教师侧：\n\n1. 听到 blue，应该选哪个物品？A 蓝色小车 B 红色苹果 C 黄色香蕉。答案 A。答错先重听，再观察颜色。\n\n2. 红色气球应该配哪个单词？A yellow B red C blue。答案 B。选后再亮出正确词并跟读。':wukong?'下面是两道补充巩固题，答案先留在教师侧：\n\n1. 哪个词中有雨字头的字？A 雷电 B 大风 C 阳光。答案 A；“雷”上方有雨字头，不能只按是否与天气有关来选。\n\n2. 雪、雷、霞、雾大多与什么有关？A 天气现象 B 餐具 C 交通工具。答案 A。先让孩子说出理由，再显示讲解。':'请先给出课题或词汇范围，我才能写出准确的题干、选项和答案。');
 if(/教案|上课用|备课/.test(q))return reply('lesson',wukong?`### ${project!.title} · 课堂使用提纲\n\n**目标**：认读雨、雪、雷、霞、雾，观察雨字头与天气的联系。\n\n1. 故事引入：看火焰山片段，问“悟空遇到了什么难题？”\n2. 搬石找字：邀请学生操作，搬完后指向新出现的“雨”字。\n3. 看图认读：点字听词，让学生把天气图和汉字对应起来，再观察共同部分。\n4. 描写体验：观察雨、雪在田字格中的位置，描写后请老师确认。\n5. 两道机关：先辨字形，再判断字义。答错先给线索，不直接公布答案。\n6. 回顾：学生读出目标字，说出一个含雨字头的字和对应天气。\n\n节奏随学生作答调整；示范、音量和触控需课前试一遍。`:`### ${topic||'待定课题'} · 教案草稿\n\n**目标**：${color?'能听辨 red、yellow、blue，并指认相应颜色。':'先明确要掌握的核心知识点。'}\n\n引入：用一个生活情境提出任务。\n示范：老师做一轮并说清操作。\n练习：学生听提示选物，答错重听再试。\n回顾：请学生解释一次选择，再换一个例子迁移。\n\n${prior?.draft?'本轮已经讨论的要求：\n\n'+prior.draft.text:'可以继续补充年级、课时和材料。'}`);
 if(isExport||/复制/.test(q))return prior?reply('export','可以复制下面这份整理内容。当前没有文件导出入口。\n\n'+prior.text,{columns:prior.columns,rows:prior.rows}):reply('clarify','请先说明要整理的是台词、教案还是修改意见。');
 if(/图片太小|画面|排版|水彩|风格/.test(q))return draft('visual',/水彩/.test(q)?'可以先在一个场景试水彩背景：保留柔和纸感和笔触，让角色与教学物体保持清楚轮廓；字卡、按钮和文字仍用高对比样式。不要把文字一起画进背景，避免后续难修改。\n\n你想先试哪一场，还是统一全课？确定范围后再整理执行内容。':wukong?'可以先改第 7 场的识字区：天气图做主视觉，五张字卡分组排列；讲解与继续入口单独留出位置。第 5 场的可搬石头也要与背景拉开层次。\n\n先确认你指的是哪一张图：天气插图、角色还是操作物体？不同对象需要的大小和位置不一样。':'先把学生要观察或点击的教学对象放大，装饰让出空间；说明文字和操作按钮分开摆放。请指出具体图片或场景，我再确定调整范围。',scene?{[scene.id]:q}:undefined);
 if(/压缩|五分钟|5分钟|节奏/.test(q))return draft('pacing',`可以按五分钟设计一次短课，以下是建议分配，不是课件固定播放时长：\n\n- 30 秒：情境与任务。\n- 60 秒：核心内容观察与示范。\n- 150 秒：学生操作与反馈。\n- 60 秒：迁移和回顾。\n\n${wukong?'保留搬石找字和一次完整辨认，把重复点读缩成重点复习；描写雨、雪时间弹性较大，建议课后延伸或只示范一个字。':'减少新词数量与重复轮次，保留一次答错重试和一次迁移。'}学生操作变慢时，优先减少题量，不压缩思考时间。`);
 if(/比赛|两个人|双人/.test(q))return draft('competition',`可以先按双人轮流挑战来讨论，暂不生成。\n\n两人用同一组${color?'颜色词':'学习任务'}，A、B 轮流各做一题，题量相同。首次独立答对记一颗星，答错给提示并允许重试；老师控制换人。最后看正确完成情况，并一起复习易错点，不以点击速度决定输赢。`);
 if(/点击|拖拽|拖动/.test(q))return draft('interaction',`保留“点选对象 → 点目标位置”的操作。选中后加清晰描边，错误位置给简短提示，再回到可选择状态。\n\n${wukong?'第 5 场已有“点击帮搬”能力，可以把点击设成主要操作入口；第 8 场描写需要连续笔迹，如果完全不用拖动，应改为看笔顺或点选辨认，并明确不再承担书写练习目标。':'每轮只给一个动作要求，保留重试。'}`,project?Object.fromEntries(project.segments.filter(s=>/拖|描/.test(s.interaction)).map(s=>[s.id,`将本场学生操作改为点选对象、再点目标位置；若涉及描写，调整为看笔顺与辨认，不宣称完成书写练习。`])):undefined);
 if(/第二个|第一个|第三个|展开/.test(q)){
  if(!prior?.choices?.length)return reply('clarify','前面还没有一组可选择的方向。你可以先说“给我三个不同的互动玩法”，我再展开你选中的那个。');
  const n=/第二/.test(q)?1:/第三/.test(q)?2:0,chosen=prior.choices[n];
  const activities=color?[
   '以 red、yellow、blue 为第一组词汇。先呈现红苹果、黄香蕉和蓝色小车，点击后听颜色词并跟读。再换一组物品，请孩子找到相同颜色；最后只听词找物，检查能否脱离原图辨认。每轮只引入一种新颜色，卡片不堆满屏幕。',
   '以 red、yellow、blue 为第一组词汇。老师先示范一轮，学生听到提示后从三个不同颜色的物品中点选；先听再选，选择前不露答案。答错重听提示并再试，答对显示词义。完成三轮后换物品和排列位置，检查能否迁移。保留重听入口。',
   'A、B 两人轮流挑战 red、yellow、blue，每人各三题、难度相同。首次独立答对记一颗星，答错给提示重试并记录需要复习的词。老师控制换人，最后一起说出易错颜色；比较正确完成情况，不比点击速度。',
  ]:wukong?[
   '先出现下雪、打雷、晚霞、有雾的天气图，老师示范把“雪”与下雪图配对。学生点字卡再点对应图片，选错保留已完成配对并提示观察；选对播放读音。最后换图片位置再做一次，避免记位置。',
   '播放“雪花”“雷电”等词，学生从雪、雷、霞、雾中选对应字卡。选择前不高亮答案；答错允许重听并提示观察字形，答对显示词语与天气图。最后挑易错的两个字再听辨一次。',
   '先展示雪、雷、霞、雾、风、云，分成“有雨字头”和“没有雨字头”两组。老师示范看“雷”的上半部分，再让孩子点字归类。答错提示看字形，避免按是否属于天气分类；“雨”本身是独体字，不放进雨字头组。最后请孩子说出分组理由。',
  ]:[
   '先选一张与课题有关的图，让学生观察并点选关键对象。点击后显示名称与说明，再换一张同类图做迁移；具体对象和知识点需要根据课题确定。',
   '先确定学习对象，再听提示从三个候选中点选。老师示范一轮；答错重听并重试，答对后解释。最后交换位置或换同类例子，避免记答案位置。',
   '两位学生轮流完成同类任务，题量和难度一致，老师控制换人。答错允许重试，最后共同复习易错内容，不以操作速度代替学习效果。',
  ];
  return draft('develop',`按第 ${n+1} 个方向“${chosen}”展开：\n\n${activities[n]}`,undefined,{topic});
 }
 if(/颜色|玩法|想法|故事|我想|设计|方案/.test(q)){
  const newTopic=/我想.*课件|做一个.*课件/.test(q)?q:topic||q;
  const isColor=/颜色|red|blue/.test(newTopic),choices=isColor?['看图发现颜色','听音找颜色','双人颜色挑战']:wukong?['天气图与汉字配对','听词找字','雨字头分类挑战']:['看图发现','听音找物','轮流挑战'];
  return draft('ideas',`${isColor?'大班可以先学 red、yellow、blue，用“帮颜色精灵找朋友”的小故事串起来。':project||prior?.topic?`围绕“${newTopic}”，可以试三个玩法。`:'可以先选互动方式，再按课题细化内容。'}\n\n${choices.map((c,i)=>`${i+1}. **${c}**：${isColor?['点击不同颜色的物品，听颜色词并跟读。','先听词，再从不同颜色的物品中点选，选后给反馈。','两人轮流完成同一词汇范围的任务，题量相同，保留重试。'][i]:wukong?['先看天气插图，再点选对应汉字，选后听读音。','听到“雷电”等词后选对应字卡，避免先显示答案。','把有雨字头的字和没有的字分组，解释选择理由。'][i]:['先观察图片，再点选核心对象。','听到提示后选物，选后再解释。','按回合完成同类任务，保留重试。'][i]}`).join('\n\n')}\n\n${isColor?'先用三种颜色验证玩法，再视掌握情况加词。':'可以选一个方向继续展开。'}`,undefined,{topic:newTopic,choices});
 }
 return reply('clarify',project?'你想优先调整哪一块：孩子看不懂、操作不顺，还是画面表现？可以指出场景，或直接说希望变成什么样。':'你可以先说想教什么、面向哪个年龄段，或贴一段内容。我会据此给具体做法，再一起收敛。');
}
