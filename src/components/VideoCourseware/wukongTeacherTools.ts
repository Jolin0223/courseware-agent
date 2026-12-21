// Scheme B (Recommended): Soft tinted theme fill + solid accent primary play button.
// Default collapsed at bottom-right; supports drag, edge-safe outline popover, reset-on-outline,
// narration mute toggle (shown only when narration is independently controllable), and presenter keys.
export const wukongTeacherToolsCSS = `
#teacher-tools{position:absolute;inset:0;width:1920px;height:1080px;pointer-events:none;font-family:'PingFang SC','Microsoft YaHei',sans-serif;z-index:20}
#teacher-tools [hidden]{display:none!important}
#tools-bar{position:absolute;right:32px;bottom:28px;display:flex;align-items:center;padding:8px 11px 10px;background:rgba(248,255,251,.93);border:2px solid rgba(255,255,255,.95);border-radius:56px;box-shadow:0 10px 34px rgba(21,55,45,.28);pointer-events:auto;touch-action:none;user-select:none;cursor:grab}
#tools-bar:active{cursor:grabbing}
#tools-grip{width:38px;height:66px;display:flex;align-items:center;justify-content:center;cursor:grab;flex-shrink:0}
#tools-grip:before{content:"";width:18px;height:30px;background:radial-gradient(circle,#3d6e62 2.4px,transparent 2.8px) 0 0 / 9px 10px}
.tb-btn{width:68px;height:68px;margin:0 6px;border:0;border-radius:50%;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:#0f5c4e;background-color:#ceeade;background-image:linear-gradient(155deg,#effaf6,#ceeade 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.9),0 3px 0 #9ecdbc;flex-shrink:0;transition:transform .1s,filter .12s}
.tb-btn svg{width:34px;height:34px;pointer-events:none;display:block}
.tb-btn:hover:not(:disabled){filter:brightness(1.03)}
.tb-btn:active:not(:disabled){transform:translateY(2px)}
.tb-btn:focus-visible{outline:4px solid #0d7463;outline-offset:3px}
.tb-btn:disabled{color:#5c7a72;background-color:#e2ece8;background-image:linear-gradient(155deg,#edf4f1,#dce7e3);box-shadow:0 3px 0 #c1d0cb;opacity:.48;cursor:default}
.tb-primary{width:76px;height:76px;color:#fff;background-color:#0d7463;background-image:linear-gradient(155deg,#32a893,#0d7463 85%);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 4px 0 #07574a}
.tb-primary svg{width:38px;height:38px}
.tb-muted{color:#5f726d;background-color:#dae1de;background-image:linear-gradient(155deg,#eef2f0,#dae1de 88%);box-shadow:inset 0 2px 0 rgba(255,255,255,.72),0 3px 0 #bcc6c2}
.tb-fold{width:56px;height:56px;margin:0 2px 0 4px;border:0;border-radius:50%;padding:0;background:transparent;box-shadow:none;color:#2b6b5d;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
.tb-fold svg{width:30px;height:30px;pointer-events:none}
.tb-fold:hover{background:rgba(17,118,101,.11)}
#tools-bar.is-compact #tools-cc,#tools-bar.is-compact #tools-mute,#tools-bar.is-compact #tools-prev,#tools-bar.is-compact #tools-play,#tools-bar.is-compact #tools-next{display:none}
#tools-bar.pos-bottom-left{left:32px;right:auto;bottom:28px}
#tools-bar.pos-top-right{right:32px;top:28px;bottom:auto}
#tools-shade{position:absolute;inset:0;pointer-events:auto;background:transparent}
#tools-panel{position:absolute;display:flex;flex-direction:column;width:720px;max-height:660px;overflow:hidden;border:2px solid #b9dfd5;border-radius:26px;background:rgba(250,255,252,.97);box-shadow:0 16px 52px rgba(15,50,42,.26);pointer-events:auto}
#tools-head{display:flex;align-items:center;padding:18px 24px;border-bottom:2px solid #dceee7;background:#edf8f4;flex-shrink:0}
#tools-head h1{margin:0;font-size:28px;color:#0f4c41;font-weight:700}
#tools-close{margin-left:auto;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#3d6b61;font-size:34px;line-height:1;cursor:pointer}
#tools-close:hover{background:#d7eee6}
#tools-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;overflow:auto;padding:18px 20px;min-height:0}
.tools-group,.tools-scenes{display:contents}.tools-group h2{display:none}
#tools-list button{display:block;width:100%;text-align:left;border:1px solid #cce3da;border-radius:14px;padding:14px 16px;background:#fff;color:#1b4d43;font:inherit;font-size:24px;line-height:1.3;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tools-list button:hover{background:#eaf7f2}
#tools-list button[aria-current='step']{background:#0d7463;border-color:#0d7463;color:#fff;font-weight:600}
`;

export const wukongTeacherToolsMarkup = `<div id="teacher-tools" hidden>
 <div id="tools-shade" hidden>
  <section id="tools-panel" role="dialog" aria-labelledby="tools-title">
   <header id="tools-head"><h1 id="tools-title">课程目录（点击从头重讲）</h1><button id="tools-close" type="button" aria-label="关闭目录">×</button></header>
   <div id="tools-list"></div>
  </section>
 </div>
 <div id="tools-bar" class="is-compact" role="toolbar" aria-label="教师控场工具栏">
  <span id="tools-grip" title="按住拖动工具栏" aria-hidden="true"></span>
  <button id="tools-menu" class="tb-btn" type="button" title="课程目录" aria-label="课程目录" aria-expanded="false" aria-controls="tools-panel">
   <svg viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>
  </button>
  <button id="tools-cc" class="tb-btn" type="button" title="关闭字幕" aria-label="字幕开关" aria-pressed="true">
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.2 10.2a2 2 0 1 0 0 3.6M16.2 10.2a2 2 0 1 0 0 3.6"/></svg>
  </button>
  <button id="tools-mute" class="tb-btn" type="button" title="关闭旁白" aria-label="旁白开关" aria-pressed="true">
   <svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 5 6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19a1 1 0 0 0 1.6-.8V5.8A1 1 0 0 0 11 5z"/><path d="M16 9a4.5 4.5 0 0 1 0 6M18.8 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  </button>
  <button id="tools-prev" class="tb-btn" type="button" title="上一场" aria-label="上一场">
   <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 12a1.8 1.8 0 0 1-1.8 1.8h-5.6l1.3 2.5a1.5 1.5 0 0 1-2.2 1.9l-5.7-4.8a1.8 1.8 0 0 1 0-2.8l5.7-4.8a1.5 1.5 0 0 1 2.2 1.9l-1.3 2.5h5.6A1.8 1.8 0 0 1 19 12z"/></svg>
  </button>
  <button id="tools-play" class="tb-btn tb-primary" type="button" title="暂停/继续" aria-label="暂停或继续">
   <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 5.8v12.4a1.2 1.2 0 0 0 1.9 1l9.2-6.2a1.2 1.2 0 0 0 0-2L10.4 4.8a1.2 1.2 0 0 0-1.9 1z"/></svg>
  </button>
  <button id="tools-next" class="tb-btn" type="button" title="下一场" aria-label="下一场">
   <svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 12a1.8 1.8 0 0 1 1.8-1.8h5.6l-1.3-2.5a1.5 1.5 0 0 1 2.2-1.9l5.7 4.8a1.8 1.8 0 0 1 0 2.8l-5.7 4.8a1.5 1.5 0 0 1-2.2-1.9l1.3-2.5H6.8A1.8 1.8 0 0 1 5 12z"/></svg>
  </button>
  <button id="tools-fold" class="tb-fold" type="button" title="展开教师工具" aria-label="展开教师工具" aria-expanded="false">
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
  </button>
 </div>
</div>`;
