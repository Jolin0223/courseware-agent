// Run from the project root with the production preview running. SHOTS is optional.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const base = process.env.SITE || 'http://127.0.0.1:4249/';
const entry = new URL('?demoEntry=video-upload', base).href;
const sample = fs.readFileSync('public/video-demo/v4/S02-role-voiced-captioned-v4.mp4');
const file = { name: '一起去旅行.mp4', mimeType: 'video/mp4', buffer: sample };
const prompt = '给一年级做听辨练习。视频里三个小朋友在聊天，图图说了“我想去”。视频播完后问：图图说了什么？正确答案：我想去。其他选项：我不知道、我在家。';
const shots = process.env.SHOTS;

async function run() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name }).first();
  const shot = async name => {
    if (!shots) return;
    await page.waitForTimeout(400);
    await page.screenshot({path: path.join(shots, name + '.png')});
  };
  const findLesson = () => page.frames().find(f => f.url().includes('uploadedLesson=1'));
  const start = async () => {
    await page.locator('iframe').first().waitFor({state:'attached'});
    if (!findLesson()) await page.waitForEvent('framenavigated', f => f.url().includes('uploadedLesson=1'));
    const lesson = findLesson();
    assert(lesson, 'Missing uploaded lesson runtime');
    await lesson.getByRole('button', { name: '播放原片' }).click();
    await lesson.waitForFunction(() => document.querySelector('video').currentTime > 0.15);
    assert.equal(await lesson.locator('.uv-question').count(), 0);
    return lesson;
  };
  try {
    await page.goto(entry, {waitUntil:'networkidle'});
    const add = button('上传视频');
    await add.waitFor();
    assert.equal(await add.innerText(), '');
    assert.deepEqual(await add.evaluate(el => [el.offsetWidth, el.offsetHeight]), [32, 32]);
    await shot('01-上传入口');
    await add.hover();
    assert.match(await add.evaluate(el => getComputedStyle(el, '::after').content), /上传视频/);
    await shot('01b-悬停提示');
    const input = page.getByLabel('选择 MP4 视频');
    const expectError = text => page.locator('.uv-warning').filter({hasText:text}).waitFor();
    const transfer = async type => {
      const field = page.locator('textarea:visible').first();
      await field.focus();
      await field.evaluate(async (el, eventType) => {
        const data = new DataTransfer();
        const mp4 = await fetch('/video-demo/v4/S02-role-voiced-captioned-v4.mp4').then(res => res.blob());
        data.items.add(new File([mp4], eventType + '.mp4', {type:'video/mp4'}));
        if (eventType === 'paste') {
          el.dispatchEvent(new ClipboardEvent('paste', {clipboardData:data, bubbles:true, cancelable:true}));
        } else {
          for (const name of ['dragenter', 'dragover', 'drop']) {
            el.dispatchEvent(new DragEvent(name, {dataTransfer:data, bubbles:true, cancelable:true}));
          }
        }
      }, type);
    };
    await input.setInputFiles({...file,name:'测试.mov'});
    await expectError('请上传 MP4');
    await input.setInputFiles({...file,buffer:Buffer.alloc(0)});
    await expectError('文件为空');
    await input.setInputFiles({...file,buffer:Buffer.from('invalid')});
    await expectError('无法播放');
    await transfer('drop');
    await button('预览视频 drop.mp4').waitFor();
    assert(await button(/^发送，/).isDisabled());
    await transfer('paste');
    await expectError('请先移除再上传');
    await button('预览视频 drop.mp4').waitFor();
    await button('移除视频').click();
    await transfer('paste');
    await button('预览视频 paste.mp4').waitFor();
    assert.equal(await page.locator('textarea:visible').first().inputValue(), '');
    await button('移除视频').click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), add.click()]);
    await chooser.setFiles(file);
    await button('预览视频 一起去旅行.mp4').waitFor();
    assert.equal(await page.locator('.uv-chip button').count(), 2);
    assert.equal(await page.locator('.uv-add').count(), 0);
    assert.equal(await page.locator('.uv-upload + .uv-notice').textContent(),
      '视频原片播完后进入互动。AI暂不会自动分析视频，请写明视频内容和玩法插入位置，也可附上参考图供互动练习使用。');
    console.log('PASS icon, file chooser, drop, paste, duplicate guard, remove and notice');
    await shot('02-添加原片');
    await button(/预览视频/).click();
    await page.waitForFunction(() => document.querySelector('.uv-viewer video')?.currentTime > 0.25);
    await shot('03-预览视频');
    await button('关闭弹窗').click();
    await page.locator('textarea:visible').first().fill(prompt);
    await button(/^发送，/).click();
    await button('确认需求，开始生成').waitFor();
    await shot('04-需求确认');
    assert.match(await page.getByLabel('片后互动',{exact:true}).inputValue(), /图图说了什么/);
    await button('确认需求，开始生成').click();
    await button('确认全部场景，生成课件').waitFor();
    await shot('05-场景确认');
    await button('确认全部场景，生成课件').click();
    await page.getByText('使用上传视频',{exact:true}).first().waitFor();
    await button('编辑资源').waitFor({timeout:24000});
    await shot('06-成品');
    const play = await start();
    await shot('07-原片播放');
    const video = play.locator('video');
    const duration = await video.evaluate(el => el.duration);
    assert(Math.abs(duration - 11.417) < 0.1);
    const shell = play.parentFrame();
    await shell.locator('#tools-fold').click();
    await shell.locator('#tools-mute').click();
    await play.waitForFunction(() => document.querySelector('video').muted);
    await play.locator('.uv-question').waitFor({timeout:18000});
    assert(await play.locator('audio').evaluate(el => el.muted));
    await shell.locator('#tools-mute').click();
    await play.waitForFunction(() => !document.querySelector('audio').muted);
    await shell.locator('#tools-fold').click();
    console.log('PASS course mute across video and feedback, unmute');
    await shot('08-互动');
    await play.getByText('我在家').first().click();
    await play.getByText(/再想一想/).waitFor();
    await play.getByText('我想去').first().click();
    await play.getByText(/答对了/).waitFor();
    await play.getByText('重新观看').click();
    await play.waitForFunction(() => document.querySelector('video').currentTime > 0.15);
    assert(await video.evaluate(el => !el.paused && el.currentTime < 3));
    await button('编辑资源').click();
    await page.locator('.vre-tabs').waitFor();
    assert.equal(await page.locator('.vre-tabs [role=tab]').count(),2);
    await page.locator('.vre-cards input[accept="image/*"]').setInputFiles('public/video-demo/v4/S02-final-poster-v4.jpg');
    await button('使用此图').waitFor();
    await shot('09-更换图片');
    await button('使用此图').click();
    await page.getByRole('tab',{name:/音频资源/}).click();
    await page.locator('.vre-cards input[accept="audio/*"]').setInputFiles('public/video-demo/v3/audio/S02_tutu_v3.mp3');
    await button('使用此音频').waitFor();
    await shot('10-更换配音');
    await button('使用此音频').click();
    await button('确认全部替换').click();
    await page.getByText('第2版',{exact:true}).first().waitFor({timeout:25000});
    const revised = await start();
    await revised.locator('video').evaluate(el => { el.currentTime = el.duration - 0.4; });
    await revised.locator('.uv-question').waitFor();
    assert.equal(await revised.locator('video').evaluate(el => el.duration), duration);
    assert.match(await revised.locator('.uv-art img').getAttribute('src'), /^data:image/);
    assert.match(await revised.locator('audio').getAttribute('src'), /^data:audio/);
    await shot('11-替换后互动');
    await revised.getByText('我想去').first().click();
    await revised.waitForFunction(() => document.querySelector('audio').currentTime > 0);
    console.log('PASS upload, playback, interaction, replay, image and voice replacement');
    await page.goto(entry + '&sample=1',{waitUntil:'networkidle'});
    await button('预览视频 一起去旅行.mp4').waitFor();
    assert.equal(await page.locator('textarea:visible').first().inputValue(),prompt);
    await button('移除视频').click();
    await page.locator('.vc-format-toggle').click();
    assert.equal(await page.locator('.uv-add').count(),0);
    await page.goto(new URL('?demoEntry=review-1222&step=preview',base).href);
    await button('编辑资源').waitFor();
    assert.equal(await page.locator('.uv-chip').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS sample, H5 switch, existing video example, no page errors');
  } catch(err) {
    console.error((await page.locator('body').innerText()).slice(-350));
    await shot('issue');
    throw err;
  } finally {
    await browser.close();
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });
