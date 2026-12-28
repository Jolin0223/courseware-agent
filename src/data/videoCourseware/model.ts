import type { ConversationMessage, GenerationPreferences, RequirementFramework, UploadedAttachment } from '../../types';

export type SegmentKind = 'video' | 'mixed' | 'h5';
export type AssetKind = 'image' | 'audio' | 'video';
export type JobKind = 'plan' | 'assets' | 'video-plan' | 'video' | 'assembly' | 'scene-planning' | 'images' | 'audio' | 'h5' | 'scenes';
export type WorkflowPhase = 'planning' | 'plan' | 'assets-loading' | 'materials-review' | 'video-planning' | 'assets-review' | 'video-loading' | 'assembling' | 'ready' | 'paused' | 'failed' | 'scene-planning' | 'images-loading' | 'audio-loading' | 'h5-loading' | 'scenes-loading';
export type WorkflowStage = 'resource-update' | 'plan' | 'assets' | 'video-plan' | 'production' | 'assembly';
export interface ImageReference { assetId:string; purpose:string; range:string; }
export interface AudioCue { id:string; assetId:string; start:number; trimStart:number; trimEnd:number; mode:'playback'|'reference'; description:string; }
export interface OutlineChapter { id:string; title:string; content:string; sourceContent?:string; segmentIds:string[]; }
export interface VideoSegment { revision?:number; sourceContent?:string; content?:string; chapterId?:string; id:string; chapter:string; title:string; kind:SegmentKind; purpose:string; interaction:string; next:string; seconds:number; dialogue:string; speakerId:string; visual:string; transition:string; }
export interface Speaker { id:string; name:string; role:'narrator'|'character'; voiceName:string; voiceId?:string; voiceLanguage?:string; sample?:string; ipRoleId?: 'bubu' | 'dongdong' | 'pax'; ipStage?: 'preschool' | 'lower' | 'upper'; }
export interface MediaAsset { promptStatus?:string; originAssetId?:string; imageGeneration?:{mode:'image-to-image'|'text-to-image';referenceUrl?:string;referenceName?:string}; id:string; kind:AssetKind; name:string; url?:string; poster?:string; prompt:string; segmentIds:string[]; speakerId?:string; text?:string; emotion?: 'auto' | 'calm' | 'happy' | 'surprised' | 'sad' | 'urgent'; seconds?:number; role?:string; overlay?:{sceneId:string}; audioUse?:'video'|'interaction'; referenceFor?:string; planningOnly?:boolean; revision?:number; videoDependency?:boolean; sourcePrompt?:string; videoInputs?:{firstFrameId?:string;lastFrameId?:string;references:ImageReference[];audioStarts?:number[];audioDescriptions?:string[]}; }
export interface VideoShot {
 id:string; segmentId:string; videoAssetId:string; firstFrameId?:string; lastFrameId?:string;
 references?:ImageReference[]; audioCues?:AudioCue[];
 audioIds:string[]; seconds:number; action:string; ending:string; prompt:string; sourceKey:string;
}
export type WorkflowSnapshot = Pick<VideoProject,'assets'|'segments'|'speakers'|'shots'|'readyAssetIds'|'chapters'|'readySceneIds'|'readyPageIds'>;
export interface SceneVersion { id:string; version:number; snapshot:WorkflowSnapshot; composition:PlaybackSettings; time:string; }
export interface LessonFixture { id:string; title:string; subject:string; grade:string; request:string; attachments:UploadedAttachment[]; framework:RequirementFramework; segments:VideoSegment[]; speakers:Speaker[]; assets:MediaAsset[]; runtime?:string; }
export interface TeacherToolsConfig {
  defaultPosition?: 'bottom-right' | 'bottom-left' | 'top-right';
  defaultExpanded?: boolean;
  defaultSubtitles?: boolean;
  showMenuButton?: boolean;
  showPreviousButton?: boolean;
  showPlayButton?: boolean;
  showNextButton?: boolean;
  showReplayButton?: boolean;
  showSubtitlesToggle?: boolean;
  showNarrationToggle?: boolean;
}
export interface PlaybackSettings { subtitles:boolean; soundEffects:boolean; showSceneNavigation?:boolean; teacherToolsConfig?:TeacherToolsConfig; overlays:Record<string,{offsetY:number;scale:number}>; assetOverrides:Record<string,string>; }
export interface VideoPublicationTarget { id:string;name:string;currentVersion:string;urlLabel:string;resourceScope?:'group'|'school'|'personal';schoolName?:string;subject?:string; }
export interface VideoPublicationStatus { publishTargetId?:string;isCurrentPublished?:boolean;isHistoricalPublished?:boolean;isRemoved?:boolean; }
export interface SceneRevision {
 autoAdopt?:boolean;
 id:string;sceneId:string;baseVersion:number;sourceVersion:number;scope:'scene'|'shared';
 base:WorkflowSnapshot;baseComposition:PlaybackSettings;draft:WorkflowSnapshot;composition:PlaybackSettings;
 status:'draft'|'generating'|'candidate'|'failed'|'stale';startedAt?:number;elapsed?:number;error?:string;
 candidate?:WorkflowSnapshot;candidateComposition?:PlaybackSettings;affectedSceneIds?:string[];videoIds?:string[];metadataOnly?:boolean;sceneAssemblyStarts?:Record<string,number>;
}
export interface SceneGenerationJob { id:string; key:string; status:'queued'|'generating'|'ready'|'failed'|'needs-confirmation'; confirmedAt:number; startedAt?:number; error?:string; }
export interface VideoProject {
 // Playback capabilities belong to the lesson, independently of user preferences.
 hasIndependentSubtitles?:boolean;
 narrationSeparable?:boolean;
 // 'reviewed' is retained for old local drafts; only 'edited' is displayed.
 sceneReviews?:Record<string,{status:'reviewed'|'edited';savedAt:string}>;
 courseDraft?:{messageId?:string;baseVersion:number;snapshot:WorkflowSnapshot;composition:PlaybackSettings;sceneIds:string[];instruction?:string;status:'draft'|'generating'|'failed';startedAt?:number;error?:string};
 sceneVersionHistory?:Record<string,SceneVersion[]>;
 sceneJobs?:Record<string,SceneGenerationJob>;
 id:string; conversationId:string; coursewareId:number; fixtureId:string;
 title:string; request:string; subject:string; grade:string; attachments:UploadedAttachment[];
 framework:RequirementFramework; preferences:GenerationPreferences; videoUse:string; speakers:Speaker[]; segments:VideoSegment[]; assets:MediaAsset[];
 phase:WorkflowPhase; job?:{kind:JobKind; start:number; duration:number; elapsed:number}; readyAssetIds:string[]; error?:string;
 sceneRevisions?:Record<string,SceneRevision>; chapters?:OutlineChapter[]; readySceneIds?:string[]; readyPageIds?:string[]; sceneAssemblyStarts?:Record<string,number>; outlineConfirmed?:boolean;
 shots?:VideoShot[]; approvedPlanKey?:string; approvedMaterialsKey?:string; workflowVersion?:number;
 workflowRuns?:Partial<Record<WorkflowStage,string>>; workflowSnapshots?:Record<string,WorkflowSnapshot>;
 workflowEvents?:Array<{runId:string;stage:WorkflowStage;time:string;order?:number;confirmation:string;sceneCount?:number;status?:'generating'|'completed'|'failed';error?:string}>;
 publishedTargets?:VideoPublicationTarget[]; publishedVersions?:Record<string,VideoPublicationStatus>;
 ipBindings?: Array<{ ipRoleId: 'bubu' | 'dongdong' | 'pax'; stage: 'preschool' | 'lower' | 'upper'; voiceId?: string; voiceName?: string; tempVoice?: boolean }>;
 clonedFrom?:{projectId?:string;coursewareId?:number;title:string;version:number;fromPublished?:boolean};
 submittedEdits?:Array<{baseVersion:number;message:ConversationMessage}>;
 composition:PlaybackSettings; revision:number; pendingEdit?:string; pendingEditAttachments?:UploadedAttachment[]; resultMessages:Array<{sourceMessageId?:string;settingsOnly?:boolean;id:string;html:string;version:number;time:string;order?:number;snapshot?:WorkflowSnapshot;composition?:PlaybackSettings}>;
}
export const segmentLabels:Record<SegmentKind,string>={video:'视频',mixed:'视频＋互动',h5:'互动页面'};
export const defaultPlayback:PlaybackSettings={subtitles:true,soundEffects:true,overlays:{},assetOverrides:{}};
