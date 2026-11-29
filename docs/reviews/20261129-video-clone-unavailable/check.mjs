import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const origin='http://127.0.0.1:4191';
await page.goto(origin);
async function seed(video){return page.evaluate(async video=>{
 const {useCoursewareStore:s}=await import('/src/store/coursewareStore.ts');
 const {videoProjectStorage:storage}=await import('/src/store/videoProjectStorage.ts');
 const cw={...s.getState().coursewares[0],id:987654,title:'入口验证课件',type:video?'视频互动课件':'互动课件',videoProjectId:undefined};
 const token=crypto.randomUUID();await storage.setItem('clone-request-'+token,JSON.stringify({courseware:cw}));return token;
},video);}
const token=await seed(true);await page.goto(origin+'/?cloneRequest='+token);
await expect(page.getByRole('heading',{name:'一键同款，敬请期待'})).toBeVisible();
await expect(page.locator('.video-clone-unavailable')).not.toContainText(/filePath|messageId|素材ID|重试/);
const info=await page.evaluate(async()=>{const {useConversationStore:s}=await import('/src/store/conversationStore.ts');return s.getState().conversations.filter(c=>c.title.includes('入口验证课件')).length;});expect(info).toBe(0);
await page.reload();await expect(page.getByRole('heading',{name:'一键同款，敬请期待'})).toBeVisible();
await page.setViewportSize({width:1024,height:768});await page.screenshot({path:'docs/reviews/20261129-video-clone-unavailable/after-1024.png'});
expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
await page.locator('.video-clone-create').click();await expect(page).toHaveURL(origin+'/');await expect(page.locator('.video-clone-unavailable')).toHaveCount(0);
const normal=await seed(false);await page.goto(origin+'/?cloneRequest='+normal);await expect(page).toHaveURL(origin+'/');await expect(page.locator('.video-clone-unavailable')).toHaveCount(0);
await page.goto(origin);await page.evaluate(async()=>{const {useCoursewareStore:s}=await import('/src/store/coursewareStore.ts');const cw=s.getState().coursewares[0];s.getState().updateCourseware(cw.id,{type:'视频互动课件'});window.postMessage({type:'clone-courseware',coursewareId:cw.id},location.origin);});
await expect(page.getByRole('heading',{name:'一键同款，敬请期待'})).toBeVisible();expect(errors).toEqual([]);
await fs.writeFile('docs/reviews/20261129-video-clone-unavailable/checks.json',JSON.stringify({checks:['video cloneRequest intercepted without new conversation','no technical errors or retry','refresh stable','1024 viewport no overflow','create exit works','normal cloneRequest preserved','video message entry intercepted'],errors},null,2));
console.log('PASS entry guards, normal clone regression, refresh, exit, layout');await browser.close();
