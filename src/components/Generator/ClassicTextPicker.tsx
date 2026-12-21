import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, BookText, Check, CheckCircle2, Search, X } from 'lucide-react';
import { CLASSIC_TEXT_CATALOG, classicTextToSource } from '../../data/classicTexts';
import type { ClassicTextItem, TeachingContentSource } from '../../types';
import './classicTextPicker.css';

interface ClassicTextPickerProps {
  initial?: TeachingContentSource;
  onCancel: () => void;
  onConfirm: (source: TeachingContentSource) => void;
}

export default function ClassicTextPicker({ initial, onCancel, onConfirm }: ClassicTextPickerProps) {
  const [query, setQuery] = useState('');
  const [bookFilter, setBookFilter] = useState<'全部' | '妙笔' | '人教版'>('全部');
  const [selectedId, setSelectedId] = useState(initial?.classicText?.id || CLASSIC_TEXT_CATALOG[0].id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const list = CLASSIC_TEXT_CATALOG.filter(item => {
    if (bookFilter !== '全部' && item.book !== bookFilter) return false;
    const q = query.trim();
    if (!q) return true;
    return item.title.includes(q)
      || item.book.includes(q)
      || item.lines.some(l => l.text.includes(q));
  });

  const active: ClassicTextItem | undefined = list.find(i => i.id === selectedId) || list[0];

  const handleConfirm = () => {
    if (!active || active.status === 'conflict') return;
    onConfirm(classicTextToSource(active, initial?.id));
  };

  return createPortal(
    <div className="ctp-mask" onMouseDown={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <section className="ctp-dialog" role="dialog" aria-modal="true" aria-label="从博文古诗文选篇">
        <header className="ctp-header">
          <div className="ctp-title">
            <span className="ctp-icon"><BookText size={16} /></span>
            <strong>博文古诗文选篇</strong>
            <small>复用教研底本与逐句译注，原句用于字幕与朗读</small>
          </div>
          <button type="button" className="ctp-close" onClick={onCancel} aria-label="关闭"><X size={18} /></button>
        </header>

        <div className="ctp-toolbar">
          <div className="ctp-filters">
            {(['全部', '妙笔', '人教版'] as const).map(b => (
              <button
                key={b}
                type="button"
                className={bookFilter === b ? 'is-active' : ''}
                onClick={() => setBookFilter(b)}
              >
                {b}
              </button>
            ))}
          </div>
          <label className="ctp-search">
            <Search size={14} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="搜篇名、教材或首句…"
              aria-label="搜索古诗文"
            />
          </label>
        </div>

        <div className="ctp-body">
          <aside className="ctp-list">
            {list.map(item => (
              <button
                key={item.id}
                type="button"
                className={`ctp-item ${active?.id === item.id ? 'is-active' : ''} ${item.status === 'conflict' ? 'is-conflict' : ''}`}
                onClick={() => setSelectedId(item.id)}
              >
                <div className="ctp-item-top">
                  <b>《{item.title}》</b>
                  {item.status === 'conflict'
                    ? <span className="ctp-badge warn"><AlertTriangle size={11} />差异待核</span>
                    : <span className="ctp-badge ok"><CheckCircle2 size={11} />已核准</span>}
                </div>
                <div className="ctp-item-meta">
                  {item.book} · {item.grade}{item.term}{item.author ? ` · ${item.author}` : ''}
                </div>
                <div className="ctp-item-preview">{item.lines[0]?.text}</div>
              </button>
            ))}
            {!list.length && <p className="ctp-empty">未匹配到篇目，请补充教材版本或粘贴原文</p>}
          </aside>

          <main className="ctp-detail">
            {active ? (
              <>
                <div className="ctp-detail-head">
                  <div>
                    <h3>《{active.title}》</h3>
                    <p>{active.book} · {active.grade}{active.term}{active.author ? ` · ${active.author}` : ''} ｜ {active.version}</p>
                  </div>
                  {active.status === 'conflict'
                    ? <span className="ctp-badge warn"><AlertTriangle size={12} />存在来源差异，确认底本前禁止生成</span>
                    : <span className="ctp-badge ok"><Check size={12} />可作为本课唯一原文依据</span>}
                </div>

                {active.titleNotes?.length ? (
                  <div className="ctp-title-note">{active.titleNotes.join(' ')}</div>
                ) : null}

                <div className="ctp-lines">
                  {active.lines.map(line => (
                    <article key={line.index} className={`ctp-line ${line.conflict && !line.conflict.resolved ? 'is-conflict' : ''}`}>
                      <div className="ctp-line-head">
                        <span className="ctp-line-no">第 {line.index} 句</span>
                        {line.pinyin && <span className="ctp-pinyin">注音：{line.pinyin}</span>}
                      </div>
                      <div className="ctp-line-text">{line.text}</div>
                      {line.translation && <div className="ctp-line-sub"><b>译文：</b>{line.translation}</div>}
                      {line.notes?.length ? (
                        <div className="ctp-line-sub"><b>注释：</b>{line.notes.join('　')}</div>
                      ) : null}
                      {line.conflict && (
                        <div className={`ctp-conflict-box ${line.conflict.resolved ? 'is-resolved' : ''}`}>
                          <b>{line.conflict.resolved ? '已核对并定稿的差异记录' : '来源不一致 · 暂停该句进入生成'}</b>
                          <div>{line.conflict.sourceA}：{line.conflict.textA}</div>
                          <div>{line.conflict.sourceB}：{line.conflict.textB}</div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <p className="ctp-empty">请从左侧选择一篇古诗文</p>
            )}
          </main>
        </div>

        <footer className="ctp-footer">
          <span>
            {active?.status === 'conflict'
              ? '检测到字形差异（女日 / 女曰），请切换「教研核准定稿版」或等待教研确认'
              : active ? `已选：《${active.title}》（${active.book} ${active.grade}${active.term}，共 ${active.lines.length} 句）` : '未选择篇目'}
          </span>
          <div>
            <button type="button" className="ctp-btn" onClick={onCancel}>取消</button>
            <button
              type="button"
              className="ctp-btn primary"
              disabled={!active || active.status === 'conflict'}
              onClick={handleConfirm}
            >
              确定引用
            </button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
