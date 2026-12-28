import teacherToolsSource from '../../../public/teacher-tools/teacher-tools.js?raw';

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
    showMenuButton?: boolean;
    showPreviousButton?: boolean;
    showPlayButton?: boolean;
    showNextButton?: boolean;
    showReplayButton?: boolean;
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
    *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0b1220}#canvas{position:absolute;left:50%;top:50%;width:1920px;height:1080px;overflow:hidden;transform:translate(-50%,-50%) scale(var(--canvas-scale,0));background:#000}#lesson{position:absolute;top:0;left:0;display:block;width:100%;height:100%;border:0}
  </style></head><body><div id="canvas"><iframe id="lesson" title="互动课件" src="${safeUrl}" allow="autoplay; fullscreen"></iframe></div><script>
    ${themedNavigation ? teacherToolsSource : ''}
    (function(){
      var config=${data},origin=${origin},frame=document.getElementById('lesson'),nav=config.navigation,tools;
      function resizeCanvas(){document.getElementById('canvas').style.setProperty('--canvas-scale',Math.min(window.innerWidth/1920,window.innerHeight/1080));}
      resizeCanvas();window.addEventListener('resize',resizeCanvas);
      if(nav){
        nav.onAction=function(action,data){
          data.type=action==='navigate'?nav.navigateMessageType:'wukong-studio-'+action;
          if(frame.contentWindow)frame.contentWindow.postMessage(data,origin);
        };
        // Do not accept navigation before the lesson installs its message listener.
        tools=TeacherTools.mount(nav);
        tools.visible(false);
      }
      var setupBeforeLoad=false;
      function sendSetup(){if(frame.contentWindow)frame.contentWindow.postMessage(config.setupMessage,origin);if(tools)tools.visible(true);}
      frame.addEventListener('load',function(){if(!setupBeforeLoad)sendSetup();setupBeforeLoad=false;});
      window.addEventListener('message',function(event){
        if(event.origin!==origin)return;
        if(event.source===frame.contentWindow&&event.data&&event.data.type==='courseware-runtime-ready'){setupBeforeLoad=true;sendSetup();return;}
        if(nav&&event.source===frame.contentWindow&&event.data&&event.data.type===nav.activeMessageType&&nav.scenes.some(function(sc){return sc.id===event.data.sceneId;})){tools.active(event.data.sceneId);return;}
        if(tools&&event.source===frame.contentWindow&&event.data){
          if(event.data.type==='courseware-playing'){tools.playing(!!event.data.playing);if(typeof event.data.canReplay==='boolean')tools.replayAvailable(event.data.canReplay);}
          if(event.data.type==='courseware-key')tools.key(event.data.key);
        }
        if(event.source===parent&&event.data&&event.data.type==='pause-video-courseware'){if(frame.contentWindow)frame.contentWindow.postMessage({type:config.pauseMessageType},origin);}
      });
    })();
  </script></body></html>`;
}
