import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const b=await chromium.launch();try{
const p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:4196/?demoEntry=discussion');
const input=p.getByRole('textbox',{name:'对话内容'});await input.waitFor();
const send=async q=>{await input.fill(q);await p.getByRole('button',{name:/^发送.*↵/}).click();await p.locator('.nv-dialogue').last().waitFor();await p.waitForFunction(()=>document.querySelector('.nv-dialogue:last-of-type') && !document.querySelector('[data-stream-state=streaming]'))};
await send('把刚刚生成的课件的全部台词发给我');await p.locator('.nv-dialogue-text h3').first().waitFor();
assert.ok(await p.locator('.nv-dialogue-text h3').count()>5);
assert.equal(await p.locator('.nv-execution').count(),0);
await send('把第二场台词润色一下，更口语化');
await send('就按刚才讨论的改');await p.locator('.nv-execution').waitFor();
await send('取消刚才的修改，我们继续聊');
assert.equal(await p.getByRole('button',{name:'确认修改',exact:true}).count(),0);
await send('把第二场台词润色一下，更口语化');
await send('就按刚才讨论的改');
await p.locator('.nv-execution').last().waitFor();
await p.getByRole('button',{name:'确认修改',exact:true}).click();
await p.locator('.nv-execution-status').filter({hasText:'已提交'}).last().waitFor();
assert.equal(await p.getByRole('button',{name:'确认修改',exact:true}).count(),0);
const matrix=await p.evaluate(async()=>{
 const {replyToDialogue}=await import('/src/components/NextVersion/dialogueReply.ts');
 const {dialogueExamples}=await import('/tests/dialogue-cases.ts');
 const {useVideoCoursewareStore}=await import('/src/store/videoCoursewareStore.ts');
 const project=Object.values(useVideoCoursewareStore.getState().projects).at(-1);
 return dialogueExamples.map(([group,q])=>{const r=replyToDialogue(q,undefined,project,[]);return {group,q,kind:r.kind,text:r.text,rows:r.rows?.length,confirmation:!!r.confirmation}});
});assert.equal(matrix.length,51);
assert.ok(matrix.every(x=>x.text.length>10));
await p.goto('http://127.0.0.1:4196/');await p.getByRole('button',{name:'视频互动课件',exact:true}).click();
await p.getByRole('button',{name:/工作模式/}).click();await p.getByRole('menuitemradio',{name:'对话模式'}).click();
await send('我想做一个讲解颜色单词的课件，适合大班的');
await p.locator('.nv-dialogue').waitFor();
await input.waitFor();assert.equal(await p.getByRole('button',{name:/工作模式：对话模式/}).count(),1);
await send('第二个方向更好，展开说说');
await send('按刚才的想法生成课件');await p.getByRole('button',{name:'确认生成课件'}).waitFor();
assert.match(await p.locator('.nv-execution').last().innerText(),/颜色单词/);
await p.getByRole('button',{name:'确认生成课件'}).click();
await p.locator('.nv-execution-status').filter({hasText:'已提交'}).last().waitFor();
assert.deepEqual(errors,[]);
console.log('PASS transcript, rewrite-confirm-submit, 51 scenarios, fresh conversation mode, multi-turn and new generation');
}finally{await b.close()}
