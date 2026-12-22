import { matchClassicTextFromPrompt, matchWordBookFromPrompt } from './autoResolvePromptAssets';
import type { LessonFixture, VideoSegment } from './model';
import type { UploadedAttachment } from '../../types';

export function resolveReading(text:string) {
  const q=text.replace(/\s+/g,'');
  const book=matchClassicTextFromPrompt(q);
  if(book)return {book};
  if(q.includes('咏鹅')&&!/人教|妙笔/.test(q))return {question:'这次用人教版还是妙笔版？请在输入里补充教材名。'};
  if(/真女|贞女/.test(q))return {question:'你想讲的是妙笔《甄女》吗？请核对篇名或补充首句。'};
  if(/甄女|静夜思|咏鹅|古诗|古文|文言文/.test(q))return {question:'还没找到对应版本。请补充篇名、教材或原文。'};
  return {};
}

export function planLesson(text:string,inputs:UploadedAttachment[]=[]){
 const hit=resolveReading(text);
 const b=hit.book;
 const word=inputs.find(a=>a.teachingSource?.type==='word-book')?.teachingSource;
 const unit=word?undefined:matchWordBookFromPrompt(text);
 const words=word?.wordItems||unit?.words;
 if(!b&&!words?.length&&/问候/.test(text)&&/Cindy/i.test(text)&&/Oscar/i.test(text)&&/PW/i.test(text))return {
  rows:[['见面打招呼','Cindy 走进教室向 Oscar 说早上好，听一听 Oscar 怎么回答。'],['听懂问候','Oscar 问 How are you? 请学生选出合适的回答，再听 Cindy 示范。'],['同桌轮流问答','同桌一人扮演 Cindy，一人扮演 Oscar。交换角色，再问候一次。']],
  title:'英语问候',goal:'听懂早晨见面时的英语问候，能主动打招呼并回应同伴。',style:'清晨的教室，暖黄色阳光照进窗户。两人对话时依次点亮对应的对话框。',subject:'英语',grade:'三年级',source:'双语 PW'
 };
 if(!b&&!words?.length)return;
 const prose=b?.title==='甄女';
 const activity=/换.*玩法|配音挑战|换.*互动|分角色朗读|角色扮演|给甄女配音/.test(text)&&!/换回接话|改回接话/.test(text);
 const explanation=/句意|释义|通假字|注音/.test(text)&&!/反问/.test(text);
 const rows=prose?[
  ['书房里的疑问','兄长走近正在读书的甄女。先猜一猜，他为什么要拦住她？'],
  ['听兄长发问','随画面分句听读。读到“将焉用耶”停下，用自己的话说说兄长的意思。'],
  [activity?'分角色朗读':'替甄女接话',activity?'同桌一人读兄长，一人读甄女。交换角色再读，点原句听示范，说说哪几个字读出了反问的语气。':'全班先说，代表点选回应气泡。再听甄女原话，比较她和兄长的语气。'],
  explanation?['读懂“女工”','点开“女工”看注释，理解“工”同“功”。对照译文说说甄女为什么读书。']:['找出两个反问句','辨认“将焉用耶”和“何由知之”，分别找出是谁在发问。选完在原处说明理由。'],
  ['回到原文','跟读后合上提示，沿着“喜读书、兄长发问、甄女回应”的线索复述。']
 ]:b?[
  ['看图入诗','从画面找出与《'+b.title+'》有关的景物，先说看到什么。'],
  ['听读诗句','逐句听读，跟读时体会停顿。点击关键词看教材注释。'],
  ['从诗句找证据','看图找出对应诗句，说出理由，再循关键词背诵。']
 ]:[
  ['看图说词','观察情境，试着说出 '+words!.map(w=>w.word).join('、')+'。'],
  ['听音找图','播放已核准的单词示范音，作答前隐藏单词和答案提示。'],
  ['用词表达','选择两个学过的词，和同桌说一句话，再听示范。']
 ];
 const title=b?'《'+b.title+'》':word?.name||unit!.label;
 const goal=prose?explanation?'读准“甄”，结合“女工”的注释读懂兄长的问话，用自己的话说出甄女坚持读书的理由。':'读懂兄长与甄女的对话，找出两个反问句，读出两人不同的语气。':b?'有节奏地朗读'+title+'，结合注释和画面说出诗句的意思。':'听懂并说出本课单词，能在生活情境中使用其中两个词。';
 const style=prose?'暖光书房，木案和书简贯穿全课。人物用圆润的三维造型，米色题板配深棕大字，重点词用朱红色。回应气泡放在中下方，避开人脸和字幕。':b?'沿用同一幅诗境，诗句逐行点亮。留白处显示释义，重点字用主题色。':'明亮教室，实物图清晰，听辨时隐藏答案文字。';
 // The editable plan is the source for this demo. A different lesson starts fresh.
 const draft=text.split(/\r?\n/);
 const adopted=b&&draft[0].includes('讲解'+b.book+' · '+b.grade+b.term+' '+title);
 if(adopted){
   const steps=draft.map(line=>line.match(/^\d+\.\s*([^｜]+)｜(.+)$/)).filter((x):x is RegExpMatchArray=>Boolean(x));
   if(steps.length) rows.splice(0,rows.length,...steps.map(m=>[m[1],m[2]]));
 }
 const field=(prefix:string,fallback:string)=>adopted?draft.find(l=>l.startsWith(prefix))?.slice(prefix.length).trim()||fallback:fallback;
 return {rows,title,goal:field('教学目标：',goal),style:field('画面：',style),subject:b?'语文':'英语',grade:b?.grade||unit?.grade||word?.wordBook?.grade||'',source:b?b.book+' · '+b.grade+b.term+' '+title:title};
}

export function adaptLesson(f:LessonFixture,request:string,inputs:UploadedAttachment[]){
 const plan=planLesson(request,inputs);
 if(!plan)return f;
 const {title,subject,grade,goal,style,rows}=plan;
 const segments:VideoSegment[]=rows.map(([chapter,purpose],i)=>({
  ...f.segments[Math.min(i,2)],id:'part-'+(i+1),chapter,title:chapter,purpose,visual:style,
  kind:i===1?'mixed':'h5',interaction:purpose,dialogue:'',seconds:i===1?12:0,transition:'按课堂进度继续',next:i+1<rows.length?'进入下一环节':'结束本课'
 }));
 return {...f,id:'generic',title,subject,grade,framework:{userRequirement:goal,featureDesign:rows.map(r=>r[0]).join(' → '),designStyle:style},segments,assets:[]};
}

