import { useCallback, useEffect, useRef, useState } from 'react';
import { Film, Loader2, X } from 'lucide-react';
import toast from '../../../utils/toast';
import { example, localClip, prepareClip, type Original } from './media';
import OriginalClip from './OriginalClip';

function discard(clip?: Original) {
  if (clip && !clip.url) void localClip(clip.id, 'remove').catch(() => undefined);
}

export function useOriginalClip(enabled: boolean) {
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<Original | undefined>(undefined);
  const sequence = useRef(0);
  const [checking, setChecking] = useState(false);
  const [clip, setClip] = useState<Original>();
  const [error, setError] = useState('');
  const reset = useCallback((keep = false) => {
    sequence.current++;
    if (!keep) discard(pending.current);
    pending.current = undefined;
    setClip(undefined);
    setChecking(false);
    setError('');
  }, []);
  useEffect(() => () => { sequence.current++; discard(pending.current); }, []);
  const choose = async (files: File[], replace = false) => {
    if (!enabled) { toast('请在新建视频互动课件的「生成课件」模式下上传视频'); return; }
    if (files.length !== 1 || (pending.current && !replace)) {
      setError('一次可上传 1 个视频。要替换原片，请点「更换」。');
      return;
    }
    const token = ++sequence.current;
    setChecking(true);
    setError('');
    try {
      const next = await prepareClip(files[0]);
      if (sequence.current !== token) { discard(next); return; }
      discard(pending.current);
      pending.current = next;
      setClip(next);
    } catch (e) {
      if (sequence.current === token) setError(e instanceof Error ? e.message : '视频读取失败，请重试');
    } finally {
      if (sequence.current === token) setChecking(false);
    }
  };
  const fillExample = useCallback(() => { reset(); pending.current = example; setClip(example); }, [reset]);
  return {
    clip, checking, choose, reset, fillExample,
    button: enabled && <>
      <input hidden type="file" ref={input} accept=".mp4,video/mp4" aria-label="选择 MP4 视频"
        onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (file) void choose([file], true); }}/>
      {!clip && <button type="button" className="uv-add" title="选择一个 MP4 视频" disabled={checking} onClick={() => input.current?.click()}><Film size={16}/>上传视频</button>}
    </>,
    card: (clip || checking || error) && <div className="uv-upload">
      {checking ? <div className="uv-check" role="status"><Loader2 size={17} className="vc-spin"/>正在检查视频…<button type="button" onClick={() => {sequence.current++; setChecking(false);}}>取消</button></div> :
        clip && <OriginalClip clip={clip} onReplace={() => input.current?.click()} onRemove={() => reset()}/>}
      {error && <div className="uv-warning" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="关闭提示"><X size={14}/></button></div>}
    </div>,
  };
}
