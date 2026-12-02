import { useRef, useState } from 'react';
import { taskFailureCopy } from './taskFailureCopy';
import './taskFailureReply.css';
export default function TaskFailureReply({error,editing=false,onRetry,adjustBeforeRetry=editing}:{error:string;editing?:boolean;onRetry?:()=>boolean|void;adjustBeforeRetry?:boolean}){
 const lock=useRef(false);const [pending,setPending]=useState(false);
 function retry(){
  if(lock.current||!onRetry)return;
  lock.current=true;setPending(true);
  try{if(onRetry()===false){lock.current=false;setPending(false);}}
  catch{lock.current=false;setPending(false);}
 }
 return <div className="task-failure-reply" role="status" aria-label={editing?'本次修改未完成':'本次生成未完成'}>
  <p>{taskFailureCopy(error,editing)}</p>
  {onRetry&&<button className="vc-btn" disabled={pending} onClick={retry}>{pending?(adjustBeforeRetry?'已带回输入框':'正在提交…'):adjustBeforeRetry?'调整后重试':'重试'}</button>}
 </div>;
}
