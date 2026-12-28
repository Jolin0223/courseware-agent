/* TeacherTools 1.5 | ES5 | One 1920 x 1080 canvas per document.
 * Mount with {scenes:[{id,title}],onAction:function(action,data){...}}.
 * Call active(id) and playing(boolean) from real lesson events. Call destroy() on unload.
 * Replay (cb-icon-retry), menu, play, pause, back, next, sound and mute use the final cb-skin-candy SVGs from icon.css.
 */
(function(global){
  'use strict';
  var icons={
    replay: "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M9.2 6.2 C16.8 1 29.9 7.2 29.5 17.1 C29.1 26.9 16.2 32.3 8.1 25 C4.8 22 4.9 18.6 7.4 20 C10.7 22.3 13.4 24.4 17.7 23.5 C23.8 22.1 24.8 14.5 19.5 11.1 C17.2 9.6 14.4 9.2 12.3 10 C13.1 10.9 13.8 11.6 14.4 12.4 C16.1 14.5 15.1 16.3 12.5 15.9 C10.3 15.7 7.8 15.4 5.8 15 C3.4 14.6 2.9 12.8 3.6 10.3 C4.1 8.6 4.8 6.3 5.6 4.7 C6.8 2.1 8.8 2 9 4.7 C9.1 5.3 9.1 5.7 9.2 6.2Z\" /></svg>",
    "play": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M12 5.9 C8.3 4.2 6.3 6.2 5.8 10.2 C5.3 13.7 5.3 18.4 5.9 22 C6.5 26.1 8.8 27.5 12.4 25.8 C17.1 23.7 21.3 21.2 24.7 18.7 C27.4 16.7 27.6 14.7 24.7 12.6 C21.3 10.2 16.6 7.9 12 5.9Z\"/></svg>",
    "pause": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M8.7 4.8 C4.8 4.3 4.5 8 5 15.5 C5.4 22.4 5.4 27.9 9.9 27.1 C13.7 26.4 12.7 20.5 12.8 14.7 C12.8 8.1 13.1 5.4 8.7 4.8Z M23 5.3 C19.1 4.5 19 8.6 18.8 16.4 C18.6 23.6 18.1 27.4 22.3 27.5 C26.1 27.6 26.1 23.1 26.6 17.2 C27.1 10.4 27.4 6.1 23 5.3Z\" /></svg>",
    "back": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 32\"><path d=\"M25 10 C24.7 5.4 22.2 2.1 18.4 2.7 C14.1 3.3 8.7 6.6 5.4 9.8 C1.5 13.5 1.5 18.5 5.4 22.2 C8.7 25.4 14.1 28.7 18.4 29.3 C22.2 29.9 24.7 26.6 25 22 C25.1 20.6 26.2 20 28 20 L31.6 20 C35.8 20 38 18.8 38 16 C38 13.2 35.8 12 31.6 12 L28 12 C26.2 12 25.1 11.4 25 10 Z\" fill=\"currentColor\"/></svg>",
    "next": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 32\"><g transform=\"translate(40 0) scale(-1 1)\"><path d=\"M25 10 C24.7 5.4 22.2 2.1 18.4 2.7 C14.1 3.3 8.7 6.6 5.4 9.8 C1.5 13.5 1.5 18.5 5.4 22.2 C8.7 25.4 14.1 28.7 18.4 29.3 C22.2 29.9 24.7 26.6 25 22 C25.1 20.6 26.2 20 28 20 L31.6 20 C35.8 20 38 18.8 38 16 C38 13.2 35.8 12 31.6 12 L28 12 C26.2 12 25.1 11.4 25 10 Z\" fill=\"currentColor\"/></g></svg>",
    "sound": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M15.2 5.5 C18.5 2.5 20.5 3.9 20.3 8 C20.1 12.7 20.5 20.7 19.8 24.5 C19.1 28 16.9 28.2 14.5 25.5 L10.8 21.5 C9.8 20.4 8.8 20.4 7.4 20.5 C4.1 20.8 2.4 18.8 2.5 15.8 C2.7 12.6 4.6 10.8 7.7 11 C9.1 11.1 10 10.7 11 9.7Z\" /><path d=\"M24.3 9.8 C25.1 8.9 26.8 10.1 28 12.2 C30 15.9 29.2 20.2 26.3 22.6 C24.3 24.3 22.5 22.6 24 20.6 C26 17.9 26.4 15.6 24.2 12.8 C23.5 11.8 23.6 10.6 24.3 9.8Z\" /></svg>",
    "mute": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M15.2 5.5 C18.5 2.5 20.5 3.9 20.3 8 C20.1 12.7 20.5 20.7 19.8 24.5 C19.1 28 16.9 28.2 14.5 25.5 L10.8 21.5 C9.8 20.4 8.8 20.4 7.4 20.5 C4.1 20.8 2.4 18.8 2.5 15.8 C2.7 12.6 4.6 10.8 7.7 11 C9.1 11.1 10 10.7 11 9.7Z\" /><path d=\"M23.1 11.9 C24 11.1 24.8 11.9 25.7 12.9 L26.5 13.8 27.4 12.7 C28.4 11.4 30.1 12.4 29.3 13.9 L28.3 15.8 29.6 17.3 C30.6 18.6 29.3 20 28.1 19 L26.6 17.9 25.4 19.3 C24.3 20.6 22.7 19.4 23.4 18.1 L24.6 16.2 23 14.4 C22.3 13.5 22.3 12.6 23.1 11.9Z\" /></svg>",
    "menu": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M4.3 4.9 C6.2 2.9 11 3.3 13 5.1 C15 7 14.6 11.4 12.8 13.2 C10.9 15.1 6.2 14.8 4.2 13 C2.3 11.1 2.5 6.9 4.3 4.9Z M20.2 3.9 C22.4 2.6 27 3.5 28.4 5.8 C29.7 8.1 28.8 12.5 26.6 13.7 C24.4 14.9 20 14 18.6 11.8 C17.2 9.6 17.9 5.4 20.2 3.9Z M4.8 19.4 C6.9 17.7 11.3 18 13.1 20.2 C15 22.4 14 26.6 11.9 28.1 C9.8 29.5 5.2 28.9 3.8 26.6 C2.4 24.4 2.7 21.1 4.8 19.4Z M20.4 19 C22.4 17.4 27 18 28.3 20.1 C29.7 22.4 29 26.9 26.8 28.2 C24.7 29.5 20.4 28.8 18.9 26.6 C17.4 24.5 18.4 20.6 20.4 19Z\" /></svg>",
    "on": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M6.5 6 C11.5 5 20.5 5 25.5 6 C28 6.5 28.2 11.4 25.4 11.9 C23.5 12.2 21.6 12.2 20.3 12.2 C19.5 12.2 19.3 12.6 19.3 13.5 C19.6 17.5 19.6 21.5 19.2 24.4 C18.9 26.8 17.5 27.6 16 27.6 C14.5 27.6 13.1 26.8 12.8 24.4 C12.4 21.5 12.4 17.5 12.7 13.5 C12.7 12.6 12.5 12.2 11.7 12.2 C10.4 12.2 8.5 12.2 6.6 11.9 C3.8 11.4 4 6.5 6.5 6 Z\"/></svg>",
    "off": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\"><defs><mask id=\"tt-sub-off-m\"><rect width=\"32\" height=\"32\" fill=\"#fff\"/><path d=\"M5.6 5.6 L26.4 26.4\" stroke=\"#000\" stroke-width=\"6.8\" stroke-linecap=\"round\"/></mask></defs><path mask=\"url(#tt-sub-off-m)\" fill=\"currentColor\" d=\"M6.5 6 C11.5 5 20.5 5 25.5 6 C28 6.5 28.2 11.4 25.4 11.9 C23.5 12.2 21.6 12.2 20.3 12.2 C19.5 12.2 19.3 12.6 19.3 13.5 C19.6 17.5 19.6 21.5 19.2 24.4 C18.9 26.8 17.5 27.6 16 27.6 C14.5 27.6 13.1 26.8 12.8 24.4 C12.4 21.5 12.4 17.5 12.7 13.5 C12.7 12.6 12.5 12.2 11.7 12.2 C10.4 12.2 8.5 12.2 6.6 11.9 C3.8 11.4 4 6.5 6.5 6 Z\"/><path fill=\"none\" stroke=\"currentColor\" stroke-width=\"3.4\" stroke-linecap=\"round\" d=\"M5.6 5.6 L26.4 26.4\"/></svg>"
};
  var css="\n#teacher-tools{position:absolute;left:0;top:0;right:0;bottom:0;width:1920px;height:1080px;pointer-events:none;font-family:'PingFang SC','Microsoft YaHei',sans-serif;z-index:20}\n#teacher-tools[hidden],#teacher-tools [hidden]{display:none!important}\n#tools-bar{position:absolute;right:26px;bottom:26px;display:flex;align-items:center;padding:8px 10px 10px 8px;background:rgba(248,255,251,.93);border:2px solid rgba(255,255,255,.95);border-radius:56px;box-shadow:0 10px 34px rgba(21,55,45,.28);pointer-events:auto;touch-action:none;user-select:none;cursor:grab}\n#tools-bar.is-dragging,#tools-bar.is-dragging *{cursor:grabbing!important}\n#tools-grip{width:32px;height:62px;margin-right:2px;display:flex;align-items:center;justify-content:center;cursor:grab;flex-shrink:0;opacity:.68}\n#tools-grip:before{content:\"\";width:16px;height:28px;background:radial-gradient(circle,#3d6e62 2.2px,transparent 2.6px) 0 0 / 8px 9.3px}\n#tools-bar .tb-btn{width:66px;height:66px;margin:0 5px;border:0;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#0f5c4e;background-color:#d6efe5;background-image:linear-gradient(155deg,#f1fbf7,#d6efe5 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.9),0 3px 0 #a9d5c6;flex-shrink:0;transition:transform .1s,filter .12s}\n#tools-bar .tb-btn svg{width:36px;height:36px;pointer-events:none;display:block}\n#tools-bar .tb-btn:hover:not(:disabled){filter:brightness(1.03)}\n#tools-bar .tb-btn:active:not(:disabled){transform:translateY(2px)}\n#tools-bar .tb-btn:focus-visible{outline:4px solid #0d7463;outline-offset:3px}\n#tools-bar .tb-btn:disabled{color:#5c7a72;background-color:#e2ece8;background-image:linear-gradient(155deg,#edf4f1,#dce7e3);box-shadow:0 3px 0 #c1d0cb;opacity:.48;cursor:default}\n#tools-bar .tb-primary{width:66px;height:66px;color:var(--vc-tool-primary-text,var(--vc-tool-text,#0b5548));background:var(--vc-tool-primary-bg,linear-gradient(155deg,#c9efe1,#a1decb 88%));box-shadow:inset 0 2px 0 rgba(255,255,255,.86),inset 0 0 0 2px var(--vc-tool-primary-ring,rgba(15,112,96,.24)),0 3px 0 var(--vc-tool-primary-base,#7ec2ad)}\n#tools-bar .tb-primary svg{width:36px;height:36px}\n#tools-bar .tb-muted{color:#5f726d;background-color:#dae1de;background-image:linear-gradient(155deg,#eef2f0,#dae1de 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.72),0 3px 0 #bcc6c2}\n#tools-bar .tb-fold{width:52px;height:52px;margin:0 2px 0 4px;border:0;border-radius:50%;padding:0;background:transparent;box-shadow:none;color:#2b6b5d;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}\n#tools-bar .tb-fold svg{width:28px;height:28px;pointer-events:none}\n#tools-bar .tb-fold:hover{background:rgba(17,118,101,.11)}\n#tools-bar.is-compact #tools-subtitles,#tools-bar.is-compact #tools-mute,#tools-bar.is-compact #tools-replay,#tools-bar.is-compact #tools-prev,#tools-bar.is-compact #tools-play,#tools-bar.is-compact #tools-next{display:none}\n#tools-bar.pos-bottom-left{left:32px;right:auto;bottom:26px}\n#tools-bar.pos-top-right{right:26px;top:28px;bottom:auto}\n#tools-shade{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:auto;background:transparent}\n#tools-panel{position:absolute;display:flex;flex-direction:column;width:800px;max-height:880px;overflow:hidden;border:2px solid #b9dfd5;border-radius:26px;background:rgba(250,255,252,.97);box-shadow:0 16px 52px rgba(15,50,42,.26);pointer-events:auto}\n#tools-head{display:flex;align-items:center;padding:18px 24px;border-bottom:2px solid #dceee7;background:#edf8f4;flex-shrink:0}\n#tools-head h1{margin:0;font-size:28px;color:#0f4c41;font-weight:700}\n#tools-close{margin-left:auto;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#3d6b61;font-size:34px;line-height:1;cursor:pointer}\n#tools-close:hover{background:#d7eee6}\n#tools-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-gap:12px;overflow:auto;padding:18px 20px;min-height:0}\n.tools-group,.tools-scenes{display:contents}.tools-group h2{display:none}\n#tools-list button{display:block;width:100%;text-align:left;border:1px solid #cce3da;border-radius:14px;padding:14px 16px;background:#fff;color:#1b4d43;font:inherit;font-size:24px;line-height:1.3;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#tools-list button:hover{background:#eaf7f2}\n#tools-list button[aria-current='step']{background:#0d7463;border-color:#0d7463;color:#fff;font-weight:600}\n\n#tools-bar{background:var(--vc-tool-background,rgba(246,255,249,.94));font-family:var(--vc-tool-font,inherit);border-color:var(--vc-tool-border,rgba(255,255,255,.9));box-shadow:var(--vc-tool-shadow,0 8px 30px rgba(21,55,45,.22));border-radius:var(--vc-tool-radius,56px)}\n#tools-bar button{position:relative;outline-offset:3px}\n#tools-bar .tb-btn svg{width:36px;height:36px}\n#tools-bar .tb-primary svg{width:36px;height:36px}\n#tools-bar .tb-btn:not(.tb-primary):not(.tb-muted):not(:disabled){color:var(--vc-tool-text,#115b4c)}\n#tools-list button[aria-current='step']{background:var(--vc-tool-accent,linear-gradient(145deg,#2caa90,#09695d));color:var(--vc-tool-accent-text,white)}\n#tools-bar .tb-btn:focus,#tools-bar .tb-fold:focus{outline:none}\n#tools-bar .tb-btn:focus-visible,#tools-bar .tb-fold:focus-visible{outline:3px solid #278a80}\n#tools-bar button:hover:after{content:attr(aria-label);pointer-events:none;position:absolute;bottom:calc(100% + 17px);left:50%;transform:translateX(-50%);white-space:nowrap;font:22px/1.4 sans-serif;border-radius:15px;background:#143e3b;color:white;padding:6px 11px}\n#tools-bar.is-dragging button:hover:after{display:none}\n#tools-bar button:last-child:hover:after{left:auto;right:0;transform:none}\n#tools-bar.top-tip button:hover:after{top:calc(100% + 17px);bottom:auto}\n#tools-shade{z-index:2}\n#tools-list button{font-size:23px}\n";
  var markup="<div id=\"teacher-tools\" hidden>\n <div id=\"tools-shade\" hidden>\n  <section id=\"tools-panel\" role=\"dialog\" aria-labelledby=\"tools-title\">\n   <header id=\"tools-head\"><h1 id=\"tools-title\">课程目录（点击从头重讲）</h1><button id=\"tools-close\" type=\"button\" aria-label=\"关闭目录\">×</button></header>\n   <div id=\"tools-list\"></div>\n  </section>\n </div>\n <div id=\"tools-bar\" class=\"is-compact\" role=\"toolbar\" aria-label=\"教师控场工具栏\">\n  <span id=\"tools-grip\" title=\"按住拖动工具栏\" aria-hidden=\"true\"></span>\n  <button id=\"tools-menu\" class=\"tb-btn\" type=\"button\" title=\"课程目录\" aria-label=\"课程目录\" aria-expanded=\"false\" aria-controls=\"tools-panel\"></button>\n  <button id=\"tools-subtitles\" class=\"tb-btn\" type=\"button\" title=\"关闭字幕\" aria-label=\"字幕开关\" aria-pressed=\"true\"></button>\n  <button id=\"tools-mute\" class=\"tb-btn\" type=\"button\" title=\"关闭旁白\" aria-label=\"旁白开关\" aria-pressed=\"true\"></button>\n  <button id=\"tools-replay\" class=\"tb-btn\" type=\"button\" aria-label=\"重播\"></button>\n  <button id=\"tools-prev\" class=\"tb-btn\" type=\"button\" title=\"上一场\" aria-label=\"上一场\"></button>\n  <button id=\"tools-play\" class=\"tb-btn tb-primary\" type=\"button\" title=\"暂停/继续\" aria-label=\"暂停或继续\"></button>\n  <button id=\"tools-next\" class=\"tb-btn\" type=\"button\" title=\"下一场\" aria-label=\"下一场\"></button>\n  <button id=\"tools-fold\" class=\"tb-fold\" type=\"button\" title=\"展开教师工具\" aria-label=\"展开教师工具\" aria-expanded=\"false\">\n   <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 6l-6 6 6 6\"/></svg>\n  </button>\n </div>\n</div>";
  function mount(options){
    var canvas=document.getElementById('canvas');
    if(!canvas||!options||!options.scenes||!options.scenes.length)throw Error('Missing canvas or scene list');
    if(canvas.teacherTools)canvas.teacherTools.destroy();
    var style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
    canvas.insertAdjacentHTML('beforeend',markup);
    function label(cn,en){return options.language==='en'?en:cn;}
    function emit(key,data){if(options.onAction)options.onAction(key,data);}
    var root=document.getElementById('teacher-tools'),bar=document.getElementById('tools-bar'),grip=document.getElementById('tools-grip'),menuBtn=document.getElementById('tools-menu'),subBtn=document.getElementById('tools-subtitles'),muteBtn=document.getElementById('tools-mute'),prevBtn=document.getElementById('tools-prev'),playBtn=document.getElementById('tools-play'),nextBtn=document.getElementById('tools-next'),foldBtn=document.getElementById('tools-fold'),shade=document.getElementById('tools-shade'),panel=document.getElementById('tools-panel'),list=document.getElementById('tools-list'),nav=options,tc=(nav&&nav.teacherToolsConfig)||{};
      var replayBtn=document.getElementById('tools-replay');
      function replay(){
        if(root.hidden||replayBtn.disabled||!shade.hidden)return;
        emit('replay',{sceneId:activeId});
      }
      function visible(on){
        closeOutline();
        drag=null;
        bar.classList.remove('is-dragging');
        root.hidden=!on;
        if(on)viewportChanged();
      }
      function replayAvailable(on){
        playBtn.disabled=!on;
        replayBtn.disabled=!on;
        glyph(replayBtn,'replay',on?label('重播','Replay'):label('暂无可重播内容','Nothing to replay'));
      }
      var orderedIds=[],activeId='',compact=!tc.defaultExpanded,subsOn=tc.defaultSubtitles!==false,muted=false,side=tc.defaultPosition==='bottom-left'?'left':'right',pos=null,drag=null,suppressClick=false;
      function clamp(v,max){return Math.max(12,Math.min(max,v));}
      function setBarPos(){if(!pos||!bar)return;pos.x=clamp(pos.x,1920-bar.offsetWidth-12);pos.y=clamp(pos.y,1080-bar.offsetHeight-12);bar.style.left=pos.x+'px';bar.style.top=pos.y+'px';bar.style.right='auto';bar.style.bottom='auto';}
      function updateFoldIcon(){if(!foldBtn)return;var right=side==='right';foldBtn.setAttribute('aria-expanded',String(!compact));foldBtn.removeAttribute('title');foldBtn.setAttribute('aria-label',compact?label('展开教师工具','Expand tools'):label('收起教师工具','Collapse tools'));var path=(compact===right)?'M15 6l-6 6 6 6':'M9 6l6 6-6 6';foldBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';}
      function measureSide(){if(!bar)return;bar.classList.toggle('top-tip',bar.offsetTop<92);side=(bar.offsetLeft+bar.offsetWidth/2<960)?'left':'right';updateFoldIcon();}
      function closeOutline(){if(!shade)return;shade.hidden=true;if(menuBtn)menuBtn.setAttribute('aria-expanded','false');}
      function openOutline(){if(!shade||!bar||!panel)return;shade.hidden=false;if(menuBtn)menuBtn.setAttribute('aria-expanded','true');var bx=bar.offsetLeft,by=bar.offsetTop,bw=bar.offsetWidth,bh=bar.offsetHeight,pw=panel.offsetWidth||720,ph=panel.offsetHeight||420;var left=bx+bw/2>960?bx+bw-pw:bx;var top=by>1080-(by+bh)?by-ph-16:by+bh+16;panel.style.left=clamp(left,1920-pw-16)+'px';panel.style.top=clamp(top,1080-ph-16)+'px';}
      function syncNav(){if(!list)return;var btns=list.querySelectorAll('[data-id]');for(var i=0;i<btns.length;i++){if(btns[i].getAttribute('data-id')===activeId)btns[i].setAttribute('aria-current','step');else btns[i].removeAttribute('aria-current');}var idx=orderedIds.indexOf(activeId);if(prevBtn)prevBtn.disabled=idx<=0;if(nextBtn)nextBtn.disabled=idx<0||idx>=orderedIds.length-1;}
      function goScene(id,reset){
        if(!id)return;
        activeId=id;syncNav();closeOutline();playing(false);
        emit('navigate',{sceneId:id,reset:!!reset});
      }
      function glyph(btn,key,name){
        btn.innerHTML=icons[key];btn.setAttribute('aria-label',name);btn.removeAttribute('title');
      }
      function playing(on){glyph(playBtn,on?'pause':'play',on?label('暂停','Pause'):label('播放','Play'));}
      function setSubUi(){
        subBtn.setAttribute('aria-pressed',String(subsOn));
        subBtn.className='tb-btn'+(subsOn?'':' tb-muted');
        glyph(subBtn,subsOn?'on':'off',subsOn?label('隐藏字幕','Hide subtitles'):label('显示字幕','Show subtitles'));
      }
      function setMuteUi(){
        muteBtn.setAttribute('aria-pressed',String(!muted));
        muteBtn.className='tb-btn'+(muted?' tb-muted':'');
        glyph(muteBtn,muted?'mute':'sound',muted?label('开启旁白','Enable narration'):label('关闭旁白','Mute narration'));
      }
      function applyBarClass(){if(!bar)return;var cls=[];if(compact)cls.push('is-compact');if(tc.defaultPosition&&tc.defaultPosition!=='bottom-right')cls.push('pos-'+tc.defaultPosition);bar.className=cls.join(' ');}

        root.hidden=options.showSceneNavigation===false;
        replayAvailable(options.replayAvailable!==false);
        replayBtn.onclick=replay;
        activeId=nav.scenes[0].id;
        applyBarClass();
        function buttons(cfg){
          var edge=bar.offsetLeft+bar.offsetWidth;
          menuBtn.hidden=cfg.showMenuButton===false;
          prevBtn.hidden=cfg.showPreviousButton===false;
          playBtn.hidden=cfg.showPlayButton===false;
          nextBtn.hidden=cfg.showNextButton===false;
          replayBtn.hidden=cfg.showReplayButton===false;
          subBtn.hidden=cfg.showSubtitlesToggle===false;
          muteBtn.hidden=!nav.narrationSeparable||cfg.showNarrationToggle===false;
          // A malformed or incompatible configuration must not leave an empty toolbar.
          if(menuBtn.hidden&&prevBtn.hidden&&playBtn.hidden&&nextBtn.hidden&&replayBtn.hidden&&subBtn.hidden&&muteBtn.hidden){
            menuBtn.hidden=false;
          }
          if(!root.hidden){
            if(pos&&side==='right')pos.x=edge-bar.offsetWidth;
            viewportChanged();
          }
        }
        buttons(tc);
        setSubUi();setMuteUi();
        glyph(menuBtn,'menu',label('课程目录','Outline'));
        glyph(prevBtn,'back',label('上一场','Previous'));
        glyph(nextBtn,'next',label('下一场','Next'));
        playing(false);
        bar.setAttribute('aria-label',label('教师工具','Teacher tools'));
        if(grip)grip.removeAttribute('title');document.getElementById('tools-close').setAttribute('aria-label',label('关闭目录','Close'));
        document.getElementById('tools-title').textContent=label('课程目录 · 点击从头重讲','Outline · Restart a scene');
        var seen=Object.create(null);
        function addGroup(title,ids){
          var items=[];
          for(var i=0;i<ids.length;i++){var id=ids[i];if(seen[id])continue;var found=null;for(var j=0;j<nav.scenes.length;j++){if(nav.scenes[j].id===id){found=nav.scenes[j];break;}}if(found){seen[id]=true;orderedIds.push(id);items.push(found);}}
          if(!items.length)return;
          var group=document.createElement('section');group.className='tools-group';
          var heading=document.createElement('h2');heading.textContent=title;group.appendChild(heading);
          var wrap=document.createElement('div');wrap.className='tools-scenes';group.appendChild(wrap);
          for(var k=0;k<items.length;k++){(function(sc){var b=document.createElement('button');b.type='button';b.setAttribute('data-id',sc.id);b.textContent=(orderedIds.indexOf(sc.id)+1)+'  '+sc.title;b.title=b.textContent;b.onclick=function(){goScene(sc.id,true);};wrap.appendChild(b);})(items[k]);}
          list.appendChild(group);
        }
        var chs=nav.chapters||[];
        for(var c=0;c<chs.length;c++)addGroup(chs[c].title,chs[c].sceneIds);
        var rest=[];for(var s=0;s<nav.scenes.length;s++)rest.push(nav.scenes[s].id);addGroup(label('其他教学环节','Other scenes'),rest);
        syncNav();measureSide();
        foldBtn.onclick=function(){closeOutline();var rightEdge=bar.offsetLeft+bar.offsetWidth,leftEdge=bar.offsetLeft;compact=!compact;applyBarClass();if(pos){pos.x=side==='right'?rightEdge-bar.offsetWidth:leftEdge;setBarPos();}else if(bar.style.left){setBarPos();}measureSide();};
        menuBtn.onclick=function(){if(shade.hidden)openOutline();else closeOutline();};
        document.getElementById('tools-close').onclick=closeOutline;
        shade.onclick=function(e){if(e.target===shade)closeOutline();};
        prevBtn.onclick=function(){var idx=orderedIds.indexOf(activeId);if(idx>0)goScene(orderedIds[idx-1],false);};
        nextBtn.onclick=function(){var idx=orderedIds.indexOf(activeId);if(idx>=0&&idx<orderedIds.length-1)goScene(orderedIds[idx+1],false);};
        playBtn.onclick=function(){emit('toggle-play',{});};
        if(subBtn)subBtn.onclick=function(){subsOn=!subsOn;setSubUi();emit('toggle-subtitles',{subtitles:subsOn});};
        muteBtn.onclick=function(){muted=!muted;setMuteUi();emit('mute-narration',{muted:muted});};
        bar.addEventListener('click',function(e){
          if(suppressClick){suppressClick=false;e.preventDefault();e.stopPropagation();}
        },true);
        bar.addEventListener('pointerdown',function(e){
          if(e.button&&e.button!==0)return;
          var rect=document.getElementById('canvas').getBoundingClientRect(),scale=(rect.width/1920)||1;
          drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:bar.offsetLeft,top:bar.offsetTop,scale:scale,moved:false};
        });
        function onMove(e){
          if(!drag||e.pointerId!==drag.id)return;
          var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
          if(!drag.moved){
            if(dx*dx+dy*dy<36)return;
            drag.moved=true;closeOutline();bar.classList.add('is-dragging');
            if(bar.setPointerCapture){try{bar.setPointerCapture(e.pointerId);}catch(err){}}
          }
          pos={x:drag.left+dx/drag.scale,y:drag.top+dy/drag.scale};
          setBarPos();
        }
        function endDrag(e){
          if(!drag||e.pointerId!==drag.id)return;
          var wasMoved=drag.moved;drag=null;bar.classList.remove('is-dragging');
          if(wasMoved){suppressClick=true;setTimeout(function(){suppressClick=false;},0);measureSide();}
        }
        window.addEventListener('pointermove',onMove);
        window.addEventListener('pointerup',endDrag);
        window.addEventListener('pointercancel',endDrag);
        bar.addEventListener('lostpointercapture',endDrag);
        function key(e){
          if(root.hidden||e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing||/^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName)||(e.target||{}).isContentEditable)return;
          if(e.key===' '&&e.target&&list.contains(e.target))return;
          if(e.key==='Escape'){e.preventDefault();if(shade.hidden)openOutline();else closeOutline();return;}
          if(!shade.hidden)return;
          if(e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='PageDown'){var i=orderedIds.indexOf(activeId);if(i>=0&&i<orderedIds.length-1){e.preventDefault();goScene(orderedIds[i+1],false);}}
          else if(e.key==='ArrowLeft'||e.key==='ArrowUp'||e.key==='PageUp'){var j=orderedIds.indexOf(activeId);if(j>0){e.preventDefault();goScene(orderedIds[j-1],false);}}
          else if(e.key===' '&&!playBtn.disabled){e.preventDefault();emit('toggle-play',{});}
          else if(e.key==='r'||e.key==='R'){if(!replayBtn.disabled){e.preventDefault();replay();}}
        }
        document.addEventListener('keydown',key);
      function viewportChanged(){setBarPos();measureSide();if(!shade.hidden)openOutline();}
      window.addEventListener('resize',viewportChanged);
      var api={
        active:function(id){if(orderedIds.indexOf(id)!==-1){activeId=id;syncNav();}},
        playing:playing,
        visible:visible,
        buttons:buttons,
        replayAvailable:replayAvailable,
        key:function(k){key({key:k,preventDefault:function(){}});},
        destroy:function(){
          document.removeEventListener('keydown',key);window.removeEventListener('resize',viewportChanged);
          window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',endDrag);window.removeEventListener('pointercancel',endDrag);
          root.hidden=true;if(root.parentNode)root.parentNode.removeChild(root);if(style.parentNode)style.parentNode.removeChild(style);if(canvas.teacherTools===api)canvas.teacherTools=null;
        }
      };
      canvas.teacherTools=api;return api;
  }
  global.TeacherTools={mount:mount,version:'1.5'};
})(window);
