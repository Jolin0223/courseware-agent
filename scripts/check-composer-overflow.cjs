const {chromium}=require('@playwright/test');
const fs=require('fs');
const baseUrl=process.env.DEMO_URL||'http://127.0.0.1:4208';
const prefix=process.env.EVIDENCE_PREFIX||'';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--no-proxy-server']}); const p=await b.newPage({viewport:{width:1440,height:800}}); const mode=process.argv[2]||'before';
await p.goto(baseUrl+'/?demoEntry=edit-failure'); await p.getByRole('button',{name:'返回输入框修改',exact:true}).click();
await p.locator('input[type=file][accept^=".pdf"]').setInputFiles(Array.from({length:8},(_,i)=>({name:`教学参考资料${i+1}.md`,mimeType:'text/markdown',buffer:Buffer.from('# 教学内容\n雨字头')})));
await p.waitForTimeout(4000);
const send=p.getByRole('button',{name:/^发送，/});
const measure=()=>send.evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,inViewport:r.top>=0&&r.bottom<=innerHeight,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});
let result={initial:await measure()}; await p.screenshot({path:`docs/reviews/20261203-composer-overflow/${prefix}${mode}.png`});
if(mode==='after'){
await p.locator('.agent-chat-input-content').evaluate(el=>el.scrollTop=el.scrollHeight);
await p.screenshot({path:`docs/reviews/20261203-composer-overflow/${prefix}after-bottom.png`});
for(const size of [{width:1440,height:800},{width:1280,height:720},{width:1024,height:600}]){await p.setViewportSize(size);await p.waitForTimeout(100); const m=await measure(); if(!m.inViewport||!m.hit)throw Error(JSON.stringify(m));result[`${size.width}x${size.height}`]=m;}
await p.setViewportSize({width:1440,height:800});
const input=p.getByRole('textbox',{name:'直接描述修改'}); await input.fill('整体字体放大一些');await input.blur();const r1=await measure();await input.focus();const r2=await measure();result.focusStable=Math.abs(r1.y-r2.y)<1;if(!result.focusStable)throw Error('focus changed geometry');
await send.click(); await p.waitForTimeout(300);result.submitted=!(await input.inputValue());if(!result.submitted)throw Error('did not send');
}
if(mode==='after'){
await p.goto(baseUrl+'/?demoEntry=edit-failure');await p.getByRole('button',{name:'返回输入框修改',exact:true}).click();
await p.locator('input[type=file][accept^=".pdf"]').setInputFiles([1,2].map(i=>({name:`资料${i}.md`,mimeType:'text/markdown',buffer:Buffer.from('教学')})));await p.waitForTimeout(2200);
const input=p.getByRole('textbox',{name:'直接描述修改'});const positions=[];for(let i=0;i<5;i++){await input.focus();await p.waitForTimeout(200);positions.push(await measure());await input.blur();await p.waitForTimeout(200);positions.push(await measure());}
result.oneImageTwoDocsStable=positions.every(r=>r.inViewport&&r.hit&&Math.abs(r.y-positions[0].y)<1);if(!result.oneImageTwoDocsStable)throw Error('focus loop');
await p.goto(baseUrl+'/');result.homepageVisible=await p.locator('.is-centered .agent-chat-input-toolbar').isVisible();
}
fs.writeFileSync(`docs/reviews/20261203-composer-overflow/${prefix}${mode}.json`,JSON.stringify(result,null,2));console.log(result);await b.close();})().catch(e=>{console.error(e);process.exit(1)});
