const {chromium,expect}=require('@playwright/test');
const base=process.env.DEMO_BASE_URL||'http://127.0.0.1:4193';
(async()=>{const b=await chromium.launch(base.includes('127.0.0.1')?{}:{channel:'chrome',args:['--no-proxy-server']}),p=await b.newPage({viewport:{width:1600,height:1100}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
const labels=['大纲出来前','大纲确认后','场景方案确认后','修改失败','替换音频失败'];
for(let i=0;i<labels.length;i++){
 await p.goto(base+'/failure-demo',{waitUntil:'domcontentloaded',timeout:60000});await p.getByRole('button',{name:labels[i],exact:true}).click();
 await p.getByRole('link',{name:'在原 Demo 演示：'+labels[i],exact:true}).click();
 await expect(p.locator('.task-failure-reply')).toHaveCount(1);await expect(p.locator('.task-failure-reply')).toBeVisible();await expect(p.getByText(/当前仍可查看第/)).toHaveCount(0);
 await p.screenshot({path:`docs/releases/20261202/${base.includes('127.0.0.1')?'local':'production'}-failure-${i+1}.png`});
 await p.reload();await expect(p.locator('.task-failure-reply')).toHaveCount(1);
 if(i===3){
  const reply=p.locator('.task-failure-reply');
  await expect(reply.getByRole('button')).toHaveCount(2);
  const referenceHeight=await p.getByRole('button',{name:'编辑资源',exact:true}).first().evaluate(el=>el.getBoundingClientRect().height);
  for(const label of ['直接重试','修改需求后重试'])expect(await reply.getByRole('button',{name:label,exact:true}).evaluate(el=>el.getBoundingClientRect().height)).toBe(referenceHeight);
  console.log('PASS retry heights match edit resource:',referenceHeight);
  await reply.getByRole('button',{name:'直接重试',exact:true}).click();
  await expect(p.locator('.task-failure-reply')).toHaveCount(0);
  await expect(p.getByText('已收到修改，正在生成第2版。完成前可继续查看第1版。',{exact:true})).toBeVisible();
  await expect(p.getByRole('textbox',{name:'直接描述修改',exact:true})).toBeEmpty();
  await p.reload({waitUntil:'domcontentloaded'});await expect(p.locator('.task-failure-reply')).toHaveCount(1);
  await p.getByRole('button',{name:'修改需求后重试',exact:true}).click();
  const c=p.locator('.agent-chat-input-area');await expect(p.getByRole('textbox',{name:'场景1修改意见',exact:true})).toHaveValue('开场文字再大一点，方便学生看清。');await expect(p.getByRole('textbox',{name:'直接描述修改',exact:true})).toHaveValue('整体配色参考下面这张图，文字保持清晰。');
  for(const name of ['开场参考图.png','整体配色参考图.png']){await expect(c.getByRole('img',{name,exact:true})).toBeVisible();await expect.poll(()=>c.getByRole('img',{name,exact:true}).evaluate(el=>el.complete&&el.naturalWidth>0),{timeout:30000}).toBe(true);}
  await expect(p.getByText(/原修改内容已带回输入框/)).toHaveCount(0);
  await p.getByRole('textbox',{name:'场景1修改意见',exact:true}).fill('只调整开场标题大小');await p.getByRole('button',{name:/^移除场景 /}).nth(1).click();await p.getByRole('button',{name:/^发送，/}).click();await expect(p.getByText('已收到修改，正在生成第2版。完成前可继续查看第1版。',{exact:true})).toBeVisible();
 }else{
  await expect(p.getByRole('button',{name:'修改需求后重试',exact:true})).toHaveCount(0);await p.getByRole('button',{name:'重试',exact:true}).click();await expect(p.locator('.task-failure-reply')).toHaveCount(0);
  if(i===4)await expect(p.getByText('替换了音频，正在重新生成...',{exact:true})).toBeVisible();
 }
 console.log('PASS',labels[i]);
}
await p.goto(base+'/failure-demo',{waitUntil:'domcontentloaded',timeout:60000});await p.screenshot({path:`docs/releases/20261202/${base.includes('127.0.0.1')?'local':'production'}-failure-hub.png`});
if(errors.length)throw Error(errors.join('\n'));await b.close();console.log('PASS all five real conversations, reload, correct retry actions, image/text recovery and explicit send');})().catch(e=>{console.error(e);process.exit(1)});
