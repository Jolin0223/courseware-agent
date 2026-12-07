import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './cloudPagePreview.css';

type PreviewPage = { pageNumber: number; title?: string; subtitle?: string };
export default function CloudPagePreview({ pages: galleryPages, initialPage, page: singlePage, title, subtitle, onClose }: {
  pages?: PreviewPage[]; initialPage?: number; page?: number; title?: string; subtitle?: string; onClose: () => void;
}) {
  const pages = galleryPages || [{pageNumber: singlePage || 1, title, subtitle}];
  const hasGallery = Boolean(galleryPages);
  const [index, setIndex] = useState(() => Math.max(0, pages.findIndex(p => p.pageNumber === initialPage)));
  const dialog = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const wheel = useRef({ distance: 0, last: 0, switched: 0 });
  const currentIndex = Math.min(index, pages.length - 1);
  const page = pages[currentIndex];
  const move = (direction: number) => setIndex(i => Math.max(0, Math.min(pages.length - 1, i + direction)));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => { previous?.focus(); };
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (['Escape', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.key === 'Escape') onClose();
        else setIndex(i => Math.max(0, Math.min(pages.length - 1, i + (event.key === 'ArrowRight' ? 1 : -1))));
      }
      if (event.key === 'Tab') {
        const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []);
        const active = buttons.indexOf(document.activeElement as HTMLButtonElement);
        event.preventDefault();
        buttons[(active + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose, pages.length]);
  if (!page) return null;

  return createPortal(<div className="cloud-large-mask" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={dialog} role="dialog" aria-modal="true" aria-label="课件页面大图" className="cloud-large-dialog">
      <header><strong aria-live="polite">原课件第 {page.pageNumber} 页</strong><button ref={close} type="button" onClick={onClose} aria-label="关闭大图">关闭 ×</button></header>
      <div className={hasGallery ? "cloud-large-gallery" : undefined}>
        {hasGallery && <button type="button" className="cloud-large-nav" aria-label="上一张" disabled={currentIndex === 0} onClick={() => move(-1)}><ChevronLeft size={24} /></button>}
        <div className="cloud-large-slide"
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={e => {
            const start = gesture.current; gesture.current = null;
            if (!start || start.id !== e.pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => { gesture.current = null; }}
          onLostPointerCapture={() => { gesture.current = null; }}
          onWheel={e => {
            if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
            const now = Date.now(), state = wheel.current;
            if (now - state.switched < 400) return;
            if (now - state.last > 180 || Math.sign(state.distance) !== Math.sign(e.deltaX)) state.distance = 0;
            state.last = now; state.distance += e.deltaX;
            if (Math.abs(state.distance) >= 60) { move(state.distance > 0 ? 1 : -1); state.distance = 0; state.switched = now; }
          }}>
          <i>Go Starters!</i><h2>{page.title || '课件页面'}</h2><p>{page.subtitle}</p>
        </div>
        {hasGallery && <button type="button" className="cloud-large-nav" aria-label="下一张" disabled={currentIndex === pages.length - 1} onClick={() => move(1)}><ChevronRight size={24} /></button>}
      </div>
      <footer><span>静态页面预览</span>{hasGallery && <span aria-live="polite">{currentIndex + 1} / {pages.length}</span>}</footer>
    </section>
  </div>, document.body);
}
