import { useEffect, useState } from 'react';
import type { UploadedAttachment } from '../../../types';

export type Original = UploadedAttachment & { type: 'video'; seconds: number; bytes: number };
export function originalIn(files: UploadedAttachment[] = []) {
  return files.find((f): f is Original => f.type === 'video' && !!f.seconds && !!f.bytes);
}

export const example: Original = {
  id: 'demo-story-tutu', type: 'video', name: '一起去旅行.mp4', seconds: 11.417, bytes: 2345544,
  url: '/video-demo/v4/S02-role-voiced-captioned-v4.mp4',
};
export const examplePrompt = '给一年级做听辨练习。视频里三个小朋友在聊天，图图说了“我想去”。视频播完后问：图图说了什么？正确答案：我想去。其他选项：我不知道、我在家。';

export function timeLabel(seconds: number) {
  const value = Math.max(1, Math.round(seconds));
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':');
}

// Keep binaries out of chat histories, URLs and localStorage. Only the attachment ID is persisted in a project.
export function localClip(id: string, operation: 'read' | 'remove' | File = 'read'): Promise<Blob | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('courseware-uploaded-video', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('clips');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('clips', operation === 'read' ? 'readonly' : 'readwrite');
      const clips = tx.objectStore('clips');
      const request = operation === 'read' ? clips.get(id) :
        operation === 'remove' ? clips.delete(id) : clips.put(operation, id);
      tx.oncomplete = () => resolve(operation === 'read' ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export async function prepareClip(file: File): Promise<Original> {
  if (!/\.mp4$/i.test(file.name)) throw new Error('请上传 MP4 格式的视频');
  if (!file.size) throw new Error('视频文件为空，请重新选择');
  const src = URL.createObjectURL(file);
  const player = document.createElement('video');
  let seconds: number;
  try {
    seconds = await new Promise<number>((resolve, reject) => {
      const fail = () => reject(new Error('无法播放这段视频，请换用浏览器支持的 MP4 文件'));
      const timer = window.setTimeout(fail, 12000);
      player.onloadeddata = () => {
        clearTimeout(timer);
        if (!player.videoWidth || !Number.isFinite(player.duration) || player.duration <= 0) fail();
        else resolve(player.duration);
      };
      player.onerror = () => { clearTimeout(timer); fail(); };
      player.preload = 'auto';
      player.muted = true;
      player.src = src;
    });
  } finally {
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(src);
  }
  const id = 'clip-' + crypto.randomUUID();
  try { await localClip(id, file); }
  catch { throw new Error('本地空间不足或不可用，请检查浏览器设置或换用更小的视频'); }
  return { id, name: file.name, type: 'video', seconds, bytes: file.size };
}

export function useClipURL(clip: Original) {
  const [resolved, setResolved] = useState<{id: string; url: string}>();
  const {id, url} = clip;
  useEffect(() => {
    if (url) return;
    let active = true;
    let objectURL = '';
    localClip(id).catch(() => undefined).then(file => {
      if (!active) return;
      objectURL = file ? URL.createObjectURL(file) : '';
      setResolved({ id, url: objectURL });
    });
    return () => { active = false; if (objectURL) URL.revokeObjectURL(objectURL); };
  }, [id, url]);
  return url || (resolved?.id === id ? resolved.url : undefined);
}
