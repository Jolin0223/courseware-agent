import { useEffect, useState } from 'react';
import { AlertTriangle, BookText, CheckCircle2, Eye, Play, Square, Volume2 } from 'lucide-react';
import type { ClassicTextItem } from '../../types';
import { IP_ROLES, IP_STAGE_LABELS, releasedFor, type IpRoleSpec, type IpStage } from '../../data/videoCourseware/ipRoles';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import VideoVoicePicker, {sampleFor} from './VideoVoicePicker';
import { VideoModal } from './Shared';
import './outlineMetaPanels.css';

export function TextbookEvidenceBar({ project }: { project: VideoProject }) {
  const [open, setOpen] = useState(false);
  const classicAttachment = project.attachments.find(a => a.teachingSource?.type === 'classic-text' && a.teachingSource.classicText);
  const wordAttachment = project.attachments.find(a => a.teachingSource?.type === 'word-book');
  const classic: ClassicTextItem | undefined = classicAttachment?.teachingSource?.classicText;
  const wordItems = wordAttachment?.teachingSource?.wordItems || [];

  if (!classic && !wordAttachment) return null;

  return (
    <div className={`omp-bar ${classic?.status === 'conflict' ? 'is-warn' : ''}`}>
      <div className="omp-bar-left">
        <BookText size={15} />
        {classic ? (
          <span>
            <b>已自动匹配教研内容：</b>{classic.book} · {classic.grade}{classic.term}《{classic.title}》（{classic.version}）
            {classic.status === 'conflict'
              ? <em className="omp-pill warn"><AlertTriangle size={11} />含字形差异待核</em>
              : <em className="omp-pill ok"><CheckCircle2 size={11} />原文逐字锁定</em>}
          </span>
        ) : (
          <span>
            <b>已自动匹配教研内容：</b>{wordAttachment!.teachingSource!.summary}
            <em className="omp-pill ok"><CheckCircle2 size={11} />词表与标准发音已挂载</em>
          </span>
        )}
      </div>
      {classic ? (
        <button type="button" className="omp-link" onClick={() => setOpen(true)}>
          查看原文与译注
        </button>
      ) : wordItems.length > 0 ? (
        <button type="button" className="omp-link" onClick={() => setOpen(true)}>
          查看词表与发音
        </button>
      ) : null}
      {open && !classic && wordItems.length > 0 && (
        <VideoModal title={`${wordAttachment!.teachingSource!.name} · 标准单词与发音`} onClose={() => setOpen(false)}>
          <div className="omp-classic-modal">
            <p className="omp-classic-meta">由系统从老师提示词自动检索教研双语词书；单词示范、点读与听辨题干优先直接引用标准示范发音。</p>
            <div className="omp-word-grid">
              {wordItems.map(item => (
                <article key={item.id} className="omp-word-card">
                  <div>
                    <strong>{item.word}</strong>
                    {item.phonetic && <span className="omp-pinyin">{item.phonetic}</span>}
                  </div>
                  <p>{item.meaning || '教材标准词'}</p>
                  <em className="omp-pill ok"><Volume2 size={11} />标准英音就绪</em>
                </article>
              ))}
            </div>
          </div>
        </VideoModal>
      )}
      {open && classic && (
        <VideoModal title={`${classic.book}·${classic.grade}${classic.term}《${classic.title}》`} onClose={() => setOpen(false)}>
          <div className="omp-classic-modal">
            <p className="omp-classic-meta">{classic.version} ｜ 标为原文引用的字幕、朗读和题目须逐字照用；课堂引导语可创作。</p>
            {classic.lines.map(line => (
              <article key={line.index} className="omp-classic-line">
                <div>
                  <span className="omp-line-no">第 {line.index} 句</span>
                  {line.pinyin && <span className="omp-pinyin">注音：{line.pinyin}</span>}
                </div>
                <strong>{line.text}</strong>
                {line.translation && <p><b>译文：</b>{line.translation}</p>}
                {line.notes?.length ? <p><b>注释：</b>{line.notes.join('　')}</p> : null}
                {line.conflict && (
                  <div className={`omp-diff ${line.conflict.resolved ? 'ok' : 'warn'}`}>
                    <b>{line.conflict.resolved ? '来源差异已核对定稿' : '来源不一致（确认前暂停生成该句）'}</b>
                    <div>{line.conflict.sourceA}：{line.conflict.textA}</div>
                    <div>{line.conflict.sourceB}：{line.conflict.textB}</div>
                  </div>
                )}
              </article>
            ))}
          </div>
        </VideoModal>
      )}
    </div>
  );
}

export function RoleVoiceConfirmPanel({
  project,
  readOnly,
  defaultViewRoleId,
}: {
  project: VideoProject;
  readOnly: boolean;
  defaultViewRoleId?: IpRoleSpec['id'];
}) {
  const store = useVideoCoursewareStore();
  const [viewingRole, setViewingRole] = useState<{ role: IpRoleSpec; stage: IpStage } | null>(() => {
    if (!defaultViewRoleId) return null;
    const found = IP_ROLES.find(r => r.id === defaultViewRoleId);
    const binding = project.ipBindings?.find(b => b.ipRoleId === defaultViewRoleId);
    return found ? { role: found, stage: binding?.stage || found.defaultStage } : null;
  });
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(()=>()=>{if(audioEl){audioEl.onended=null;audioEl.pause()}},[audioEl]);
  useEffect(()=>{
    const stop=()=>{audioEl?.pause();setPlayingId(null)};
    window.addEventListener('courseware-voice-picker-open',stop);
    return ()=>window.removeEventListener('courseware-voice-picker-open',stop);
  },[audioEl]);
  const bindings = project.ipBindings || [];
  if (!bindings.length && !project.speakers.length) return null;

  const togglePlay = (id: string, url?: string, label?: string) => {
    if (playingId === id) {
      audioEl?.pause();
      setPlayingId(null);
      return;
    }
    audioEl?.pause();
    if (!url) {
      setNotice(`「${label || '当前音色'}」样音由语音服务提供，离线演示不扣合成费。`);
      return;
    }
    const a = new Audio(url);
    a.onended = () => setPlayingId(null);
    a.onerror = () => { setPlayingId(null); setNotice('样音加载失败，请重试。'); };
    setAudioEl(a);
    setPlayingId(id);
    setNotice(`正在试听：${label}`);
    void a.play().catch(() => { setPlayingId(null); setNotice('浏览器阻止了自动播放，请再次点击。'); });
  };

  const changeStage = (ipRoleId: IpRoleSpec['id'], stage: IpStage) => {
    const nextBindings = (project.ipBindings || []).map(b => b.ipRoleId === ipRoleId ? { ...b, stage } : b);
    store.update(project.id, { ipBindings: nextBindings, speakers: project.speakers.map(s=>s.ipRoleId===ipRoleId?{...s,ipStage:stage}:s) });
    const role = IP_ROLES.find(r => r.id === ipRoleId);
    setNotice(`已切换为「${role?.name}·${IP_STAGE_LABELS[stage]}」，将整套替换正/侧/背 3 张参考图，默认不自动换声。`);
  };

  const applyVoiceToBinding = (ipRoleId: IpRoleSpec['id'], voiceId: string, voiceName: string, voiceLanguage: string) => {
    const nextBindings = (project.ipBindings || []).map(b => b.ipRoleId === ipRoleId ? { ...b, voiceId, voiceName, tempVoice: true } : b);
    const nextSpeakers = project.speakers.map(s => s.ipRoleId === ipRoleId ? { ...s, voiceId, voiceName, voiceLanguage } : s);
    store.update(project.id, { ipBindings: nextBindings, speakers: nextSpeakers });
    setNotice(`已为本课暂选临时声音「${voiceName}」，不会修改官方 IP 音色库。`);
  };

  return (
    <section className="omp-roles" aria-label="角色与声音确认">
      <div className="omp-roles-head">
        <strong><Volume2 size={15} />角色与声音</strong>
        <small>按角色匹配声音，语气随台词自动调整</small>
      </div>

      {bindings.map(binding => {
        const role = IP_ROLES.find(r => r.id === binding.ipRoleId);
        if (!role) return null;
        const silent=!project.speakers.some(s=>s.ipRoleId===role.id);
        const released=releasedFor(role);
        const temporary=!!(binding.tempVoice && binding.voiceId && binding.voiceName);
        const sample=sampleFor(binding.voiceId);
        return (
          <div key={role.id} className="omp-role-row">
            <img className="omp-avatar" src={role.views[binding.stage].front} alt={role.name} />
            <div className="omp-role-main">
              <div className="omp-role-title">
                <b>{role.name}</b>
                <span className="omp-pill ip">官方 IP · {role.system}</span>
                <span className={`omp-pill ${silent || temporary || released ? 'ok' : 'warn'}`}>
                  {silent ? '本课无台词' : temporary ? `本课临时声音 · ${binding.voiceName}` : released ? `官方声音 · ${released.name}` : role.voiceStatusLabel}
                </span>
              </div>
              <p className="omp-role-desc">
                <b>{IP_STAGE_LABELS[binding.stage]}</b> · 正面、侧面和背面已匹配。{silent ? '本课只使用角色形象。' : temporary ? '本课沿用选定的声音。' : released ? '全课沿用同一声音。' : role.voiceNote}
              </p>
            </div>
            <div className="omp-role-actions">
              {!readOnly && (
                <div className="omp-age-group" role="group" aria-label={role.name+'学段'}>{(['preschool','lower','upper'] as const).map(k=><button type="button" key={k} aria-pressed={binding.stage===k} onClick={()=>changeStage(role.id,k)}>{IP_STAGE_LABELS[k]}</button>)}</div>
              )}
              <button
                type="button"
                className="omp-btn-icon"
                onClick={() => setViewingRole({ role, stage: binding.stage })}
                aria-label="查看三视图"
              >
                <Eye size={14} />三视图
              </button>
              {!silent&&sample&&<button type="button" className={playingId===role.id?'omp-play is-playing':'omp-play'} onClick={()=>togglePlay(role.id,sample,binding.voiceName)} aria-label={'试听'+role.name+'当前声音'}>{playingId===role.id?<Square size={11}/>:<Play size={12} fill="currentColor"/>}</button>}
              {!silent && !readOnly && !released && (
                <VideoVoicePicker
                  context="temporary" preferredLanguage={role.id==='pax'?'en-GB':'zh-CN'} selectedVoice={binding.voiceId}
                  assetName={role.name}
                  speakerName={role.name}
                  triggerLabel={temporary ? '换声音' : '选临时声音'}
                  onRegenerate={v => applyVoiceToBinding(role.id, v.id, v.name, v.language)}
                />
              )}
            </div>
          </div>
        );
      })}

      {project.speakers.filter(s => !s.ipRoleId).slice(0, 2).map(s => (
        <div key={s.id} className="omp-role-row is-compact">
          <div className="omp-avatar-text">{s.name.slice(0, 1)}</div>
          <div className="omp-role-main">
            <div className="omp-role-title">
              <b>{s.name}</b>
              <span className="omp-pill gen">{s.role === 'narrator' ? '旁白' : '原创配角'}</span>
            </div>
            <p className="omp-role-desc">当前音色：{s.voiceName || '知性女声'}{s.role === 'narrator' ? '（仅绑定声音，不占画面）' : ''}</p>
          </div>
          <div className="omp-role-actions">
            <button type="button" className="omp-play" disabled={!sampleFor(s.voiceId)} onClick={() => togglePlay(s.id, sampleFor(s.voiceId), s.voiceName || s.name)} aria-label={"试听"+s.name}>
              <Play size={11} fill="currentColor" />
            </button>
            {!readOnly && (
              <VideoVoicePicker
                context="role" preferredLanguage={s.voiceLanguage==='en-GB'||/英语|英音|英文/.test(project.request)?'en-GB':'zh-CN'} character={s.role==='character'} selectedVoice={s.voiceId}
                assetName={s.name}
                speakerName={s.name}
                triggerLabel="更换"
                onRegenerate={v => {
                  const nextSpeakers = project.speakers.map(x => x.id === s.id ? { ...x, voiceId: v.id, voiceName: v.name, voiceLanguage: v.language } : x);
                  store.update(project.id, { speakers: nextSpeakers });
                  setNotice(`已将「${s.name}」声音更新为「${v.name}」。`);
                }}
              />
            )}
          </div>
        </div>
      ))}

      {notice && <div className="omp-notice" role="status">{notice}</div>}

      {viewingRole && (
        <VideoModal
          title={`${viewingRole.role.name} · ${IP_STAGE_LABELS[viewingRole.stage]} 正/侧/背参考图`}
          onClose={() => setViewingRole(null)}
        >
          <div className="omp-3views-modal">
            <div className="omp-3views-grid">
              {([['front', '正面'], ['side', '侧面'], ['back', '背面']] as const).map(([key, label]) => (
                <figure key={key}>
                  <img src={viewingRole.role.views[viewingRole.stage][key]} alt={`${viewingRole.role.name}${label}`} />
                  <figcaption>{label}参考（按镜头方向自动选主视角）</figcaption>
                </figure>
              ))}
            </div>
            <div className="omp-anchor-box">
              <div><b>固定外观特征：</b>{viewingRole.role.visualAnchors}</div>
              <div><b>外观禁区：</b>{viewingRole.role.forbiddenTraits}</div>
            </div>
          </div>
        </VideoModal>
      )}
    </section>
  );
}
