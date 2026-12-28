import { useEffect, useRef, useState } from 'react';
import { Film, Play, RefreshCw, X } from 'lucide-react';
import { VideoModal } from '../Shared';
import { timeLabel, useClipURL, type Original } from './media';
import './originalClip.css';

export default function OriginalClip({clip,onReplace,onRemove}: {clip: Original; onReplace?:()=>void; onRemove?:()=>void}) {
  const url = useClipURL(clip);
  const [open,setOpen] = useState(false);
  const preview = useRef<HTMLVideoElement>(null);
  // The shared modal pauses page media on mount. Start this preview after that pause.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => { void preview.current?.play().catch(() => undefined); });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const [failed,setFailed] = useState('');
  const unavailable = url !== undefined && (!url || failed === url);
  return <div className="uv-chip">
    <button type="button" className="uv-open" aria-label={'预览视频 '+clip.name} disabled={!url || unavailable} onClick={() => setOpen(true)}>
      <span className="uv-still">
        {url && !unavailable && <video key={url} preload="metadata" src={url} muted playsInline onError={()=>setFailed(url)}/>}
        {unavailable ? <Film size={19}/> : <Play size={21} fill="white"/>}
      </span>
      <span className="uv-info"><b>{clip.name}</b><small>{unavailable ? '视频不可用，请重新选择' : timeLabel(clip.seconds)+' · '+(clip.bytes/1048576).toFixed(1)+' MB · 原片播放'}</small></span>
    </button>
    {onReplace && <button type="button" className="uv-replace" onClick={onReplace}><RefreshCw size={13}/>更换</button>}
    {onRemove && <button type="button" className="uv-remove" aria-label="移除视频" onClick={onRemove}><X size={17}/></button>}
    {open && <VideoModal className="uv-viewer" title="视频预览" onClose={() => setOpen(false)}>
      <video ref={preview} src={url} controls playsInline/>
      <p>{clip.name} · {timeLabel(clip.seconds)}</p>
    </VideoModal>}
  </div>;
}
