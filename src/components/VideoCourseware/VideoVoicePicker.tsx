import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Baby, Venus, Mars, Check, ChevronDown, RotateCcw, Play, Square, Search, X } from 'lucide-react';
import { demoVoiceOptions } from '../../data/augustDemoData';
import { videoVoices, videoVoiceLanguages, videoVoiceCategories } from '../../data/videoCourseware/voiceCatalog';
import type { VideoVoice, VoiceLanguage, VoiceCategory } from '../../data/videoCourseware/voiceCatalog';
import { IP_ROLES, type IpRoleSpec } from '../../data/videoCourseware/ipRoles';
import './videoVoicePicker.css';

type Position = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };
type PickerTab = 'recommended' | 'ip' | 'general';

export interface VoiceApplyMeta {
  scope: 'one' | 'all';
}

export default function VideoVoicePicker({
  selectedVoice,
  assetName,
  disabled,
  speakerName,
  totalLineCount = 1,
  isPublished = false,
  triggerLabel = '重新合成',
  defaultOpen = false,
  onRegenerate,
}: {
  selectedVoice?: string;
  assetName: string;
  disabled?: boolean;
  speakerName?: string;
  totalLineCount?: number;
  isPublished?: boolean;
  triggerLabel?: string;
  defaultOpen?: boolean;
  onRegenerate: (voice: VideoVoice, meta?: VoiceApplyMeta) => void;
}) {
  const [position, setPosition] = useState<Position | null>(null);
  const [tab, setTab] = useState<PickerTab>('recommended');
  const [language, setLanguage] = useState<VoiceLanguage>('zh-CN');
  const [category, setCategory] = useState<VoiceCategory>('female');
  const [ipSystem, setIpSystem] = useState<'ALL' | '脑力体系' | '博文体系' | '双语体系'>('ALL');
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'one' | 'all'>('one');
  const [sampleHint, setSampleHint] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const menuId = useId();

  const defaultZhFemaleId = videoVoices.find(v => v.language === 'zh-CN' && v.category === 'female')?.id || videoVoices[0].id;
  const providerId = demoVoiceOptions.find(v => v.id === selectedVoice)?.platformVoiceId || selectedVoice;
  const current = videoVoices.find(v => v.id === providerId);
  const [draftId, setDraftId] = useState<string>(current?.id || defaultZhFemaleId);

  const stopSample = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
  };

  useEffect(() => () => stopSample(), []);

  useEffect(() => {
    if (!position) { stopSample(); return; }
    const outside = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) {
        setPosition(null);
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setPosition(null);
        trigger.current?.focus({ preventScroll: true });
      }
    };
    const resize = () => setPosition(null);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', resize);
    };
  }, [position]);

  const computeAndOpen = () => {
    if (!trigger.current) return;
    setLanguage(current?.language || 'zh-CN');
    setCategory(current?.category || 'female');
    setDraftId(current?.id || defaultZhFemaleId);
    setSampleHint('');
    setSearch('');
    setScope('one');
    const r = trigger.current.getBoundingClientRect();
    const width = Math.min(540, window.innerWidth - 24);
    const below = window.innerHeight - r.bottom - 14;
    const above = r.top - 14;
    const up = below < 410 && above > below;
    const maxHeight = Math.max(300, Math.min(480, up ? above : below));
    setPosition({
      left: Math.max(12, Math.min(r.right - width, window.innerWidth - width - 12)),
      width,
      maxHeight,
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  };

  useEffect(() => {
    if (defaultOpen && trigger.current && !position) {
      const t = window.setTimeout(computeAndOpen, 60);
      return () => window.clearTimeout(t);
    }
  }, [defaultOpen]);

  const toggle = () => {
    if (position) { setPosition(null); return; }
    computeAndOpen();
  };

  const playGeneralSample = (voice: VideoVoice) => {
    stopSample();
    setSampleHint(`「${voice.name}」样音由语音服务提供，离线演示不扣合成费。`);
  };

  const playIpSample = (role: IpRoleSpec) => {
    if (playingId === role.id) { stopSample(); return; }
    stopSample();
    if (!role.sampleAudioUrl) {
      setSampleHint(`「${role.name}」暂无教研样本音频。`);
      return;
    }
    const audio = new Audio(role.sampleAudioUrl);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => { setPlayingId(null); setSampleHint(`「${role.name}」样音加载失败，请重试。`); };
    setPlayingId(role.id);
    setSampleHint(`正在试听：${role.sampleAudioLabel || role.name}（教研原音·未复刻，仅作核对参考）`);
    void audio.play().catch(() => { setPlayingId(null); setSampleHint('浏览器阻止了自动播放，请再次点击试听。'); });
  };

  // Top 3 recommendations matching current language/category first
  const recommended = [
    ...(current ? [current] : []),
    ...videoVoices.filter(v => v.id !== current?.id && v.language === (current?.language || 'zh-CN') && v.category === (current?.category || 'female')),
    ...videoVoices.filter(v => v.id !== current?.id),
  ].slice(0, 3);

  const q = search.trim().toLowerCase();
  const filteredGeneral = videoVoices.filter(v => {
    if (v.language !== language) return false;
    if (v.category !== category) return false;
    if (q && !`${v.name} ${v.description} ${v.id}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const filteredIps = IP_ROLES.filter(r => ipSystem === 'ALL' || r.system === ipSystem);
  const draftVoice = videoVoices.find(v => v.id === draftId) || current || videoVoices[0];

  const handleGenerate = () => {
    if (!draftVoice) return;
    stopSample();
    setPosition(null);
    onRegenerate(draftVoice, { scope });
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="vvp-trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={Boolean(position)}
        aria-controls={position ? menuId : undefined}
        onClick={toggle}
      >
        <RotateCcw size={13} />
        {triggerLabel}
        <ChevronDown size={12} />
      </button>

      {position && createPortal(
        <div ref={panel} id={menuId} className="vvp-dropdown vvp-v2" style={position} role="dialog" aria-label={`为${speakerName || assetName}选择音色`}>
          <header className="vvp-v2-head">
            <div className="vvp-tabs" role="tablist" aria-label="音色来源">
              <button type="button" role="tab" aria-selected={tab === 'recommended'} className={tab === 'recommended' ? 'selected' : ''} onClick={() => setTab('recommended')}>推荐（3）</button>
              <button type="button" role="tab" aria-selected={tab === 'ip'} className={tab === 'ip' ? 'selected' : ''} onClick={() => setTab('ip')}>品牌角色（{IP_ROLES.length}）</button>
              <button type="button" role="tab" aria-selected={tab === 'general'} className={tab === 'general' ? 'selected' : ''} onClick={() => setTab('general')}>通用（{videoVoices.length}）</button>
            </div>
            <button type="button" className="vvp-close" onClick={() => setPosition(null)} aria-label="关闭"><X size={15} /></button>
          </header>

          {tab === 'general' && (
            <div className="vvp-filter-bar">
              <div className="vvp-languages" role="group" aria-label="配音语言">
                {videoVoiceLanguages.map(l => (
                  <button type="button" key={l.id} className={language === l.id ? 'selected' : ''} aria-pressed={language === l.id} onClick={() => setLanguage(l.id)}>{l.name}</button>
                ))}
              </div>
              <div className="vvp-categories" role="group" aria-label="音色类型">
                {videoVoiceCategories.map(c => (
                  <button type="button" key={c.id} className={category === c.id ? 'selected' : ''} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                    {c.id === 'child' ? <Baby size={14} aria-hidden="true" /> : c.id === 'female' ? <Venus size={14} aria-hidden="true" /> : <Mars size={14} aria-hidden="true" />}
                    {c.name}
                    <span>{videoVoices.filter(v => v.language === language && v.category === c.id).length}</span>
                  </button>
                ))}
                <label className="vvp-search">
                  <Search size={13} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索音色…" aria-label="搜索音色" />
                </label>
              </div>
            </div>
          )}

          {tab === 'ip' && (
            <div className="vvp-ip-filter">
              {(['ALL', '脑力体系', '博文体系', '双语体系'] as const).map(sys => (
                <button type="button" key={sys} className={ipSystem === sys ? 'selected' : ''} onClick={() => setIpSystem(sys)}>
                  {sys === 'ALL' ? '全部体系' : sys}
                </button>
              ))}
              <small>一角色一项，84 份原音仅在教研后台管理</small>
            </div>
          )}

          {sampleHint && <div className="vvp-sample-hint" role="status">{sampleHint}</div>}

          <div className="vvp-list vvp-v2-list">
            {tab === 'ip' ? (
              filteredIps.map(role => (
                <div key={role.id} className="vvp-ip-card">
                  <img src={role.views[role.defaultStage].front} alt={role.name} />
                  <div className="vvp-copy">
                    <div className="vvp-ip-title">
                      <strong>{role.name}</strong>
                      <span className="vvp-ip-sys">{role.system}</span>
                      <span className="vvp-ip-badge">{role.voiceStatusLabel}</span>
                    </div>
                    <small>{role.voiceNote}</small>
                  </div>
                  {role.sampleAudioUrl && (
                    <button
                      type="button"
                      className={`vvp-play ${playingId === role.id ? 'is-playing' : ''}`}
                      onClick={() => playIpSample(role)}
                      aria-label={playingId === role.id ? `停止${role.name}` : `试听${role.name}原音`}
                      title="试听教研原音（未复刻）"
                    >
                      {playingId === role.id ? <Square size={11} /> : <Play size={12} fill="currentColor" />}
                    </button>
                  )}
                </div>
              ))
            ) : (
              (tab === 'recommended' ? recommended : filteredGeneral).map(v => (
                <div
                  key={v.id}
                  role="button"
                  tabIndex={0}
                  data-current={draftId === v.id}
                  className={`vvp-option ${draftId === v.id ? 'selected' : ''}`}
                  onClick={() => setDraftId(v.id)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDraftId(v.id); } }}
                >
                  <span className="vvp-copy">
                    <strong>{v.name} {current?.id === v.id && <em>当前</em>}</strong>
                    <small>{v.description}</small>
                  </span>
                  <div className="vvp-option-right">
                    {draftId === v.id && <Check size={14} className="vvp-check-icon" />}
                    <button
                      type="button"
                      className="vvp-play"
                      onClick={e => { e.stopPropagation(); playGeneralSample(v); }}
                      aria-label={`试听${v.name}`}
                      title="试听样音（不扣合成费）"
                    >
                      <Play size={12} fill="currentColor" />
                    </button>
                  </div>
                </div>
              ))
            )}
            {tab === 'general' && !filteredGeneral.length && (
              <p className="vvp-empty">没有找到对应音色，请更换关键词或筛选条件。</p>
            )}
          </div>

          <footer className="vvp-v2-foot">
            <div className="vvp-scope-box">
              <label><input type="radio" name={`scope-${menuId}`} checked={scope === 'one'} onChange={() => setScope('one')} />仅当前这一句</label>
              <label><input type="radio" name={`scope-${menuId}`} checked={scope === 'all'} onChange={() => setScope('all')} />应用到本课{speakerName ? `「${speakerName}」` : '该角色'}全部 {Math.max(1, totalLineCount)} 句</label>
              {isPublished && (
                <span className="vvp-impact-warn">
                  {scope === 'all' ? '已出片：将重配该角色全部台词并重做关联视频镜头，画面可能变化。' : '已出片：如该句已做进视频，将重做关联镜头且画面可能变化。'}
                </span>
              )}
            </div>
            <button type="button" className="vvp-gen-btn" onClick={handleGenerate} disabled={tab === 'ip'}>
              用「{draftVoice?.name || '所选音色'}」生成试听
            </button>
          </footer>
        </div>,
        document.body,
      )}
    </>
  );
}
