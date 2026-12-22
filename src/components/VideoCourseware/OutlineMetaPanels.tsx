import {brandById} from '../../data/videoCourseware/brandVoices';
import { useEffect, useState } from 'react';
import { BookText, Eye, Play, Square, Volume2 } from 'lucide-react';
import { resolveReading } from '../../data/videoCourseware/teachingPlan';
import { IP_ROLES, IP_STAGE_LABELS, releasedFor, type IpRoleSpec, type IpStage } from '../../data/videoCourseware/ipRoles';
import type { VideoProject } from '../../data/videoCourseware/model';
import { useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import VideoVoicePicker, {sampleFor} from './VideoVoicePicker';
import { VideoModal } from './Shared';
import './outlineMetaPanels.css';

export function TextbookEvidenceBar({ project }: { project: VideoProject }) {
  const [open, setOpen] = useState(false);
  const source=project.attachments.find(a=>a.teachingSource?.type==='word-book')?.teachingSource;
  const hit=resolveReading(project.request);
  const b=hit.book;
  if(hit.question)return <p className="omp-source is-warn">{hit.question}</p>;
  if(b)return <div className="omp-source"><BookText size={14}/> {b.book} · {b.grade}{b.term}《{b.title}》</div>;
  if(!source)return null;
  return <div className="omp-source"><BookText size={14}/>{source.wordBook?.book || source.name} · {source.unit} · {source.wordItems?.length} 个词
    <button type="button" className="omp-link" onClick={()=>setOpen(true)}>查看词表</button>
    {open&&<VideoModal title="本课词表" className="omp-word-modal" onClose={()=>setOpen(false)}><div className="omp-word-grid omp-word-check">{source.wordItems?.map(w=><div key={w.id}><b>{w.word}</b> {w.phonetic} {w.meaning}</div>)}</div></VideoModal>}
  </div>;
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
    setNotice(`本节课使用「${voiceName}」配音。`);
  };

  return (
    <section className="omp-roles" aria-label="角色与声音确认">
      <div className="omp-roles-head">
        <strong><Volume2 size={15} />角色与声音</strong>
        <small>优先匹配品牌角色声音，语气自动调整</small>
      </div>

      {bindings.map(binding => {
        const role = IP_ROLES.find(r => r.id === binding.ipRoleId);
        if (!role) return null;
        const silent=!project.speakers.some(s=>s.ipRoleId===role.id);
        const released=!binding.tempVoice?brandById(binding.voiceId)||releasedFor(role):undefined;
        const temporary=!!(binding.tempVoice && binding.voiceId && binding.voiceName);
        const sample=sampleFor(binding.voiceId);
        return (
          <div key={role.id} className="omp-role-row">
            <img className="omp-avatar" src={role.views[binding.stage].front} alt={role.name} />
            <div className="omp-role-main">
              <div className="omp-role-title">
                <b>{role.name}</b>

                <span className={`omp-pill ${silent || temporary || released ? 'ok' : 'warn'}`}>
                  {silent ? '本课无台词' : temporary ? brandById(binding.voiceId) ? `本课配音 · ${binding.voiceName}` : `通用配音 · ${binding.voiceName}` : released ? `品牌角色 · ${released.name}` : role.voiceStatusLabel}
                </span>
              </div>
              <p className="omp-role-desc">
                {silent ? '本课只使用角色形象。' : temporary ? '本课使用所选配音，不改变角色默认声音。' : released ? '按角色名自动匹配，全课使用同一声线。' : role.voiceNote}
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
              {!silent && !readOnly && !released && !/只用官方|必须用原声|只用原声/.test(project.request) && (
                <VideoVoicePicker
                  context="temporary" preferredLanguage={role.id==='pax'?'en-GB':'zh-CN'} selectedVoice={binding.voiceId}
                  assetName={role.name}
                  speakerName={role.name}
                  triggerLabel="更换"
                  onRegenerate={v => applyVoiceToBinding(role.id, v.id, v.name, v.language)}
                />
              )}
            </div>
          </div>
        );
      })}

      {project.speakers.filter(s => !s.ipRoleId && (!bindings.length || s.role!=='narrator' || project.segments.some(x=>x.dialogue&&x.speakerId===s.id))).map(s => (
        <div key={s.id} className="omp-role-row is-compact">
          <div className="omp-avatar-text">{s.name.slice(0, 1)}</div>
          <div className="omp-role-main">
            <div className="omp-role-title">
              <b>{s.name}</b>
              <span className="omp-pill gen">{brandById(s.voiceId) ? '品牌角色声音库' : s.role === 'narrator' ? '旁白' : '通用配音'}</span>
            </div>
            <p className="omp-role-desc">{brandById(s.voiceId)?.description}　当前音色：{s.voiceName || '知性女声'}{s.role === 'narrator' ? '（仅绑定声音，不占画面）' : ''}</p>
          </div>
          <div className="omp-role-actions">
            <button type="button" className="omp-play" disabled={!sampleFor(s.voiceId)} onClick={() => togglePlay(s.id, sampleFor(s.voiceId), s.voiceName || s.name)} aria-label={"试听"+s.name}>
              <Play size={11} fill="currentColor" />
            </button>
            {!readOnly && (
              <VideoVoicePicker
                context="role" preferredLanguage={s.voiceLanguage==='en-GB'?'en-GB':'zh-CN'} character={s.role==='character'} selectedVoice={s.voiceId}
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
