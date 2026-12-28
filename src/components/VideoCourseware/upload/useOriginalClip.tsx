import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import toast from '../../../utils/toast';
import { example, localClip, prepareClip, type Original } from './media';
import OriginalClip from './OriginalClip';

function discard(clip?: Original) {
  if (clip && !clip.url) void localClip(clip.id, 'remove').catch(() => undefined);
}

export function useOriginalClip(enabled: boolean) {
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
  const choose = async (files: File[]) => {
    if (!enabled) { toast('请在新建视频互动课件的「生成课件」模式下上传视频'); return; }
    if (files.length !== 1 || pending.current || checking) {
      setError(pending.current ? '已添加视频，请先移除再上传。' : '一次只能上传 1 个视频。');
      return;
    }
    const token = ++sequence.current;
    setChecking(true);
    setError('');
    try {
      const next = await prepareClip(files[0]);
      if (sequence.current !== token) { discard(next); return; }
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
    card: (clip || checking || error) && <div className="uv-upload">
      {checking ? <div className="uv-check" role="status"><Loader2 size={17} className="vc-spin"/>正在检查视频…<button type="button" onClick={() => {sequence.current++; setChecking(false);}}>取消</button></div> :
        clip && <OriginalClip clip={clip} onRemove={() => reset()}/>}
      {error && <div className="uv-warning" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="关闭提示"><X size={14}/></button></div>}
    </div>,
  };
}
