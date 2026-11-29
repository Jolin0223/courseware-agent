import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const out='docs/reviews/20261129-scene-input';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1920,height:1080}}),checks=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
const check=(name,ok)=>{expect(ok,name).toBeTruthy();checks.push(name);console.log('PASS',name);};
try{
 await page.goto(process.env.DEMO_URL||'http://127.0.0.1:4191/');
 const id=await page.evaluate(async()=>{
  const url=p=>performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname===p)?.name||p;
  const {useConversationStore:c}=await import(url('/src/store/conversationStore.ts'));
  const {useVideoCoursewareStore:s}=await import(url('/src/store/videoCoursewareStore.ts'));
  const flow=await import(url('/src/components/VideoCourseware/workflow.ts'));
  const {wukongFixture:f,exampleAttachments}=await import(url('/src/data/videoCourseware/fixtures.ts'));
  if(!s.persist.hasHydrated())await new Promise(resolve=>{const stop=s.persist.onFinishHydration(()=>{stop();resolve();});});
  const cid=c.getState().createNewConversation('整课修改验证');flow.startVideoProject(cid,f.request,exampleAttachments,{contentFormat:'video'});const id='video-'+cid;
  const tick=()=>{const job=s.getState().projects[id].job;flow.advanceVideoJobs(job.start+job.duration);};
  tick();flow.confirmOutline(id);tick();tick();tick();flow.confirmVideoPlan(id);tick();tick();return id;
 });
 const project=()=>page.evaluate(async id=>{const url=performance.getEntriesByType('resource').find(e=>new URL(e.name).pathname==='/src/store/videoCoursewareStore.ts')?.name;return (await import(url)).useVideoCoursewareStore.getState().projects[id];},id);

 const before=await project(),shell=page.locator('.agent-chat-input-shell').last();
 const scenes=[before.segments[0],before.segments.find(s=>s.id==='learn')];
 await shell.getByRole('button',{name:'选择场景修改',exact:true}).click();
 for(const [i,scene] of scenes.entries()){
  await shell.getByRole('button',{name:new RegExp(scene.title)}).click();
  const row=shell.locator(`[data-scene-edit="${scene.id}"]`);
  await row.getByPlaceholder('填写这个场景的修改意见').fill(i?'雨字提示放大，保持Q版画风和16:9比例':'封面标题更清晰，保持人物造型一致');
  const chooserPromise=page.waitForEvent('filechooser');
  await row.getByRole('button',{name:'添加本场图片'}).click();
  await (await chooserPromise).setFiles('public/wukong/assets/images/v10/cover.png');
  await expect(row.locator('img')).toHaveCount(1);
 }
 await shell.locator('textarea').last().fill('整体保持现在的画风');
 const first=shell.locator('[data-scene-edit]').first();
 const input=first.locator('textarea');
 if(process.env.PHASE==='after') {
  await expect(first.locator('.ci-scene-composer img')).toHaveCount(1);
  check('参考图位于文字上方且同属输入边框',await first.evaluate(el=>{
   const image=el.querySelector('.ci-scene-composer img'),text=el.querySelector('textarea');
   return image.getBoundingClientRect().bottom<=text.getBoundingClientRect().top;
  }));
  check('添加图片为与主输入框一致的纯图标按钮',await first.getByRole('button',{name:'添加本场图片'}).evaluate(el=>el.textContent.trim()===''&&el.classList.contains('ci-icon-btn')&&el.querySelector('svg').getAttribute('width')==='19'));

  await input.fill(Array.from({length:6},(_,i)=>`第${i+1}行：保持人物造型，放大本场标题。`).join('\n'));
  check('6行完整显示，无文字内滚动',await input.evaluate(el=>el.clientHeight>=el.scrollHeight && el.offsetHeight===124));
  await input.fill(Array.from({length:9},(_,i)=>`第${i+1}行修改要求`).join('\n'));
  check('超过6行后高度封顶且内部滚动',await input.evaluate(el=>el.offsetHeight===124 && el.scrollHeight>el.clientHeight && getComputedStyle(el).overflowY==='auto'));
  check('外层场景列表高度保持260px上限',await first.evaluate(el=>el.parentElement.getBoundingClientRect().height<=260));
  await input.evaluate(el=>el.parentElement.parentElement.parentElement.scrollTop=0);
  await shell.screenshot({path:out+'/after-long.png'});
  await input.fill('封面标题更清晰，保持人物造型一致');
  check('删短文字后恢复默认54px',await input.evaluate(el=>el.offsetHeight===54));
  await first.getByRole('button',{name:/移除参考图/}).click();
  await expect(first.locator('img')).toHaveCount(0);
  const bytes=Array.from(await fs.readFile('public/wukong/assets/images/v10/cover.png'));
  await input.evaluate((el,bytes)=>{
   const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],'粘贴截图.png',{type:'image/png'}));
   el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  },bytes);
  await expect(first.locator('.ci-scene-composer img')).toHaveCount(1);
  check('真实粘贴事件将图片放入本场输入框，其他场图片保留',await shell.locator('[data-scene-edit]').last().locator('img').count()===1);
  await first.getByRole('button',{name:/放大查看参考图/}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button',{name:'关闭',exact:true}).click();
 }
 await first.evaluate(el=>el.parentElement.scrollTop=0);
 await shell.screenshot({path:out+'/'+(process.env.PHASE||'before')+'.png'});
 if(process.env.PHASE==='after'){
  await page.setViewportSize({width:1135,height:853});
  await shell.screenshot({path:out+'/after-narrow.png'});
  check('窄窗口输入框无水平溢出',await first.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.getByRole('button',{name:/发送，/}).last().click();
  await expect(page.getByLabel('已发送的场景修改').locator('img')).toHaveCount(2);
  check('提交仍携带两场各自的图片与文字',await page.getByLabel('已发送的场景修改').getByText('封面标题更清晰，保持人物造型一致',{exact:true}).count()===1);
  // Reopen a fresh set after submission; fill earlier scenes before selecting scene 5.
  await expect.poll(async()=>(await project()).phase,{timeout:30000}).toBe('ready');
  if(await shell.getByRole('button',{name:'选择场景修改',exact:true}).getAttribute('aria-expanded')==='false')
   await shell.getByRole('button',{name:'选择场景修改',exact:true}).click();
  const current=await project();
  for(const scene of current.segments.slice(0,4)){
   await shell.getByRole('button',{name:new RegExp(scene.title)}).click();
   await shell.locator(`[data-scene-edit="${scene.id}"] textarea`).fill('已有修改意见\n'.repeat(8));
  }
  const target=current.segments[4];
  const previousPosition=await shell.evaluate(el=>el.getBoundingClientRect().top);
  await shell.getByRole('button',{name:new RegExp(target.title)}).click();
  const targetRow=shell.locator(`[data-scene-edit="${target.id}"]`);
  await expect(targetRow.locator('textarea')).toBeFocused();
  check('前4场长文后选中第5场，自动定位并聚焦输入框',await targetRow.evaluate(el=>{
   const list=el.parentElement, box=el.getBoundingClientRect(), viewport=list.getBoundingClientRect();
   return list.scrollTop>0 && box.top>=viewport.top-1 && box.bottom<=viewport.bottom+1;
  }));
  check('定位不移动外层会话面板',Math.abs((await shell.evaluate(el=>el.getBoundingClientRect().top))-previousPosition)<1);
  await shell.screenshot({path:out+'/after-scene-five.png'});
  await targetRow.locator('textarea').fill('场景5修改意见');
  check('定位后前4场输入仍保留',await shell.locator('[data-scene-edit] textarea').first().inputValue()==='已有修改意见\n'.repeat(8));
  check('无页面脚本错误',errors.length===0);
  await fs.writeFile(out+'/checks.json',JSON.stringify({checks,errors},null,2));
 }
}finally{await browser.close();}
