import { useLayoutEffect, useRef } from 'react';
import type { TextareaHTMLAttributes } from 'react';

/** Preserve the compact initial height; grow wrapped text up to six lines. */
export default function AutoGrowSceneTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const css = getComputedStyle(el);
      const line = parseFloat(css.lineHeight);
      const padding = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
      const border = parseFloat(css.borderTopWidth) + parseFloat(css.borderBottomWidth);
      const maximum = 6 * line + padding + border;
      el.style.height = '0px';
      const needed = el.scrollHeight + border;
      el.style.height = `${Math.max(54, Math.min(maximum, needed))}px`;
      el.style.overflowY = needed > maximum ? 'auto' : 'hidden';
    };
    fit();
    let width = el.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const next = el.getBoundingClientRect().width;
      if (next !== width) { width = next; fit(); }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [props.value]);
  return <textarea {...props} ref={ref} />;
}
