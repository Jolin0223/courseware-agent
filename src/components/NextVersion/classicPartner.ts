import {planLesson, resolveReading} from '../../data/videoCourseware/teachingPlan';
import type {DialogueReply,DiscussionPlan} from './state';

export const partnerName = '古诗文视频课件搭子';

// Local review fixtures. The server will resolve the authorized edition on every handoff.
export function planWithPartner(input:string,previous?:DiscussionPlan):DialogueReply {
 const prior=previous?.partner==='classic' ? previous.reply : undefined;
 const q=input.trim();
 if(/^(取消|算了|重新开始)/.test(q))return {kind:'clarify',text:'已结束这次策划。下一篇想讲什么？',cancelled:true};
 const follow=prior?.topic && !/《|甄女|静夜思|咏鹅|新篇|另一个故事|换一篇|数学|单词|英语|换课|改讲|换成讲/.test(q);
 if(/单词|英语|数学/.test(q)&&!resolveReading(q).book)
  return {kind:'clarify',text:'这个搭子只负责古诗文备课。移除搭子后，可以继续讨论其他学科。'};
 const ask=follow?prior!.topic+'，'+q:q;
 const match=resolveReading(ask);
 const book=match.book;
 if(!book) return {kind:'version',text:match.question||'想讲哪篇古诗文？请告诉我篇名或首句，有教材和年级也可以一起写上。',topic:match.question?ask:undefined};
 const name='《'+book.title+'》';
 const conflict=book.lines.some(l=>l.conflict&&!l.conflict.resolved);
 const warning=conflict?'\n\n> 第三句有一处字形待教研核准。可以先看教学方案，核准后才能制作音视频。':'';
 const source=book.book+' · '+book.grade+book.term+' '+name;
 if(/^(查|看|给我|只要|请给|列出|逐句|解释)/.test(q)&&/译文|注释|注音|通假|释义/.test(q)&&!/教学|设计|互动|玩法/.test(q)){
  return {kind:'reading',topic:ask,text:'**'+source+'**\n\n'+book.lines.map(l=>l.conflict&&!l.conflict.resolved?'第 '+l.index+' 句待核准。':'**'+l.text+'**  \n'+[l.translation,...l.notes||[],l.pinyin].filter(Boolean).join(' ')).join('\n\n')+warning};
 }
 const plan=planLesson(ask)!;
 const third=plan.rows[2]?.[0];
 const revised=book.title==='甄女'&&third==='分角色朗读';
 const title=revised?'改为分角色朗读，保留原来的教学目标':name+' · '+(book.title==='甄女'?(plan.goal.includes('反问')?'听出两句反问的语气':'从兄妹对话读懂句意'):'从画面读懂诗句');
 const cast=ask.match(/(?:幼儿|小低|小高)?(?:布布|东东|盼盼|Pax)/gi)||[];
 const speaker=cast.length?Array.from(new Set(cast)).join('、')+'串讲，':'';
 const activity=plan.rows.map(([heading,body],i)=>(i+1)+'. **'+heading+'**　'+body).join('\n');
 const notes=book.title==='甄女'?'“甄”读 zhēn。“女工”的“工”同“功”，保留原字。':'按教材原句听读，释义随学生点选出现。';
 const text='**'+title+'**\n\n'+plan.source+'　'+speaker+plan.goal+'\n\n'+activity+'\n\n**画面**　'+plan.style+'\n\n**教学提示**　'+notes+warning;
 const draft=[(speaker?'请用'+speaker:'')+'讲解'+source+'。','教学目标：'+plan.goal,
   ...plan.rows.map(([heading,body],i)=>(i+1)+'. '+heading+'｜'+body),
   '画面：'+plan.style,'教学提示：'+notes,conflict?'第三句待教研核准，先预览教学方案。':''].filter(Boolean).join('\n');
 return {kind:'reading',topic:ask,text,draft:{text:draft}};
}
