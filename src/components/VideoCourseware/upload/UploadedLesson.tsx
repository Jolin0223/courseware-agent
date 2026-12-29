import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Check } from 'lucide-react';
import type { playbackData } from './lesson';
import { parsePractice } from './lesson';
import { useClipURL } from './media';
import './uploadedLesson.css';

type Lesson = ReturnType<typeof playbackData>;
const send = (type: string, fields = {}) => window.parent.postMessage({ type, ...fields }, location.origin);

function Playback({ lesson }: { lesson: Lesson }) {
  const source = useClipURL(lesson.clip);
  const player = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const [scene, setScene] = useState(lesson.initial);
  const [muted, setMuted] = useState(false);
  const [playing,setPlaying] = useState(false);
  const [error,setError] = useState(false);
  const [picked, setPicked] = useState('');
  const preview = new URLSearchParams(location.search).has('previewOnly');
  const {question,correct,options} = parsePractice(lesson.practice);
  const complete = !!picked && (!options.length || picked === correct);
  const unavailable = error || source === '';

  const start = useCallback(() => {
    const video = player.current;
    if (!video || !source) return;
    if (video.ended) video.currentTime = 0;
    video.play().catch(reason => {
      if (reason.name !== 'NotAllowedError' && reason.name !== 'AbortError') setError(true);
    });
  }, [source]);
  const navigate = useCallback((next:string, play = false) => {
    if (!['original','practice'].includes(next)) return;
    if (player.current) {
      player.current.pause();
      if (player.current.readyState) player.current.currentTime = 0;
    }
    if (sound.current) { sound.current.pause(); sound.current.currentTime = 0; }
    setPicked('');
    setScene(next);
    if (play && next === 'original') start();
  },[start]);
  useEffect(() => {
    send('courseware-scene-change', {sceneId:scene});
    send('courseware-playing', {playing,canReplay:scene==='original'});
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      const {type,sceneId} = event.data || {};
      if (type==='wukong-studio-mute-course') setMuted(Boolean(event.data.muted));
      if (type==='wukong-studio-navigate') navigate(sceneId,true);
      if (type==='wukong-studio-toggle-play' && scene==='original') {
        if (player.current?.paused) start(); else player.current?.pause();
      }
      if (type==='wukong-studio-replay') navigate(scene, true);
      if (type==='wukong-studio-pause' || type==='pause-video-courseware') {
        player.current?.pause(); sound.current?.pause();
      }
    }
    window.addEventListener('message',receive);
    return () => window.removeEventListener('message',receive);
  }, [playing,scene,navigate,start]);

  const answer = (value:string) => {
    setPicked(value);
    if (value===correct || !options.length) void sound.current?.play().catch(()=>undefined);
  };
  return <main className="uv-lesson">
    <div className="uv-screen" hidden={scene!=='original'}>
      <video ref={player} muted={muted} src={source || undefined} playsInline preload="auto"
        onClick={()=>{if (playing) player.current?.pause(); else start();}}
        onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
        onError={()=>setError(true)} onEnded={()=>{setPlaying(false);if(!preview) navigate('practice');}}/>
      {unavailable ? <p role="alert">原片不可用，请回到上传视频的浏览器或重新选择文件。</p> :
        !playing && <button aria-label="播放原片" disabled={!source} onClick={start}><Play fill="white"/></button>}
    </div>
    {scene==='practice' && <section className="uv-question">
      <div className="uv-art">{lesson.image && <img src={lesson.image} alt="互动插图"/>}</div>
      <div className="uv-exercise">
        <strong>{options.length?'选一选':'说一说'}</strong>
        <h1>{question}</h1>
        <div className="uv-answers">{options.length ? options.map((option,i)=>
          <button key={option} disabled={complete} onClick={()=>answer(option)}
            className={picked===option?(complete?'is-correct':'is-wrong'):''}>
            <span>{String.fromCharCode(65+i)}</span>{option}{picked===option&&complete&&<Check/>}
          </button>) : <button disabled={complete} onClick={()=>answer('done')}>{complete?'分享完成':'我说好了'}</button>}
        </div>
        <div className="uv-response" role="status">{picked && (complete?(options.length?'答对了！':'谢谢你的分享！'):'再想一想，试试其他答案。')}</div>
        {!preview && <button className="uv-again" onClick={()=>navigate('original',true)}><RotateCcw/>重新观看</button>}
        <audio ref={sound} muted={muted} src={lesson.audio} preload="auto"/>
      </div>
    </section>}
  </main>;
}

export default function UploadedLesson() {
  const [lesson,setLesson] = useState<Lesson>();
  useEffect(()=>{
    function setup(event:MessageEvent) {
      if (event.origin !== location.origin || event.source !== window.parent || event.data?.type!=='wukong-studio-config') return;
      const data = event.data.composition;
      if (data?.clip?.type==='video' && typeof data.practice==='string') setLesson(data);
    }
    window.addEventListener('message',setup);
    send('courseware-runtime-ready');
    return ()=>window.removeEventListener('message',setup);
  },[]);
  return lesson ? <Playback lesson={lesson} key={lesson.clip.id}/> : <div role="status">正在准备课件…</div>;
}
