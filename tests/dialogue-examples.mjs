import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const out='docs/reviews/20261203-open-dialogue/examples';mkdirSync(out,{recursive:true});
const b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4196/?demoEntry=discussion');
 await p.getByRole('textbox',{name:'对话内容'}).waitFor();
 const matrix=await p.evaluate(async()=>{
  const {replyToDialogue:answer}=await import('/src/components/NextVersion/dialogueReply.ts');
  const {dialogueExamples}=await import('/src/components/NextVersion/dialogueExamples.ts');
  const {useVideoCoursewareStore}=await import('/src/store/videoCoursewareStore.ts');
  const project=structuredClone(Object.values(useVideoCoursewareStore.getState().projects).at(-1));
  if(!project)throw Error('fixture missing');
  const plan=(q,reply,proj=project)=>({discussion:true,conversationId:'matrix',projectId:proj?.id,baseVersion:proj?.revision,request:q,context:[q],proposal:reply.text,reply,attachments:[]});
  const rewriteQ='把第二场台词润色一下，更口语化';
  const rewrite=plan(rewriteQ,answer(rewriteQ,undefined,project,[]));
  const ideaQ='我想做一个讲解颜色单词的课件，适合大班的';
  const ideas=plan(ideaQ,answer(ideaQ,undefined,undefined,[]),undefined);ideas.projectId=undefined;ideas.baseVersion=undefined;
  const visualQ='图片太小了，帮我想想怎么改',visual=plan(visualQ,answer(visualQ,undefined,project,[]));
  const cases=dialogueExamples.map(([group,q],i)=>{
   let proj=project,prior,attachments=[],context='第 1 版悟空课件';
   if(i>=8&&i<=13){proj=undefined;prior=i===8?undefined:ideas;context=i===8?'新建，尚无课件':'新建，已讨论颜色词方案';}
   if([15,16,17,33,34,35,41,42].includes(i)){prior=rewrite;context='已有课件，上一轮已润色第二场';}
   if(i===36){proj=undefined;prior=ideas;context='新建，已讨论颜色词方案';}
   if(i===40){prior=visual;context='已有课件，上一轮讨论放大图片';}
   if(i===29){attachments=[{id:'sample-words',type:'wordbook',name:'已选单词',teachingSource:{wordItems:[{word:'book'},{word:'ruler'},{word:'pencil'}]}}];context='已有课件，已选 book、ruler、pencil';}
   if([46,47].includes(i)){proj=undefined;context='新建，尚无课件';}
   const r=answer(q,prior,proj,attachments);
   return {number:i+1,group,q,context,reply:r};
  });
  const follow={};
  for(const i of [10,15,16,17,33,34,36,40,42])follow[i+1]=answer(dialogueExamples[i][1],undefined,project,[]);
  const hero=answer('只看悟空的台词，按场景列出来',undefined,project,[]);
  const changed=structuredClone(project);changed.revision++;
  const stale=answer('就按刚才讨论的改',rewrite,changed,[]);
  const first=answer('第一个方向更好，展开说说',ideas,undefined,[]);
  const third=answer('第三个方向更好，展开说说',ideas,undefined,[]);
  const short=answer('再短一点，适合一年级',rewrite,project,[]);
  const english=answer('把刚才那段翻译成英文',plan('再短一点',short),project,[]);
  const readAfter=plan('看台词',answer('把台词发给我',rewrite,project,[]));
  const resume=answer('就按刚才讨论的改',readAfter,project,[]);
  const fresh=answer('把全部台词发给我',undefined,undefined,[]);
  const materials=answer('看看我上传的图片有什么问题',undefined,project,[{id:'x',type:'image',name:'sample.png'}]);
  const combined=answer('把第二场台词发给我，并润色一下',undefined,project,[]);
  const topicSwitch=answer('我想做一个讲解颜色单词的课件，适合大班的',plan('天气故事',answer('我想设计天气故事',undefined,undefined,[]),undefined),undefined,[]);
  const compoundEdits=answer('把第二场台词润色一下，并把第三场台词缩短',undefined,project,[]);
  return {cases,follow,hero,stale,first,third,short,english,resume,fresh,materials,combined,topicSwitch,compoundEdits};
 });
 const expected=['transcript','transcript','scene','goals','outline','assets','settings','duration','ideas','ideas','develop','competition','interaction','pacing','rewrite','rewrite','rewrite','rewrite','titles','questions','review','explain','age','knowledge','missing','visual','audio','visual','tools','wordbook','materials','lesson','transcript','confirm','confirm','cancel','confirm','external','unavailable','external','target','pause','recap','structure','voice','device','rewrite','scope','clarify','clarify','materials'];
 assert.equal(matrix.cases.length,51);
 for(const [i,c] of matrix.cases.entries()){assert.equal(c.reply.kind,expected[i],`${c.number} ${c.q}`);assert.ok(c.reply.text.length>10);assert.equal(!!c.reply.confirmation,[33,34,36].includes(i),`confirmation ${c.number}`);}
 assert.ok(matrix.hero.rows.every(row=>row[1]==='孙悟空'));
 assert.ok(matrix.cases[5].reply.rows.every(row=>row[0]!=='视频'));
 assert.match(matrix.cases[7].reply.rows[0][1],/视频约/);
 assert.match(matrix.cases[14].reply.rows[0][1],/真的芭蕉扇/);
 assert.match(matrix.cases[16].reply.rows[0][1],/real fan/);
 assert.match(matrix.cases[26].reply.text,/压低背景音乐/);assert.equal(matrix.cases[26].reply.rows,undefined);
 assert.match(matrix.cases[28].reply.text,/显示教师工具/);
 assert.match(matrix.cases[29].reply.text,/book、ruler、pencil/);assert.doesNotMatch(matrix.cases[29].reply.text,/apple|banana/);
 assert.match(matrix.cases[32].reply.text,/没有文件导出/);
 assert.match(matrix.cases[40].reply.draft.edits.opening,/火焰山/);assert.doesNotMatch(matrix.cases[40].reply.draft.edits.opening,/天气图|字卡/);
 assert.match(matrix.cases[43].reply.text,/顺序会倒过来/);
 assert.match(matrix.cases[44].reply.text,/孙悟空/);assert.doesNotMatch(matrix.cases[44].reply.text,/你想调整角色声音/);
 assert.match(matrix.cases[45].reply.text,/平板/);
 assert.equal(matrix.cases[46].reply.rewrite.revised,'请观察，再选一选');
 assert.match(matrix.cases[49].reply.text,/12 个场景/);assert.match(matrix.cases[50].reply.text,/没有收到可用的文档/);
 for(const [number,r] of Object.entries(matrix.follow))assert.equal(r.kind,'clarify',`follow-up without context #${number}`);
 assert.equal(matrix.stale.kind,'clarify');assert.match(matrix.stale.text,/已更新/);
 assert.match(matrix.first.text,/点击后听颜色词/);assert.match(matrix.third.text,/轮流/);
 assert.ok(matrix.short.rewrite.revised.length<matrix.cases[14].reply.rewrite.revised.length);
 assert.match(matrix.english.rewrite.revised,/real fan/);
 assert.equal(matrix.resume.kind,'confirm');assert.equal(matrix.fresh.kind,'clarify');
 assert.match(matrix.materials.text,/尚未取得图片内容/);
 assert.deepEqual(Object.keys(matrix.compoundEdits.draft.edits).sort(),['mission','opening']);
 assert.equal(matrix.combined.kind,'combined');assert.match(matrix.combined.text,/原文/);assert.ok(matrix.combined.draft.edits.opening);
 assert.doesNotMatch(matrix.topicSwitch.draft.text,/教学需求：.*天气故事/);
 writeFileSync(out+'/semantic-matrix.json',JSON.stringify(matrix,null,2));
 assert.equal(await p.locator('.agent-chat-input-toolbar .nv-examples-trigger').count(),0);
 assert.equal(await p.getByRole('button',{name:'示例分类：查看内容'}).count(),1);
 assert.equal(await p.getByRole('button',{name:'全部 51 条'}).count(),0);
 await p.getByRole('button',{name:'更多示例'}).click();
 assert.ok((await p.locator('.nv-example').count())>=15);
 assert.equal(await p.getByText('帮我预订明天的机票').count(),0);
 await p.getByRole('button',{name:'改写内容',exact:true}).click();assert.equal(await p.locator('.nv-example').count(),4);
 await p.getByRole('textbox',{name:'搜索示例'}).fill('改短');assert.equal(await p.locator('.nv-example').count(),1);
 await p.locator('.nv-example').click();
 const input=p.getByRole('textbox',{name:'对话内容'});await p.waitForFunction(()=>document.querySelector('textarea[aria-label="对话内容"]')?.value.includes('把这句改短'));assert.match(await input.inputValue(),/把这句改短/);assert.equal(await p.locator('.nv-dialogue').count(),0);assert.ok(await input.evaluate(el=>el===document.activeElement));
 await p.getByRole('button',{name:'更多示例'}).click();await p.keyboard.press('Escape');assert.equal(await p.locator('.nv-examples-panel').count(),0);
 await p.getByRole('button',{name:/^发送.*↵/}).click();await p.locator('.nv-dialogue').waitFor();await p.waitForFunction(()=>!document.querySelector('[data-stream-state=streaming]'));
 assert.equal(await p.locator('.nv-dialogue').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
 await p.screenshot({path:out+'/reply-white.png'});
 await p.goto('http://127.0.0.1:4196/');await p.getByRole('button',{name:'视频互动课件',exact:true}).click();
 assert.equal(await p.locator('.nv-example-row').count(),0);
 await p.getByRole('button',{name:/工作模式/}).click();await p.getByRole('menuitemradio',{name:'对话模式'}).click();
 assert.equal(await p.getByRole('button',{name:'示例分类：构思想法'}).count(),1);
 await p.screenshot({path:out+'/home.png'});
 await p.getByRole('button',{name:'更多示例'}).click();
 assert.equal(await p.getByText('把刚刚生成的课件的全部台词发给我').count(),0);
 await p.screenshot({path:out+'/all.png'});
 await p.getByRole('button',{name:'关闭示例'}).click();
 await p.setViewportSize({width:1024,height:854});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.ok(await p.getByRole('button',{name:'更多示例'}).isVisible());
 assert.deepEqual(errors,[]);console.log('PASS 51 semantic cases, missing-context variants, actual transcript/assets, read-then-confirm, compound request, example location/filter/fill/focus, white reply, homepage state and narrow screen');
}finally{await b.close()}
