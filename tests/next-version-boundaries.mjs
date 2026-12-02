import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch();const p=await b.newPage();
await p.goto('http://127.0.0.1:4196');await p.waitForTimeout(800);
await p.getByRole('button',{name:'教学内容',exact:true}).click();await p.getByText('从双语词书选词',{exact:true}).click();
for(let i=1;i<=5;i++){await p.getByRole('button',{name:`Unit ${i}`,exact:true}).click();await p.getByRole('button',{name:'全选',exact:true}).click();}
assert.equal(await p.locator('.iteach-footer-actions button').last().isDisabled(),true);
await p.getByText('最多选择 30 个单词，请移除多选的词。',{exact:true}).waitFor();
await p.getByRole('button',{name:'关闭',exact:true}).click();
const id=await p.evaluate(async()=>{const {useConversationStore:c}=await import('/src/store/conversationStore.ts');const {discuss}=await import('/src/components/NextVersion/discuss.ts');const id=c.getState().createNewConversation('独立讨论');discuss(id,'帮我规划雨字头识字课',[]);c.getState().renameConversation(id,'重命名后的讨论');return id;});
await p.waitForTimeout(300);await p.reload();await p.waitForTimeout(1000);
let title=await p.evaluate(async id=>(await import('/src/store/conversationStore.ts')).useConversationStore.getState().conversations.find(c=>c.id===id)?.title,id);assert.equal(title,'重命名后的讨论');
await p.evaluate(async id=>(await import('/src/store/conversationStore.ts')).useConversationStore.getState().deleteConversation(id),id);
await p.waitForTimeout(300);await p.reload();await p.waitForTimeout(1000);
title=await p.evaluate(async id=>(await import('/src/store/conversationStore.ts')).useConversationStore.getState().conversations.find(c=>c.id===id)?.title,id);assert.equal(title,undefined);
await b.close();console.log('PASS wordbook 30-word limit, standalone discussion rename/delete survives reload');
