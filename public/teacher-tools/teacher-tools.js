/* TeacherTools 1.3 | ES5 | One 1920 x 1080 canvas per document.
 * Mount with {scenes:[{id,title}],onAction:function(action,data){...}}.
 * Call active(id) and playing(boolean) from real lesson events. Call destroy() on unload.
 * Menu, play, pause, back, next, sound and mute use the final cb-skin-candy SVGs from icon.css.
 */
(function(global){
  'use strict';
  var icons={
    "play": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M12 5.9 C8.3 4.2 6.3 6.2 5.8 10.2 C5.3 13.7 5.3 18.4 5.9 22 C6.5 26.1 8.8 27.5 12.4 25.8 C17.1 23.7 21.3 21.2 24.7 18.7 C27.4 16.7 27.6 14.7 24.7 12.6 C21.3 10.2 16.6 7.9 12 5.9Z\"/></svg>",
    "pause": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M8.7 4.8 C4.8 4.3 4.5 8 5 15.5 C5.4 22.4 5.4 27.9 9.9 27.1 C13.7 26.4 12.7 20.5 12.8 14.7 C12.8 8.1 13.1 5.4 8.7 4.8Z M23 5.3 C19.1 4.5 19 8.6 18.8 16.4 C18.6 23.6 18.1 27.4 22.3 27.5 C26.1 27.6 26.1 23.1 26.6 17.2 C27.1 10.4 27.4 6.1 23 5.3Z\" /></svg>",
    "back": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 32\"><path d=\"M25 10 C24.7 5.4 22.2 2.1 18.4 2.7 C14.1 3.3 8.7 6.6 5.4 9.8 C1.5 13.5 1.5 18.5 5.4 22.2 C8.7 25.4 14.1 28.7 18.4 29.3 C22.2 29.9 24.7 26.6 25 22 C25.1 20.6 26.2 20 28 20 L31.6 20 C35.8 20 38 18.8 38 16 C38 13.2 35.8 12 31.6 12 L28 12 C26.2 12 25.1 11.4 25 10 Z\" fill=\"currentColor\"/></svg>",
    "next": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 32\"><g transform=\"translate(40 0) scale(-1 1)\"><path d=\"M25 10 C24.7 5.4 22.2 2.1 18.4 2.7 C14.1 3.3 8.7 6.6 5.4 9.8 C1.5 13.5 1.5 18.5 5.4 22.2 C8.7 25.4 14.1 28.7 18.4 29.3 C22.2 29.9 24.7 26.6 25 22 C25.1 20.6 26.2 20 28 20 L31.6 20 C35.8 20 38 18.8 38 16 C38 13.2 35.8 12 31.6 12 L28 12 C26.2 12 25.1 11.4 25 10 Z\" fill=\"currentColor\"/></g></svg>",
    "sound": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M15.2 5.5 C18.5 2.5 20.5 3.9 20.3 8 C20.1 12.7 20.5 20.7 19.8 24.5 C19.1 28 16.9 28.2 14.5 25.5 L10.8 21.5 C9.8 20.4 8.8 20.4 7.4 20.5 C4.1 20.8 2.4 18.8 2.5 15.8 C2.7 12.6 4.6 10.8 7.7 11 C9.1 11.1 10 10.7 11 9.7Z\" /><path d=\"M24.3 9.8 C25.1 8.9 26.8 10.1 28 12.2 C30 15.9 29.2 20.2 26.3 22.6 C24.3 24.3 22.5 22.6 24 20.6 C26 17.9 26.4 15.6 24.2 12.8 C23.5 11.8 23.6 10.6 24.3 9.8Z\" /></svg>",
    "mute": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M15.2 5.5 C18.5 2.5 20.5 3.9 20.3 8 C20.1 12.7 20.5 20.7 19.8 24.5 C19.1 28 16.9 28.2 14.5 25.5 L10.8 21.5 C9.8 20.4 8.8 20.4 7.4 20.5 C4.1 20.8 2.4 18.8 2.5 15.8 C2.7 12.6 4.6 10.8 7.7 11 C9.1 11.1 10 10.7 11 9.7Z\" /><path d=\"M23.1 11.9 C24 11.1 24.8 11.9 25.7 12.9 L26.5 13.8 27.4 12.7 C28.4 11.4 30.1 12.4 29.3 13.9 L28.3 15.8 29.6 17.3 C30.6 18.6 29.3 20 28.1 19 L26.6 17.9 25.4 19.3 C24.3 20.6 22.7 19.4 23.4 18.1 L24.6 16.2 23 14.4 C22.3 13.5 22.3 12.6 23.1 11.9Z\" /></svg>",
    "menu": "<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" fill=\"currentColor\"><path d=\"M4.3 4.9 C6.2 2.9 11 3.3 13 5.1 C15 7 14.6 11.4 12.8 13.2 C10.9 15.1 6.2 14.8 4.2 13 C2.3 11.1 2.5 6.9 4.3 4.9Z M20.2 3.9 C22.4 2.6 27 3.5 28.4 5.8 C29.7 8.1 28.8 12.5 26.6 13.7 C24.4 14.9 20 14 18.6 11.8 C17.2 9.6 17.9 5.4 20.2 3.9Z M4.8 19.4 C6.9 17.7 11.3 18 13.1 20.2 C15 22.4 14 26.6 11.9 28.1 C9.8 29.5 5.2 28.9 3.8 26.6 C2.4 24.4 2.7 21.1 4.8 19.4Z M20.4 19 C22.4 17.4 27 18 28.3 20.1 C29.7 22.4 29 26.9 26.8 28.2 C24.7 29.5 20.4 28.8 18.9 26.6 C17.4 24.5 18.4 20.6 20.4 19Z\" /></svg>",
    "on": "<svg viewBox=\"0 0 32 32\" aria-hidden=\"true\"><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.8\" stroke-linecap=\"round\"><rect x=\"2.8\" y=\"5.8\" width=\"26.4\" height=\"20.4\" rx=\"5.7\"/><path d=\"M8 14h5m5 0h6M8 20h16\"/></g></svg>",
    "off": "<svg viewBox=\"0 0 32 32\" aria-hidden=\"true\"><g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.8\" stroke-linecap=\"round\"><rect x=\"2.8\" y=\"5.8\" width=\"26.4\" height=\"20.4\" rx=\"5.7\"/><path d=\"M8 14h5m5 0h6M8 20h16M4 29L28 3\"/></g></svg>"
};
  var css="\n#teacher-tools{position:absolute;left:0;top:0;right:0;bottom:0;width:1920px;height:1080px;pointer-events:none;font-family:'PingFang SC','Microsoft YaHei',sans-serif;z-index:20}\n#teacher-tools [hidden]{display:none!important}\n#tools-bar{position:absolute;right:26px;bottom:26px;display:flex;align-items:center;padding:8px 11px 10px;background:rgba(248,255,251,.93);border:2px solid rgba(255,255,255,.95);border-radius:56px;box-shadow:0 10px 34px rgba(21,55,45,.28);pointer-events:auto;touch-action:none;user-select:none;cursor:grab}\n#tools-bar:active{cursor:grabbing}\n#tools-grip{width:38px;height:66px;display:flex;align-items:center;justify-content:center;cursor:grab;flex-shrink:0}\n#tools-grip:before{content:\"\";width:18px;height:30px;background:radial-gradient(circle,#3d6e62 2.4px,transparent 2.8px) 0 0 / 9px 10px}\n#tools-bar .tb-btn{width:68px;height:68px;margin:0 6px;border:0;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#0f5c4e;background-color:#ceeade;background-image:linear-gradient(155deg,#effaf6,#ceeade 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.9),0 3px 0 #9ecdbc;flex-shrink:0;transition:transform .1s,filter .12s}\n#tools-bar .tb-btn svg{width:34px;height:34px;pointer-events:none;display:block}\n#tools-bar .tb-btn:hover:not(:disabled){filter:brightness(1.03)}\n#tools-bar .tb-btn:active:not(:disabled){transform:translateY(2px)}\n#tools-bar .tb-btn:focus-visible{outline:4px solid #0d7463;outline-offset:3px}\n#tools-bar .tb-btn:disabled{color:#5c7a72;background-color:#e2ece8;background-image:linear-gradient(155deg,#edf4f1,#dce7e3);box-shadow:0 3px 0 #c1d0cb;opacity:.48;cursor:default}\n#tools-bar .tb-primary{width:76px;height:76px;color:#fff;background-color:#0d7463;background-image:linear-gradient(155deg,#32a893,#0d7463 85%);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 4px 0 #07574a}\n#tools-bar .tb-primary svg{width:38px;height:38px}\n#tools-bar .tb-muted{color:#5f726d;background-color:#dae1de;background-image:linear-gradient(155deg,#eef2f0,#dae1de 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.72),0 3px 0 #bcc6c2}\n#tools-bar .tb-fold{width:56px;height:56px;margin:0 2px 0 4px;border:0;border-radius:50%;padding:0;background:transparent;box-shadow:none;color:#2b6b5d;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}\n#tools-bar .tb-fold svg{width:30px;height:30px;pointer-events:none}\n#tools-bar .tb-fold:hover{background:rgba(17,118,101,.11)}\n#tools-bar.is-compact #tools-subtitles,#tools-bar.is-compact #tools-mute,#tools-bar.is-compact #tools-prev,#tools-bar.is-compact #tools-play,#tools-bar.is-compact #tools-next{display:none}\n#tools-bar.pos-bottom-left{left:32px;right:auto;bottom:26px}\n#tools-bar.pos-top-right{right:26px;top:28px;bottom:auto}\n#tools-shade{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:auto;background:transparent}\n#tools-panel{position:absolute;display:flex;flex-direction:column;width:800px;max-height:880px;overflow:hidden;border:2px solid #b9dfd5;border-radius:26px;background:rgba(250,255,252,.97);box-shadow:0 16px 52px rgba(15,50,42,.26);pointer-events:auto}\n#tools-head{display:flex;align-items:center;padding:18px 24px;border-bottom:2px solid #dceee7;background:#edf8f4;flex-shrink:0}\n#tools-head h1{margin:0;font-size:28px;color:#0f4c41;font-weight:700}\n#tools-close{margin-left:auto;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#3d6b61;font-size:34px;line-height:1;cursor:pointer}\n#tools-close:hover{background:#d7eee6}\n#tools-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-gap:12px;overflow:auto;padding:18px 20px;min-height:0}\n.tools-group,.tools-scenes{display:contents}.tools-group h2{display:none}\n#tools-list button{display:block;width:100%;text-align:left;border:1px solid #cce3da;border-radius:14px;padding:14px 16px;background:#fff;color:#1b4d43;font:inherit;font-size:24px;line-height:1.3;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#tools-list button:hover{background:#eaf7f2}\n#tools-list button[aria-current='step']{background:#0d7463;border-color:#0d7463;color:#fff;font-weight:600}\n\n#tools-bar{background:var(--vc-tool-background,rgba(246,255,249,.94));font-family:var(--vc-tool-font,inherit);border-color:var(--vc-tool-border,rgba(255,255,255,.9));box-shadow:var(--vc-tool-shadow,0 8px 30px rgba(21,55,45,.22));border-radius:var(--vc-tool-radius,56px)}\n#tools-bar button{position:relative;outline-offset:3px}\n#tools-bar .tb-btn svg{width:39px;height:39px;fill:currentColor}\n#tools-bar .tb-primary svg{width:45px;height:45px}\n#tools-bar .tb-btn:not(.tb-primary):not(.tb-muted):not(:disabled){color:var(--vc-tool-text,#115b4c)}\n#tools-bar .tb-primary,#tools-list button[aria-current='step']{background:var(--vc-tool-accent,linear-gradient(145deg,#2caa90,#09695d));color:var(--vc-tool-accent-text,white)}\n#tools-bar .tb-btn:focus,#tools-bar .tb-fold:focus{outline:3px solid #278a80}\n#tools-bar button:hover:focus{outline:none}\n#tools-bar button:hover:after{content:attr(aria-label);pointer-events:none;position:absolute;bottom:calc(100% + 17px);left:50%;transform:translateX(-50%);white-space:nowrap;font:22px/1.4 sans-serif;border-radius:15px;background:#143e3b;color:white;padding:6px 11px}\n#tools-bar button:last-child:hover:after{left:auto;right:0;transform:none}\n#tools-bar.top-tip button:hover:after{top:calc(100% + 17px);bottom:auto}\n#tools-shade{z-index:2}\n#tools-list button{font-size:23px}\n";
  var markup="<div id=\"teacher-tools\" hidden>\n <div id=\"tools-shade\" hidden>\n  <section id=\"tools-panel\" role=\"dialog\" aria-labelledby=\"tools-title\">\n   <header id=\"tools-head\"><h1 id=\"tools-title\">课程目录（点击从头重讲）</h1><button id=\"tools-close\" type=\"button\" aria-label=\"关闭目录\">×</button></header>\n   <div id=\"tools-list\"></div>\n  </section>\n </div>\n <div id=\"tools-bar\" class=\"is-compact\" role=\"toolbar\" aria-label=\"教师控场工具栏\">\n  <span id=\"tools-grip\" title=\"按住拖动工具栏\" aria-hidden=\"true\"></span>\n  <button id=\"tools-menu\" class=\"tb-btn\" type=\"button\" title=\"课程目录\" aria-label=\"课程目录\" aria-expanded=\"false\" aria-controls=\"tools-panel\"></button>\n  <button id=\"tools-subtitles\" class=\"tb-btn\" type=\"button\" title=\"关闭字幕\" aria-label=\"字幕开关\" aria-pressed=\"true\"></button>\n  <button id=\"tools-mute\" class=\"tb-btn\" type=\"button\" title=\"关闭旁白\" aria-label=\"旁白开关\" aria-pressed=\"true\"></button>\n  <button id=\"tools-prev\" class=\"tb-btn\" type=\"button\" title=\"上一场\" aria-label=\"上一场\"></button>\n  <button id=\"tools-play\" class=\"tb-btn tb-primary\" type=\"button\" title=\"暂停/继续\" aria-label=\"暂停或继续\"></button>\n  <button id=\"tools-next\" class=\"tb-btn\" type=\"button\" title=\"下一场\" aria-label=\"下一场\"></button>\n  <button id=\"tools-fold\" class=\"tb-fold\" type=\"button\" title=\"展开教师工具\" aria-label=\"展开教师工具\" aria-expanded=\"false\">\n   <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 6l-6 6 6 6\"/></svg>\n  </button>\n </div>\n</div>";
  function mount(options){
    var canvas=document.getElementById('canvas');
    if(!canvas||!options||!options.scenes||!options.scenes.length)throw Error('Missing canvas or scene list');
    if(canvas.teacherTools)canvas.teacherTools.destroy();
    var style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
    canvas.insertAdjacentHTML('beforeend',markup);
    function label(cn,en){return options.language==='en'?en:cn;}
    function emit(key,data){if(options.onAction)options.onAction(key,data);}
    var root=document.getElementById('teacher-tools'),bar=document.getElementById('tools-bar'),grip=document.getElementById('tools-grip'),menuBtn=document.getElementById('tools-menu'),subBtn=document.getElementById('tools-subtitles'),muteBtn=document.getElementById('tools-mute'),prevBtn=document.getElementById('tools-prev'),playBtn=document.getElementById('tools-play'),nextBtn=document.getElementById('tools-next'),foldBtn=document.getElementById('tools-fold'),shade=document.getElementById('tools-shade'),panel=document.getElementById('tools-panel'),list=document.getElementById('tools-list'),nav=options,tc=(nav&&nav.teacherToolsConfig)||{};
      var orderedIds=[],activeId='',compact=!tc.defaultExpanded,subsOn=tc.defaultSubtitles!==false,muted=false,side=tc.defaultPosition==='bottom-left'?'left':'right',pos=null,drag=null;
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

        root.hidden=false;
        activeId=nav.scenes[0].id;
        applyBarClass();
        if(subBtn&&tc.showSubtitlesToggle===false){subBtn.style.display='none';}
        if(muteBtn&&(!nav.narrationSeparable||tc.showNarrationToggle===false)){muteBtn.style.display='none';}
        setSubUi();setMuteUi();
        glyph(menuBtn,'menu',label('课程目录','Outline'));
        glyph(prevBtn,'back',label('上一场','Previous'));
        glyph(nextBtn,'next',label('下一场','Next'));
        playing(false);
        bar.setAttribute('aria-label',label('教师工具','Teacher tools'));
        grip.title=label('按住拖动','Drag');document.getElementById('tools-close').setAttribute('aria-label',label('关闭目录','Close'));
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
        var rest=[];for(var s=0;s<nav.scenes.length;s++)rest.push(nav.scenes[s].id);addGroup('其他教学环节',rest);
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
        bar.addEventListener('pointerdown',function(e){
          if(e.target!==bar&&e.target!==grip)return;
          closeOutline();
          var rect=document.getElementById('canvas').getBoundingClientRect(),scale=rect.width/1920;
          drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:bar.offsetLeft,top:bar.offsetTop,scale:scale};
          if(bar.setPointerCapture)bar.setPointerCapture(e.pointerId);e.preventDefault();
        });
        bar.addEventListener('pointermove',function(e){
          if(!drag||e.pointerId!==drag.id)return;
          pos={x:drag.left+(e.clientX-drag.x)/drag.scale,y:drag.top+(e.clientY-drag.y)/drag.scale};
          setBarPos();
        });
        function endDrag(e){if(!drag||e.pointerId!==drag.id)return;drag=null;measureSide();}
        bar.addEventListener('lostpointercapture',endDrag);bar.addEventListener('pointerup',endDrag);bar.addEventListener('pointercancel',endDrag);
        function key(e){
          if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing||/^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName)||(e.target||{}).isContentEditable)return;
          if(e.key===' '&&e.target&&list.contains(e.target))return;
          if(e.key==='Escape'){e.preventDefault();if(shade.hidden)openOutline();else closeOutline();return;}
          if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
          if(e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='PageDown'){var i=orderedIds.indexOf(activeId);if(i>=0&&i<orderedIds.length-1){e.preventDefault();goScene(orderedIds[i+1],false);}}
          else if(e.key==='ArrowLeft'||e.key==='ArrowUp'||e.key==='PageUp'){var j=orderedIds.indexOf(activeId);if(j>0){e.preventDefault();goScene(orderedIds[j-1],false);}}
          else if(e.key===' '){e.preventDefault();emit('toggle-play',{});}
          else if(e.key==='r'||e.key==='R'){e.preventDefault();emit('replay',{sceneId:activeId});}
        }
        document.addEventListener('keydown',key);
      function viewportChanged(){setBarPos();measureSide();if(!shade.hidden)openOutline();}
      window.addEventListener('resize',viewportChanged);
      var api={
        active:function(id){if(orderedIds.indexOf(id)!==-1){activeId=id;syncNav();}},
        playing:playing,
        key:function(k){key({key:k,preventDefault:function(){}});},
        destroy:function(){
          document.removeEventListener('keydown',key);window.removeEventListener('resize',viewportChanged);
          canvas.removeChild(root);style.parentNode.removeChild(style);canvas.teacherTools=null;
        }
      };
      canvas.teacherTools=api;return api;
  }
  global.TeacherTools={mount:mount,version:'1.3'};
})(window);
