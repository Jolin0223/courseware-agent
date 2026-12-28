import {useVideoComposer} from './store/videoCoursewareStore';
import {useNextVersion} from './components/NextVersion/state';
import {restoreDiscussions} from './components/NextVersion/restoreDiscussions';
import {openNextVersionDemo, openVideoCloneDemo, openReview1222Demo} from './components/NextVersion/demoEntry';
import {openFailureDemo,failureDemoAvailable,failureDemoEntries,type FailureDemoEntry} from './components/VideoCourseware/editFailureDemo';
import TaskFailureReview from './pages/TaskFailureReview';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import GenerationProgressReview from './pages/GenerationProgressReview';
import MainLayout from './components/Layout/MainLayout';
import GeneratorPage from './pages/GeneratorPage';
import LibraryPage from './pages/LibraryPage';
import EditorPage from './pages/EditorPage';
import TeachingVideoFlowPage from './pages/TeachingVideoFlowPage';
import WukongFlowPage from './pages/WukongFlowPage';
import EditorDrawer from './components/Layout/EditorDrawer';
import InspirationAssistant from './components/Generator/InspirationAssistant';
import CoursewareEntryLoading, { type CoursewareEntryLoadingMode } from './components/common/CoursewareEntryLoading';
import VideoCloneUnavailable, { type VideoCloneBlockReason } from './components/common/VideoCloneUnavailable';
import GlobalLoadingOverlay from './components/common/GlobalLoadingOverlay';
import { useUIStore } from './store/uiStore';
import { useConversationStore, getFrameworkForCourseware } from './store/conversationStore';
import { useCoursewareStore } from './store/coursewareStore';
import { CLONE_COURSEWARE_PROMPT } from './constants/cloneCourseware';
import toast from './utils/toast';
import { createWindowClone, readCloneRequest, isVideoCloneSource, resolveVideoCloneSnapshot } from './utils/cloneWindow';
import { hasVideoCoursewareAccess, loadVideoCoursewareAccess } from './utils/videoCoursewareAccess';
import { videoProjectStorage } from './store/videoProjectStorage';

const NO_PERMISSION_ICON = 'https://aigc-material.xdf.cn/lingguang-aigc/material/chenjialing12/0yfywsZi-2fc4cc73-45eb-4d17-9c50-89c25838bf23.png';

const isNoPermissionQuery = (search: string) => {
  const params = new URLSearchParams(search);
  if (params.has('nopermission')) return true;
  return Array.from(params.entries()).some(([key, value]) => key === 'permission' && value === 'nopermission' || value === 'nopermission');
};

function AppContent() {
  useEffect(()=>{let cancelled=false;void restoreDiscussions(()=>cancelled);return()=>{cancelled=true;};},[]);
  const [entryLoading, setEntryLoading] = useState<{
    mode: CoursewareEntryLoadingMode;
    title?: string;
    resourceId?: string;
  } | null>(null);
  const pendingEntryKeyRef = useRef<string | null>(null);
  const appMode = useUIStore((s) => s.appMode);
  const closePreview = useUIStore((s) => s.closePreview);
  const openPreview = useUIStore((s) => s.openPreview);
  const setSidebarCollapsed = useUIStore((s) => s.setSidebarCollapsed);
  const setPendingAssistantPrompt = useUIStore((s) => s.setPendingAssistantPrompt);
  const coursewareEntryLoading = useUIStore((s) => s.coursewareEntryLoading);
  const navigate = useNavigate();
  const location = useLocation();
  const createCloneConversation = useConversationStore((s) => s.createCloneConversation);
  const openPublishedConversation = useConversationStore((s) => s.openPublishedConversation);
  const activeConversationId = useConversationStore((s) => s.activeConversationId);
  const coursewares = useCoursewareStore((s) => s.coursewares);
  const showNoPermissionPage = isNoPermissionQuery(location.search);

  useEffect(()=>{
    const entry=new URLSearchParams(location.search).get('demoEntry');
    if(entry==='video-upload'){
      useConversationStore.getState().setActiveConversation(null);
      useVideoComposer.getState().setFormat('video');
      useNextVersion.getState().setMode('new','generate');
      return;
    }
    if(entry==='next-version'||entry==='discussion'){let cancelled=false;void openNextVersionDemo(()=>cancelled,entry==='discussion');return()=>{cancelled=true;};}
    if(entry==='review-1222'){const step=(new URLSearchParams(location.search).get('step')||'outline') as 'outline'|'brand'|'partner'|'home'|'words'|'scenes'|'preview';let cancelled=false;void openReview1222Demo(()=>cancelled,step);return()=>{cancelled=true;};}
    if(entry==='video-clone'||entry==='video-clone-source'){let cancelled=false;void openVideoCloneDemo(()=>cancelled,entry==='video-clone');return()=>{cancelled=true;};}
    if(!failureDemoAvailable||!entry||!(entry in failureDemoEntries))return;
    let cancelled=false;
    void openFailureDemo(entry as FailureDemoEntry,()=>cancelled).catch(()=>{if(!cancelled)toast('演示加载失败，请刷新后重试');});
    return()=>{cancelled=true;};
  },[location.search]);

  const demoEntryParam = new URLSearchParams(location.search).get('demoEntry');
  const videoCloneBlockReason: VideoCloneBlockReason | null = demoEntryParam === 'video-clone-no-access'
    ? 'no-access'
    : demoEntryParam === 'video-clone-unavailable'
      ? 'missing-snapshot'
      : null;
  const showVideoCloneUnavailable = videoCloneBlockReason !== null;
  const showVideoCloneNotice = useCallback((reason: VideoCloneBlockReason = 'missing-snapshot') => {
    closePreview();
    setEntryLoading(null);
    setSidebarCollapsed(false);
    navigate(`/?demoEntry=${reason === 'no-access' ? 'video-clone-no-access' : 'video-clone-unavailable'}`, {replace:true});
  }, [closePreview, setSidebarCollapsed, navigate]);
  useEffect(() => {
    if(showVideoCloneUnavailable){closePreview();setSidebarCollapsed(false);}
  }, [showVideoCloneUnavailable, closePreview, setSidebarCollapsed]);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get('cloneRequest');
    if (!token) return;
    let cancelled = false;
    setEntryLoading({ mode: 'clone' });
    void Promise.all([loadVideoCoursewareAccess(), readCloneRequest(token)]).then(([, request]) => {
      if (cancelled) return;
      if (!request) { toast('同款课件暂未加载，请从原课件重新打开'); setEntryLoading(null); return; }
      const isVideo = Boolean(request.project) || isVideoCloneSource(request.courseware);
      if (isVideo) {
        if (!hasVideoCoursewareAccess()) { showVideoCloneNotice('no-access'); return; }
        const resolved = request.project
          ? { project: request.project, sourceVersion: request.sourceVersion || request.project.revision || 1, fromPublished: request.fromPublished }
          : resolveVideoCloneSnapshot(request.courseware, undefined, true);
        if (!resolved) { showVideoCloneNotice('missing-snapshot'); return; }
        const clone = createWindowClone({ courseware: request.courseware, ...resolved });
        setSidebarCollapsed(false);
        openPreview(clone.coursewareId, 'v1');
        setPendingAssistantPrompt('');
        toast('已创建同款视频课件第 1 版，可直接修改');
        setEntryLoading(null);
        navigate('/', { replace: true });
        void videoProjectStorage.removeItem(`clone-request-${token}`);
        return;
      }
      const clone = createWindowClone(request);
      setSidebarCollapsed(false);
      openPreview(clone.coursewareId, 'v1');
      setPendingAssistantPrompt(CLONE_COURSEWARE_PROMPT);
      setEntryLoading(null);
      navigate('/', { replace: true });
      void videoProjectStorage.removeItem(`clone-request-${token}`);
    }).catch(() => { if (!cancelled) { setEntryLoading(null); toast('同款课件加载失败，请重试'); } });
    return () => { cancelled = true; };
  }, [location.search, navigate, openPreview, setPendingAssistantPrompt, setSidebarCollapsed, showVideoCloneNotice]);

  useEffect(() => {
    const clearPointerFocus = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button');
      if (!button || button.dataset.keepFocus === 'true') return;
      window.requestAnimationFrame(() => button.blur());
    };

    document.addEventListener('pointerup', clearPointerFocus, true);
    return () => document.removeEventListener('pointerup', clearPointerFocus, true);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cloneCoursewareId = Number(params.get('cloneCoursewareId'));
    if (!cloneCoursewareId) return;

    const cw = coursewares.find(c => c.id === cloneCoursewareId);
    if (!cw) return;

    const pendingKey = `clone:${cloneCoursewareId}`;
    if (pendingEntryKeyRef.current === pendingKey) return;
    pendingEntryKeyRef.current = pendingKey;
    setSidebarCollapsed(false);
    closePreview();
    setEntryLoading({
      mode: 'clone',
      title: cw.title,
      resourceId: `AI-DEMO-${String(cw.id).padStart(4, '0')}`,
    });

    let cancelled = false;
    let timer = 0;
    void loadVideoCoursewareAccess().then(() => {
      if (cancelled) return;
      if (isVideoCloneSource(cw)) {
        pendingEntryKeyRef.current = null;
        if (!hasVideoCoursewareAccess()) { showVideoCloneNotice('no-access'); return; }
        const resolved = resolveVideoCloneSnapshot(cw, undefined, true);
        if (!resolved) { showVideoCloneNotice('missing-snapshot'); return; }
        timer = window.setTimeout(() => {
          const clone = createWindowClone({ courseware: cw, ...resolved });
          openPreview(clone.coursewareId, 'v1');
          setPendingAssistantPrompt('');
          toast('已基于最新已发布版本创建同款课件第 1 版');
          setEntryLoading(null);
          navigate('/', { replace: true });
        }, 420);
        return;
      }
      timer = window.setTimeout(() => {
        const framework = getFrameworkForCourseware(cw.id);
        const clone = createCloneConversation(cw.title, framework, cw.htmlContent);
        openPreview(clone.coursewareId, 'v1');
        setPendingAssistantPrompt(CLONE_COURSEWARE_PROMPT);
        toast('已创建同款课件第一版');
        pendingEntryKeyRef.current = null;
        setEntryLoading(null);
        navigate('/', { replace: true });
      }, 760);
    });

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      if (pendingEntryKeyRef.current === pendingKey) {
        pendingEntryKeyRef.current = null;
      }
    };
  }, [coursewares, createCloneConversation, closePreview, navigate, openPreview, setPendingAssistantPrompt, setSidebarCollapsed, showVideoCloneNotice]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') !== 'edit') return;

    const conversationId = params.get('conversationId');
    const resourceId = params.get('resourceId');
    const pendingKey = `edit:${conversationId || ''}:${resourceId || ''}`;
    if (pendingEntryKeyRef.current === pendingKey) return;
    const normalizedCoursewareId = Number(resourceId?.replace(/[^\d]/g, '')) || 1;
    const courseware = coursewares.find(item => item.id === normalizedCoursewareId);
    pendingEntryKeyRef.current = pendingKey;
    closePreview();
    setSidebarCollapsed(false);
    setEntryLoading({
      mode: 'edit',
      title: courseware?.title,
      resourceId: resourceId || undefined,
    });

    const timer = window.setTimeout(() => {
      const target = openPublishedConversation(conversationId, resourceId);
      window.sessionStorage.setItem('openPublishedConversation:scrollToBottom', '1');
      setSidebarCollapsed(true);
      openPreview(target.coursewareId);
      toast(courseware?.isPublished
        ? '已打开已发布作品，可继续修改并替换发布版本'
        : '已打开未发布草稿，可继续编辑后发布');
      pendingEntryKeyRef.current = null;
      setEntryLoading(null);
      navigate('/', { replace: true });
    }, 720);

    return () => {
      window.clearTimeout(timer);
      if (pendingEntryKeyRef.current === pendingKey) {
        pendingEntryKeyRef.current = null;
      }
    };
  }, [closePreview, coursewares, navigate, openPreview, openPublishedConversation, setSidebarCollapsed]);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'clone-courseware' && typeof e.data.coursewareId === 'number') {
        const cw = coursewares.find(c => c.id === e.data.coursewareId);
        if (!cw) return;
        if (isVideoCloneSource(cw)) {
          if (!hasVideoCoursewareAccess()) { showVideoCloneNotice('no-access'); return; }
          const resolved = resolveVideoCloneSnapshot(cw, undefined, true);
          if (!resolved) { showVideoCloneNotice('missing-snapshot'); return; }
          const clone = createWindowClone({ courseware: cw, ...resolved });
          openPreview(clone.coursewareId, 'v1');
          setPendingAssistantPrompt('');
          toast('已基于最新已发布版本创建同款课件第 1 版');
          navigate('/');
          return;
        }
        const framework = getFrameworkForCourseware(cw.id);
        const clone = createCloneConversation(cw.title, framework, cw.htmlContent);
        openPreview(clone.coursewareId, 'v1');
        setPendingAssistantPrompt(CLONE_COURSEWARE_PROMPT);
        toast('已创建同款课件第一版');
        navigate('/');
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [coursewares, createCloneConversation, navigate, openPreview, setPendingAssistantPrompt, showVideoCloneNotice]);

  const handleApplyAssistantPrompt = useCallback((prompt: string) => {
    setPendingAssistantPrompt(prompt);
    if (location.pathname !== '/') {
      closePreview();
      navigate('/');
    }
    toast('已带回输入框，可继续修改后生成');
  }, [closePreview, location.pathname, navigate, setPendingAssistantPrompt]);

  const assistantNode = location.pathname === '/video-demo' ? null : (
    <InspirationAssistant
      onApplyPrompt={handleApplyAssistantPrompt}
      isHomePage={location.pathname === '/'}
      preferExpandedLauncher={!showVideoCloneUnavailable && location.pathname === '/' && activeConversationId === null}
    />
  );
  const coursewareEntryLoadingNode = coursewareEntryLoading && createPortal(
    <div
      role="status"
      aria-label="正在创建同款课件"
      style={coursewareEntryLoadingOverlayStyle}
    >
      <GlobalLoadingOverlay title="正在创建同款课件" />
    </div>,
    document.body,
  );

  if (showNoPermissionPage) {
    return <NoPermissionPage />;
  }

  const entryPage = showVideoCloneUnavailable ? <VideoCloneUnavailable reason={videoCloneBlockReason || 'missing-snapshot'} onCreate={() => {
    useConversationStore.getState().setActiveConversation(null);
    closePreview();
    setPendingAssistantPrompt('');
    navigate('/', {replace:true});
  }}/> : entryLoading ? <CoursewareEntryLoading {...entryLoading} /> : undefined;

  if (appMode === 'embedded') {
    return (
      <>
        <EditorPage />
        <EditorDrawer>
          <MainLayout
            embedded
            pageOverride={entryPage}
          />
        </EditorDrawer>
        {assistantNode}
        {coursewareEntryLoadingNode}
      </>
    );
  }

  return (
    <>
      <MainLayout pageOverride={entryPage} />
      {assistantNode}
      {coursewareEntryLoadingNode}
    </>
  );
}

const coursewareEntryLoadingOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 32000,
  overflow: 'hidden',
};

function NoPermissionPage() {
  return (
    <main style={noPermissionStyles.page}>
      <section style={noPermissionStyles.card}>
        <div style={noPermissionStyles.iconCrop}>
          <img src={NO_PERMISSION_ICON} alt="" style={noPermissionStyles.icon} />
        </div>
        <h1 style={noPermissionStyles.title}>暂无访问权限</h1>
        <p style={noPermissionStyles.desc}>
          当前账号暂未开通 AI 互动课件 Agent 使用权限，请联系管理员开通后再访问。
        </p>
      </section>
    </main>
  );
}

const noPermissionStyles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    background: 'linear-gradient(180deg, #F5FBFF 0%, #EEF7FF 52%, #F8FAFC 100%)',
  },
  card: {
    width: 'min(620px, 92vw)',
    minHeight: 330,
    padding: '14px 36px 30px',
    borderRadius: 20,
    background: '#FFFFFF',
    border: '1px solid #E2E8F0',
    boxShadow: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
  },
  iconCrop: {
    width: 'min(500px, 100%)',
    height: 214,
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginBottom: 2,
  },
  icon: {
    width: '100%',
    height: 300,
    objectFit: 'contain',
    transform: 'translateY(-42px)',
    flexShrink: 0,
  },
  title: {
    margin: 0,
    color: '#0F172A',
    fontSize: 24,
    lineHeight: 1.25,
    fontWeight: 850,
  },
  desc: {
    margin: '12px 0 0',
    color: '#64748B',
    fontSize: 14,
    lineHeight: 1.7,
    maxWidth: 320,
  },
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/failure-demo" element={<TaskFailureReview />} />
        <Route path="/task-failure-review" element={<TaskFailureReview />} />
        <Route path="/generation-progress" element={<GenerationProgressReview />} />
        <Route path="/" element={<AppContent />}>
          <Route index element={<GeneratorPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="history" element={<GeneratorPage />} />
          <Route path="wukong-demo" element={<WukongFlowPage />} />
          <Route path="video-demo" element={<TeachingVideoFlowPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
