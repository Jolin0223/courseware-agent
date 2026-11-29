import {useEffect,useState} from 'react';
import SceneDeliveryCard, {GENERATION_DEMO_DURATION} from '../components/VideoCourseware/SceneDeliveryCard';
import {wukongFixture as f} from '../data/videoCourseware/fixtures';
import {defaultPlayback} from '../data/videoCourseware/model';
import type {VideoProject} from '../data/videoCourseware/model';
import '../components/VideoCourseware/videoCourseware.css';
import '../components/VideoCourseware/outlineSceneFlow.css';
export default function GenerationProgressReview(){
 const [demo,setDemo]=useState({elapsed:0,received:false,mode:'idle'});
 useEffect(()=>{
  if(demo.mode==='idle'||demo.received||demo.elapsed>=GENERATION_DEMO_DURATION)return;
  const t=window.setInterval(()=>setDemo(s=>{
   const elapsed=Math.min(GENERATION_DEMO_DURATION,s.elapsed+100);
   return {...s,elapsed,received:s.mode==='auto'&&elapsed>=20000};
  }),100);
  return()=>clearInterval(t);
 },[demo.mode,demo.received,demo.elapsed>=GENERATION_DEMO_DURATION]);
 const percent=demo.received?100:Math.min(99,Math.floor(demo.elapsed/GENERATION_DEMO_DURATION*99));
 const step=demo.received?4:Math.min(3,Math.floor(percent/25));
 const project:VideoProject={...f,id:'progress-review',fixtureId:f.id,conversationId:'review',coursewareId:0,preferences:{},videoUse:'关键环节',phase:step===4?'ready':step?'assembling':'scenes-loading',readyAssetIds:[],composition:defaultPlayback,revision:0,resultMessages:[]};
 return <main style={{minHeight:'100vh',background:'#f5faff',padding:'48px 24px',boxSizing:'border-box'}}>
  <div style={{maxWidth:960,margin:'0 auto'}}><h1 style={{fontSize:22,color:'#26364c'}}>视频互动课件 · 生成过程</h1>
  <p style={{color:'#64748b',fontSize:14}}>Demo 模拟 · 约 29 秒走到 99%；收到完成结果后立即到 100%。四个子阶段随同一进度推进。</p>
  <nav aria-label="演示状态" style={{display:'flex',gap:8,flexWrap:'wrap',margin:'24px 0'}}>{['视频生成中','编排中','检查中','打包中','已完成'].map((name,i)=><button key={name} className={'vc-btn '+(step===i?'primary':'')} onClick={()=>{setDemo({elapsed:[0,8000,15500,23000,29000][i],received:i===4,mode:'idle'});}}>{name}</button>)}<button className="vc-btn" onClick={()=>setDemo({elapsed:0,received:false,mode:'auto'})}>自动演示（提前完成）</button><button className="vc-btn" onClick={()=>setDemo({elapsed:0,received:false,mode:'waiting'})}>自动演示（等待结果）</button><button className="vc-btn" onClick={()=>setDemo({elapsed:GENERATION_DEMO_DURATION,received:false,mode:'idle'})}>查看 99% 等待</button><button className="vc-btn" onClick={()=>setDemo(s=>({...s,received:true,mode:'idle'}))}>模拟收到完成结果</button></nav>
  <div className="vc-workflow"><SceneDeliveryCard project={project} demoElapsedMs={demo.elapsed}/></div>
  <p role="status" style={{color:'#64748b',fontSize:13}}>演示进度：{percent}%{percent===99?' · 等待完成结果，最后一步保持处理中':''}</p>
  {step===4&&<p role="status" style={{color:'#1677ff'}}>演示结束：实际流程此时展示课件结果卡，并打开预览。</p>}
  <a href="/" style={{display:'inline-block',marginTop:24,color:'#64748b',fontSize:14}}>返回完整产品 Demo</a>
  </div></main>;
}
