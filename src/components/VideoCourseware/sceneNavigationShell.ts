import { wukongTeacherToolsCSS, wukongTeacherToolsMarkup } from './wukongTeacherTools';

export interface CoursewareSceneNavigation {
  theme: 'wukong';
  scenes: Array<{ id: string; title: string }>;
  chapters: Array<{ title: string; sceneIds: string[] }>;
  navigateMessageType: string;
  activeMessageType: string;
  /** Only true when every narration track in the lesson can be muted independently of character dialogue. */
  narrationSeparable?: boolean;
  /** Controlled host configuration editable via R1 revision agent or courseware settings. */
  teacherToolsConfig?: {
    defaultPosition?: 'bottom-right' | 'bottom-left' | 'top-right';
    defaultExpanded?: boolean;
    defaultSubtitles?: boolean;
    showSubtitlesToggle?: boolean;
    showNarrationToggle?: boolean;
  };
}

/** Each lesson opts into its own teacher-tool design and navigation adapter. */
export function buildCoursewareShellHTML(
  lessonUrl: string,
  setupMessage: unknown,
  navigation?: CoursewareSceneNavigation,
  pauseMessageType = 'pause-video-courseware',
) {
  const safeUrl = lessonUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const themedNavigation = navigation?.theme === 'wukong' ? navigation : undefined;
  const data = JSON.stringify({ setupMessage, navigation: themedNavigation, pauseMessageType }).replace(/</g, '\\u003c');
  const origin = JSON.stringify(location.origin);
  return `<!doctype html><html lang="zh-CN"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
    *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0b1220}#canvas{position:absolute;left:50%;top:50%;width:1920px;height:1080px;overflow:hidden;transform:translate(-50%,-50%) scale(var(--canvas-scale,0));background:#000}#lesson{position:absolute;inset:0;display:block;width:100%;height:100%;border:0}
    ${themedNavigation ? wukongTeacherToolsCSS : ''}
  </style></head><body><div id="canvas"><iframe id="lesson" title="互动课件" src="${safeUrl}" allow="autoplay; fullscreen"></iframe>${themedNavigation ? wukongTeacherToolsMarkup : ''}</div><script>
    (function(){
      var config=${data},origin=${origin},frame=document.getElementById('lesson'),root=document.getElementById('teacher-tools'),bar=document.getElementById('tools-bar'),grip=document.getElementById('tools-grip'),menuBtn=document.getElementById('tools-menu'),ccBtn=document.getElementById('tools-cc'),muteBtn=document.getElementById('tools-mute'),prevBtn=document.getElementById('tools-prev'),playBtn=document.getElementById('tools-play'),nextBtn=document.getElementById('tools-next'),foldBtn=document.getElementById('tools-fold'),shade=document.getElementById('tools-shade'),panel=document.getElementById('tools-panel'),list=document.getElementById('tools-list'),nav=config.navigation,tc=(nav&&nav.teacherToolsConfig)||{};
      function resizeCanvas(){document.getElementById('canvas').style.setProperty('--canvas-scale',Math.min(window.innerWidth/1920,window.innerHeight/1080));}
      resizeCanvas();window.addEventListener('resize',resizeCanvas);
      var orderedIds=[],activeId='',compact=!tc.defaultExpanded,ccOn=tc.defaultSubtitles!==false,muted=false,side=tc.defaultPosition==='bottom-left'?'left':'right',pos=null,drag=null;
      function clamp(v,max){return Math.max(12,Math.min(max,v));}
      function setBarPos(){if(!pos||!bar)return;pos.x=clamp(pos.x,1920-bar.offsetWidth-12);pos.y=clamp(pos.y,1080-bar.offsetHeight-12);bar.style.left=pos.x+'px';bar.style.top=pos.y+'px';bar.style.right='auto';bar.style.bottom='auto';}
      function updateFoldIcon(){if(!foldBtn)return;var right=side==='right';foldBtn.setAttribute('aria-expanded',String(!compact));foldBtn.title=compact?'展开教师工具':'收起教师工具';foldBtn.setAttribute('aria-label',foldBtn.title);var path=(compact===right)?'M15 6l-6 6 6 6':'M9 6l6 6-6 6';foldBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';}
      function measureSide(){if(!bar)return;side=(bar.offsetLeft+bar.offsetWidth/2<960)?'left':'right';updateFoldIcon();}
      function closeOutline(){if(!shade)return;shade.hidden=true;if(menuBtn)menuBtn.setAttribute('aria-expanded','false');}
      function openOutline(){if(!shade||!bar||!panel)return;shade.hidden=false;if(menuBtn)menuBtn.setAttribute('aria-expanded','true');var bx=bar.offsetLeft,by=bar.offsetTop,bw=bar.offsetWidth,bh=bar.offsetHeight,pw=panel.offsetWidth||720,ph=panel.offsetHeight||420;var left=bx+bw/2>960?bx+bw-pw:bx;var top=by>1080-(by+bh)?by-ph-16:by+bh+16;panel.style.left=clamp(left,1920-pw-16)+'px';panel.style.top=clamp(top,1080-ph-16)+'px';}
      function syncNav(){if(!list)return;var btns=list.querySelectorAll('[data-id]');for(var i=0;i<btns.length;i++){if(btns[i].getAttribute('data-id')===activeId)btns[i].setAttribute('aria-current','step');else btns[i].removeAttribute('aria-current');}var idx=orderedIds.indexOf(activeId);if(prevBtn)prevBtn.disabled=idx<=0;if(nextBtn)nextBtn.disabled=idx<0||idx>=orderedIds.length-1;}
      function goScene(id,reset){if(!id)return;activeId=id;syncNav();if(frame.contentWindow)frame.contentWindow.postMessage({type:nav.navigateMessageType,sceneId:id,reset:Boolean(reset)},origin);closeOutline();}
      function setCcUi(){if(!ccBtn)return;ccBtn.setAttribute('aria-pressed',String(ccOn));ccBtn.className='tb-btn'+(ccOn?'':' tb-muted');ccBtn.title=ccOn?'关闭字幕':'开启字幕';ccBtn.innerHTML=ccOn?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.2 10.2a2 2 0 1 0 0 3.6M16.2 10.2a2 2 0 1 0 0 3.6"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.2 10.2a2 2 0 1 0 0 3.6M16.2 10.2a2 2 0 1 0 0 3.6M4 20L20 4"/></svg>';}
      function setMuteUi(){if(!muteBtn)return;muteBtn.setAttribute('aria-pressed',String(!muted));muteBtn.className='tb-btn'+(muted?' tb-muted':'');muteBtn.title=muted?'开启旁白':'关闭旁白';muteBtn.innerHTML=muted?'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19a1 1 0 0 0 1.6-.8V5.8A1 1 0 0 0 11 5z"/><path d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>':'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19a1 1 0 0 0 1.6-.8V5.8A1 1 0 0 0 11 5z"/><path d="M16 9a4.5 4.5 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';}
      function applyBarClass(){if(!bar)return;var cls=[];if(compact)cls.push('is-compact');if(tc.defaultPosition&&tc.defaultPosition!=='bottom-right')cls.push('pos-'+tc.defaultPosition);bar.className=cls.join(' ');}
      if(nav&&nav.scenes&&nav.scenes.length>1&&root){
        root.hidden=false;
        activeId=nav.scenes[0].id;
        applyBarClass();
        if(ccBtn&&tc.showSubtitlesToggle===false){ccBtn.style.display='none';}
        if(muteBtn&&(!nav.narrationSeparable||tc.showNarrationToggle===false)){muteBtn.style.display='none';}
        setCcUi();setMuteUi();
        var seen={};
        function addGroup(title,ids){
          var items=[];
          for(var i=0;i<ids.length;i++){var id=ids[i];if(seen[id])continue;var found=null;for(var j=0;j<nav.scenes.length;j++){if(nav.scenes[j].id===id){found=nav.scenes[j];break;}}if(found){seen[id]=true;orderedIds.push(id);items.push(found);}}
          if(!items.length)return;
          var group=document.createElement('section');group.className='tools-group';
          var heading=document.createElement('h2');heading.textContent=title;group.appendChild(heading);
          var wrap=document.createElement('div');wrap.className='tools-scenes';group.appendChild(wrap);
          for(var k=0;k<items.length;k++){(function(sc){var b=document.createElement('button');b.type='button';b.setAttribute('data-id',sc.id);b.textContent=sc.title;b.onclick=function(){goScene(sc.id,true);};wrap.appendChild(b);})(items[k]);}
          list.appendChild(group);
        }
        var chs=nav.chapters||[];
        for(var c=0;c<chs.length;c++)addGroup(chs[c].title,chs[c].sceneIds);
        var rest=[];for(var s=0;s<nav.scenes.length;s++)rest.push(nav.scenes[s].id);addGroup('其他教学环节',rest);
        syncNav();updateFoldIcon();
        foldBtn.onclick=function(){closeOutline();var rightEdge=bar.offsetLeft+bar.offsetWidth,leftEdge=bar.offsetLeft;compact=!compact;applyBarClass();if(pos){pos.x=side==='right'?rightEdge-bar.offsetWidth:leftEdge;setBarPos();}else if(bar.style.left){setBarPos();}updateFoldIcon();};
        menuBtn.onclick=function(){if(shade.hidden)openOutline();else closeOutline();};
        document.getElementById('tools-close').onclick=closeOutline;
        shade.onclick=function(e){if(e.target===shade)closeOutline();};
        prevBtn.onclick=function(){var idx=orderedIds.indexOf(activeId);if(idx>0)goScene(orderedIds[idx-1],false);};
        nextBtn.onclick=function(){var idx=orderedIds.indexOf(activeId);if(idx>=0&&idx<orderedIds.length-1)goScene(orderedIds[idx+1],false);};
        playBtn.onclick=function(){if(frame.contentWindow)frame.contentWindow.postMessage({type:'wukong-studio-toggle-play'},origin);};
        if(ccBtn)ccBtn.onclick=function(){ccOn=!ccOn;setCcUi();if(frame.contentWindow)frame.contentWindow.postMessage({type:'wukong-studio-toggle-subtitles',subtitles:ccOn},origin);};
        muteBtn.onclick=function(){muted=!muted;setMuteUi();if(frame.contentWindow)frame.contentWindow.postMessage({type:'wukong-studio-mute-narration',muted:muted},origin);};
        bar.addEventListener('pointerdown',function(e){
          if(e.target!==bar&&e.target!==grip)return;
          closeOutline();
          var rect=document.getElementById('canvas').getBoundingClientRect(),scale=rect.width/1920;
          drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:bar.offsetLeft,top:bar.offsetTop,scale:scale};
          bar.setPointerCapture(e.pointerId);e.preventDefault();
        });
        bar.addEventListener('pointermove',function(e){
          if(!drag||e.pointerId!==drag.id)return;
          pos={x:drag.left+(e.clientX-drag.x)/drag.scale,y:drag.top+(e.clientY-drag.y)/drag.scale};
          setBarPos();
        });
        function endDrag(e){if(!drag||e.pointerId!==drag.id)return;drag=null;measureSide();}
        bar.addEventListener('pointerup',endDrag);bar.addEventListener('pointercancel',endDrag);
        document.addEventListener('keydown',function(e){
          if(e.key==='Escape'){e.preventDefault();if(shade.hidden)openOutline();else closeOutline();return;}
          if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
          if(e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='PageDown'){var i=orderedIds.indexOf(activeId);if(i>=0&&i<orderedIds.length-1){e.preventDefault();goScene(orderedIds[i+1],false);}}
          else if(e.key==='ArrowLeft'||e.key==='ArrowUp'||e.key==='PageUp'){var j=orderedIds.indexOf(activeId);if(j>0){e.preventDefault();goScene(orderedIds[j-1],false);}}
          else if(e.key===' '){e.preventDefault();if(frame.contentWindow)frame.contentWindow.postMessage({type:'wukong-studio-toggle-play'},origin);}
          else if(e.key==='r'||e.key==='R'){e.preventDefault();goScene(activeId,true);}
        });
      }
      var setupBeforeLoad=false;
      function sendSetup(){if(frame.contentWindow)frame.contentWindow.postMessage(config.setupMessage,origin);}
      frame.addEventListener('load',function(){if(!setupBeforeLoad)sendSetup();setupBeforeLoad=false;});
      window.addEventListener('message',function(event){
        if(event.origin!==origin)return;
        if(event.source===frame.contentWindow&&event.data&&event.data.type==='courseware-runtime-ready'){setupBeforeLoad=true;sendSetup();return;}
        if(nav&&event.source===frame.contentWindow&&event.data&&event.data.type===nav.activeMessageType&&nav.scenes.some(function(sc){return sc.id===event.data.sceneId;})){activeId=event.data.sceneId;syncNav();return;}
        if(event.source===parent&&event.data&&event.data.type==='pause-video-courseware'){if(frame.contentWindow)frame.contentWindow.postMessage({type:config.pauseMessageType},origin);}
      });
    })();
  </script></body></html>`;
}
