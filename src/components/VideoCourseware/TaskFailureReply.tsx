import { useRef, useState } from 'react';
import { taskFailureCopy } from './taskFailureCopy';
import './taskFailureReply.css';
export default function TaskFailureReply({error,editing=false,onRetry,onDirectRetry,adjustBeforeRetry=editing}:{error:string;editing?:boolean;onRetry?:()=>boolean|void;onDirectRetry?:()=>boolean|void;adjustBeforeRetry?:boolean}){
 const lock=useRef(false);const [pending,setPending]=useState<'retry'|'adjust'|null>(null);
 function retry(action:()=>boolean|void,kind:'retry'|'adjust'){
  if(lock.current)return;
  lock.current=true;setPending(kind);
  try{if(action()===false){lock.current=false;setPending(null);}}
  catch{lock.current=false;setPending(null);}
 }
 return <div className="task-failure-reply" role="status" aria-label={editing?'本次修改未完成':'本次生成未完成'}>
  <p>{taskFailureCopy(error,editing)}</p>
  {onRetry&&<div className="task-failure-actions">
   {adjustBeforeRetry&&onDirectRetry&&<button className="vc-btn" disabled={pending!==null} onClick={()=>retry(onDirectRetry,'retry')}>{pending==='retry'?'正在提交…':'直接重试'}</button>}
   <button className="vc-btn" disabled={pending!==null} onClick={()=>retry(onRetry,adjustBeforeRetry?'adjust':'retry')}>{pending===(adjustBeforeRetry?'adjust':'retry')?(adjustBeforeRetry?'已带回输入框':'正在提交…'):adjustBeforeRetry?'修改需求后重试':'重试'}</button>
  </div>}
 </div>;
}
