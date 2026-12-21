import type { Courseware, CoursewareResult } from '../types';
import type { VideoProject } from '../data/videoCourseware/model';
import { videoProjectStorage } from '../store/videoProjectStorage';
import { useVideoCoursewareStore } from '../store/videoCoursewareStore';
import { useConversationStore, getFrameworkForCourseware } from '../store/conversationStore';
import { useCoursewareStore } from '../store/coursewareStore';
import { buildVideoLessonHTML } from '../components/VideoCourseware/workflow';
import { useNextVersion } from '../components/NextVersion/state';
import { hasVideoCoursewareAccess } from './videoCoursewareAccess';
import toast from './toast';

// Use known resource metadata, never infer unsupported capability from a parse/network error.
export const isVideoCloneSource = (courseware: Courseware) => Boolean(courseware.videoProjectId) || courseware.type === '视频互动课件';

export interface CloneRequest {
  courseware: Courseware;
  project?: VideoProject;
  sourceVersion?: number;
  fromPublished?: boolean;
}

export function normalizeCloneBaseTitle(rawTitle: string): string {
  const withoutPrefix = rawTitle.startsWith('同款-') ? rawTitle.slice(3) : rawTitle;
  return withoutPrefix.endsWith('-同款版') ? withoutPrefix.slice(0, -4) : withoutPrefix;
}

export function resolveVideoCloneSnapshot(
  courseware: Courseware,
  preferredVersion?: string,
  preferPublished = false,
): { project: VideoProject; sourceVersion: number; fromPublished: boolean } | undefined {
  const projects = useVideoCoursewareStore.getState().projects;
  const source = (courseware.videoProjectId ? projects[courseware.videoProjectId] : undefined)
    || Object.values(projects).find(item => item.coursewareId === courseware.id);
  if (!source || !source.segments?.length) return undefined;

  const isPublishedResult = (ver: number) => Boolean(
    source.publishedVersions?.[`v${ver}`]?.isCurrentPublished
    || source.publishedTargets?.some(target => target.currentVersion === `v${ver}`),
  );

  const publishedResults = source.resultMessages.filter(item => isPublishedResult(item.version));
  const latestPublished = publishedResults.at(-1);

  let chosen = undefined as typeof source.resultMessages[number] | undefined;
  let fromPublished = false;

  if (preferPublished && latestPublished) {
    chosen = latestPublished;
    fromPublished = true;
  } else if (preferredVersion) {
    const num = Number(preferredVersion.match(/\d+/)?.[0]);
    chosen = source.resultMessages.find(item => item.version === num);
    if (chosen && isPublishedResult(chosen.version)) fromPublished = true;
  }

  if (!chosen) {
    if (latestPublished) {
      chosen = latestPublished;
      fromPublished = true;
    } else {
      chosen = source.resultMessages.at(-1);
    }
  }

  const project: VideoProject = {
    ...source,
    ...(chosen?.snapshot || {}),
    composition: chosen?.composition || source.composition,
  };
  return {
    project,
    sourceVersion: chosen?.version || source.revision || 1,
    fromPublished,
  };
}

export async function openCloneWindow(courseware: Courseware, version: string) {
  const isVideo = isVideoCloneSource(courseware);
  if (isVideo && !hasVideoCoursewareAccess()) {
    toast('当前账号暂未开通视频互动课件制作权限');
    return;
  }
  const resolved = isVideo ? resolveVideoCloneSnapshot(courseware, version, false) : undefined;
  if (isVideo && !resolved) {
    toast('该历史视频课件缺少场景工程数据，暂不支持一键同款');
    return;
  }
  const target = window.open('about:blank', '_blank');
  if (!target) { toast('请允许打开新窗口后重试'); return; }
  target.opener = null;
  const token = crypto.randomUUID();
  try {
    const payload: CloneRequest = resolved
      ? { courseware, project: resolved.project, sourceVersion: resolved.sourceVersion, fromPublished: resolved.fromPublished }
      : { courseware };
    await videoProjectStorage.setItem(`clone-request-${token}`, JSON.stringify(payload));
    target.location.replace(`${location.origin}/?cloneRequest=${token}`);
  } catch {
    target.close();
    toast('暂时无法打开同款课件，请重试');
  }
}

export async function readCloneRequest(token: string): Promise<CloneRequest | null> {
  if (!useVideoCoursewareStore.persist.hasHydrated()) await new Promise<void>(resolve => {
    const stop = useVideoCoursewareStore.persist.onFinishHydration(() => { stop(); resolve(); });
  });
  const raw = await videoProjectStorage.getItem(`clone-request-${token}`);
  return raw ? JSON.parse(raw) : null;
}

export function createWindowClone({ courseware, project, sourceVersion, fromPublished }: CloneRequest) {
  const clone = useConversationStore.getState().createCloneConversation(
    courseware.title,
    getFrameworkForCourseware(courseware.id),
    courseware.htmlContent,
    project ? { isVideo: true, sourceVersion, fromPublished } : undefined,
  );
  if (project) {
    const baseTitle = normalizeCloneBaseTitle(courseware.title || project.title || '视频互动课件');
    const title = `${baseTitle}-同款版`;
    const fork: VideoProject = {
      ...structuredClone(project),
      ...clone,
      id: `video-${clone.conversationId}`,
      title,
      workflowVersion: project.workflowVersion || 5,
      phase: 'ready',
      revision: 1,
      job: undefined,
      error: undefined,
      courseDraft: undefined,
      sceneRevisions: {},
      sceneJobs: {},
      sceneReviews: {},
      sceneVersionHistory: {},
      submittedEdits: [],
      segments: project.segments.map(scene => ({ ...structuredClone(scene), revision: 1 })),
      pendingEdit: undefined,
      pendingEditAttachments: undefined,
      publishedTargets: [],
      publishedVersions: {},
      workflowRuns: {},
      workflowEvents: [],
      workflowSnapshots: {},
      resultMessages: [],
      clonedFrom: {
        projectId: project.id,
        coursewareId: courseware.id,
        title: baseTitle,
        version: sourceVersion || 1,
        fromPublished: Boolean(fromPublished),
      },
    };
    const html = buildVideoLessonHTML(fork);
    const conversation = useConversationStore.getState().conversations.find(item => item.id === clone.conversationId)!;
    const message = conversation.messages.find(item => item.type === 'courseware-result')!;
    const thumbnail = fork.assets.find(a => a.id === 'cover')?.url || courseware.thumbnail;
    fork.resultMessages = [{
      id: message.id,
      version: 1,
      html,
      time: new Date().toISOString(),
      composition: structuredClone(fork.composition),
      snapshot: {
        assets: fork.assets,
        segments: fork.segments,
        speakers: fork.speakers,
        shots: fork.shots,
        chapters: fork.chapters,
        readyAssetIds: fork.readyAssetIds,
        readyPageIds: fork.readyPageIds,
        readySceneIds: fork.readySceneIds,
      },
    }];
    useVideoCoursewareStore.getState().put(fork);
    useNextVersion.getState().markVideo(clone.conversationId);
    useNextVersion.getState().setMode(clone.conversationId, 'generate');
    useConversationStore.setState(state => ({
      conversations: state.conversations.map(item => item.id !== clone.conversationId ? item : {
        ...item,
        messages: item.messages.map(entry => entry.id !== message.id ? entry : {
          ...entry,
          content: {
            ...(entry.content as CoursewareResult),
            title,
            version: 'v1',
            htmlContent: html,
            thumbnail,
            generationPreferences: fork.preferences,
            videoProjectId: fork.id,
          },
        }),
      }),
    }));
    useCoursewareStore.getState().addCourseware({
      ...courseware,
      id: clone.coursewareId,
      title,
      type: '视频互动课件',
      thumbnail,
      htmlContent: html,
      videoProjectId: fork.id,
      author: '我',
      isOwn: true,
      isPublished: false,
      resourceScope: 'personal',
      publishTime: new Date().toLocaleString('sv-SE'),
      views: 0,
      favorites: 0,
      likes: 0,
    });
  }
  return clone;
}
