import { Film, PlusCircle } from 'lucide-react';
import './videoCloneUnavailable.css';

export default function VideoCloneUnavailable({onCreate}:{onCreate:()=>void}) {
 return <div className="video-clone-unavailable">
  <section className="video-clone-unavailable-card" aria-labelledby="video-clone-unavailable-title">
   <span className="video-clone-source">iTeach</span>
   <div className="video-clone-visual" aria-hidden="true"><Film size={38} strokeWidth={1.6}/><span className="video-clone-spark">✦</span></div>
   <h1 id="video-clone-unavailable-title">一键同款，敬请期待</h1>
   <p>视频互动课件暂不支持一键同款。<br/>你可以新建课件，继续创作。</p>
   <button className="video-clone-create" onClick={onCreate}><PlusCircle size={17}/>新建互动课件</button>
  </section>
 </div>;
}
