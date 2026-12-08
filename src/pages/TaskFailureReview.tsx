import {failureDemoAvailable} from '../components/VideoCourseware/editFailureDemo';
import {useState} from 'react';
import TaskFailureReply from '../components/VideoCourseware/TaskFailureReply';
import '../components/VideoCourseware/videoCourseware.css';
const examples=[
 {entry:'failure-plan',label:'大纲出来前',request:'请根据我选的云盘课件页面，生成一个认识平面图形的视频互动课件。',context:'本轮尚未返回教学大纲。',error:'模型输出结构无效',editing:false},
 {entry:'failure-outline',label:'大纲确认后',request:'教学大纲没问题，请继续生成场景方案。',context:'上方保留已确认的教学大纲，本轮场景方案尚未返回。',error:'场景规划输出格式无效',editing:false},
 {entry:'failure-scenes',label:'场景方案确认后',request:'确认全部场景方案，生成课件。',context:'上方保留已确认的场景方案。收到失败结果时直接在对话中提示，不等待模拟进度结束。',error:'整课产物检查未通过',editing:false},
 {entry:'edit-failure',label:'修改失败',request:'请在“对照认读雨雪”后新增一个描写“雨、雪”的场景。',context:'右侧继续预览上一版，原修改要求保留在对话里。',error:'完整执行次数已用尽',editing:true},
 {entry:'audio-failure',label:'替换音频失败',request:'把第二个场景的音频替换为刚才试听的版本。',context:'保留本次选定的音频和受影响场景；不重新弹出场景方案确认卡。',error:'HTML上传失败',editing:true,directRetry:true},
];
export default function TaskFailureReview(){
 const [index,setIndex]=useState(0),[pending,setPending]=useState(false),[editing,setEditing]=useState(false);
 const [edits,setEdits]=useState<Array<{id:number;text:string}>>([]),[sent,setSent]=useState('');
 const item=examples[index];
 function reset(i:number){setIndex(i);setPending(false);setEditing(false);setEdits([]);setSent('');}
 function adjust(){setEdits([{id:Date.now(),text:item.request}]);setEditing(true);}
 function send(){const text=edits.map(e=>e.text.trim()).filter(Boolean).join('\n');if(!text)return;setSent(text);setEditing(false);setPending(true);}
 return <main style={{minHeight:'100vh',background:'#f4f9fd',padding:'36px 24px',color:'#334155'}}><div style={{maxWidth:1050,margin:'auto'}}>
  <h1 style={{fontSize:23}}>生成与修改失败 · 演示入口</h1>
  <p style={{margin:'12px 0',fontSize:14}}>选择失败类型，可在此查看提示，也可进入原 Demo 操作。均为独立演示数据，不代表真实任务故障。</p>

  <nav style={{display:'flex',gap:8,flexWrap:'wrap',margin:'24px 0'}}>{examples.map((e,i)=><button className={'vc-btn '+(i===index?'primary':'')} key={e.label} onClick={()=>reset(i)}>{e.label}</button>)}</nav>
  {failureDemoAvailable&&<a className="vc-btn primary" href={`/?demoEntry=${item.entry}`} style={{display:'inline-block',textDecoration:'none',marginBottom:20}}>在原 Demo 演示：{item.label}</a>}
  <section style={{background:'white',border:'1px solid #e1e9f2',borderRadius:16,padding:28}}>
   <p style={{color:'#64748b',fontSize:13,marginBottom:28}}>{item.context}</p>
   <div style={{display:'flex',justifyContent:'flex-end',marginBottom:30}}><p data-original-request style={{maxWidth:650,padding:'18px 22px',borderRadius:12,background:'#e9f6ff',lineHeight:1.8}}>{item.request}</p></div>
   <div style={{display:'flex',gap:12,alignItems:'flex-start'}}><span style={{color:'#1677ff',fontWeight:600,paddingTop:22,whiteSpace:'nowrap'}}>AI 助手</span>
    {pending?<div role="status" style={{padding:22}}>已收到，正在重新处理…</div>:editing?<TaskFailureReply error={item.error} editing/>:<TaskFailureReply key={index} error={item.error} editing={item.editing} adjustBeforeRetry={item.editing&&!item.directRetry} onDirectRetry={item.editing&&!item.directRetry?()=>setPending(true):undefined} onRetry={item.editing&&!item.directRetry?adjust:()=>setPending(true)}/>}
   </div>
   {sent&&<p data-submitted-edit style={{margin:'24px 0 0 auto',maxWidth:650,whiteSpace:'pre-wrap',background:'#e9f6ff',padding:20,borderRadius:12}}>{sent}</p>}
  </section>
  {editing&&<section aria-label="调整本次修改" style={{marginTop:20,padding:24,background:'white',border:'1px solid #1677ff',borderRadius:16}}>
   <strong>调整本次修改</strong><p style={{color:'#64748b',fontSize:13,margin:'8px 0 20px'}}>原修改已回填，点击发送后才会重新提交。可以减少修改项，分几次处理。</p>
   {edits.map((edit,i)=><div key={edit.id} style={{display:'flex',gap:12,alignItems:'flex-start',marginBottom:14}}><label style={{flex:1,color:'#64748b',fontSize:13}}>修改项 {i+1}<textarea autoFocus={i===0} aria-label={'修改项 '+(i+1)} value={edit.text} onChange={e=>setEdits(list=>list.map(row=>row.id===edit.id?{...row,text:e.target.value}:row))} style={{display:'block',width:'100%',boxSizing:'border-box',marginTop:8,minHeight:85,resize:'vertical',border:'1px solid #d7e2ee',borderRadius:8,padding:12,color:'#334155',font:'inherit',fontSize:14,lineHeight:1.7}}/></label><button className="vc-btn" style={{marginTop:27}} aria-label={'删除修改项 '+(i+1)} onClick={()=>setEdits(list=>list.filter(row=>row.id!==edit.id))}>删除</button></div>)}
   <div style={{display:'flex',justifyContent:'space-between',marginTop:16}}><button className="vc-btn" onClick={()=>setEdits(list=>[...list,{id:Date.now(),text:''}])}>＋ 添加修改项</button><button className="vc-btn primary" disabled={!edits.some(e=>e.text.trim())} onClick={send}>发送修改</button></div>
  </section>}
  <p style={{fontSize:13,color:'#64748b',marginTop:20}}>此页只演示回填、编辑和提交等待，不自动宣告重试成功。失败状态的内部恢复需以实际接口结果为准；恢复失败时保留原修改内容。</p>
  <a href="/" style={{display:'inline-block',marginTop:16,color:'#1677ff'}}>返回产品 Demo</a> · <a href="/generation-progress">查看正常生成进度</a>
 </div></main>;
}
