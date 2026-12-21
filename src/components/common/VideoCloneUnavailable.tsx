import { Film, PlusCircle } from 'lucide-react';
import './videoCloneUnavailable.css';

export type VideoCloneBlockReason = 'no-access' | 'missing-snapshot';

export default function VideoCloneUnavailable({
  reason = 'missing-snapshot',
  onCreate,
}: {
  reason?: VideoCloneBlockReason;
  onCreate: () => void;
}) {
  const isNoAccess = reason === 'no-access';
  return <div className="video-clone-unavailable">
    <section className="video-clone-unavailable-card" aria-labelledby="video-clone-unavailable-title">
      <span className="video-clone-source">iTeach</span>
      <div className="video-clone-visual" aria-hidden="true"><Film size={38} strokeWidth={1.6}/><span className="video-clone-spark">✦</span></div>
      <h1 id="video-clone-unavailable-title">{isNoAccess ? '暂无视频互动课件制作权限' : '该课件暂不支持一键同款'}</h1>
      <p>
        {isNoAccess
          ? <>当前账号暂未开通视频互动课件制作权限，无法创建同款视频课件。<br/>你仍可在资源库直接预览或插入授课课件使用。</>
          : <>该历史视频课件缺少完整场景工程快照，暂无法创建同款副本。<br/>你可以直接新建互动课件，继续创作。</>}
      </p>
      <button className="video-clone-create" onClick={onCreate}>
        <PlusCircle size={17}/>{isNoAccess ? '新建普通互动课件' : '新建互动课件'}
      </button>
    </section>
  </div>;
}
