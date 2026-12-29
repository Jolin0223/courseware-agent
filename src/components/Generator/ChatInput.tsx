import { useOriginalClip } from '../VideoCourseware/upload/useOriginalClip';
import { examplePrompt } from '../VideoCourseware/upload/media';
import { PartnerPicker } from '../NextVersion/PartnerPicker';
import { useReviewDrafts } from '../NextVersion/reviewState';
import { useDialogueStream, interruptDialogue } from '../NextVersion/dialogueStream';
import { HANDOFF, useNextVersion, type ComposerHandoff } from '../NextVersion/state';
import '../NextVersion/nextVersion.css';
import { RESTORE_FAILED_EDIT, type RestoreEditDetail } from '../VideoCourseware/restoreFailedEdit';
import AutoGrowSceneTextarea from './AutoGrowSceneTextarea';
import RevisionHelp from './RevisionHelp';
import React, { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Link,
  Film,
  SendHorizontal,
  Sparkles,
  Square,
  RotateCw,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Paperclip,
  X,
  MessageSquarePlus,
  ListChecks,
  Check,
} from 'lucide-react';
import { useUIStore } from '../../store/uiStore';
import { useConversationStore } from '../../store/conversationStore';
import type { EditMessageDisplay, GenerationPreferences, UploadedAttachment } from '../../types';
import { buildPreviewAnnotationPrompt, type PreviewAnnotationBatch } from '../../types/previewAnnotation';
import HtmlTypeBadge from '../common/HtmlTypeBadge';
import TeachingContentPicker from './TeachingContentPicker';
import TeachingContentPreviewModal from './TeachingContentPreviewModal';
import TeachingContentSummaryCard from './TeachingContentSummaryCard';
import GenerationPreferencePicker from './GenerationPreferencePicker';
import GenerationModeDropdown from './GenerationModeDropdown';
import { useVideoComposer, useVideoCoursewareStore } from '../../store/videoCoursewareStore';
import { VIDEO_EXAMPLE_PROMPT, exampleAttachments } from '../../data/videoCourseware/fixtures';
import { VIDEO_HOMEPAGE_PROMPT_GROUPS } from '../../data/videoCourseware/homepagePrompts';
import '../VideoCourseware/videoCourseware.css';
import { generationModeOptions } from '../../data/augustDemoData';
import { loadVideoCoursewareAccess, useVideoAccess } from '../../utils/videoCoursewareAccess';

interface ChatInputProps {
  welcomeRobotUrl?: string;
  onSend: (
    text: string,
    attachments?: UploadedAttachment[],
    preferences?: GenerationPreferences,
    displayMeta?: EditMessageDisplay,
  ) => void;
  disabled?: boolean;
  isGenerating?: boolean;
  onStop?: () => void;
  centered?: boolean;
  placeholder?: string;
  injectedText?: string;
  injectedTextVersion?: number;
  onTextChange?: (text: string) => void;
  lockedAttachments?: UploadedAttachment[];
  forceHighlight?: boolean;
  annotationBatch?: PreviewAnnotationBatch | null;
  onClearAnnotationBatch?: () => void;
}

const HOMEPAGE_CONTENT_MAX_WIDTH = 1080;
const HOMEPAGE_INPUT_PLACEHOLDER = '例如：用布布讲《甄女》小古文，或用盼盼讲人教版三上第一单元单词（系统自动匹配原文、词表发音与IP）';
const HOMEPAGE_PLACEHOLDER_EXAMPLES = [
  HOMEPAGE_INPUT_PLACEHOLDER,
];
const HOMEPAGE_PLACEHOLDER_LOOP = [
  ...HOMEPAGE_PLACEHOLDER_EXAMPLES,
  HOMEPAGE_PLACEHOLDER_EXAMPLES[0],
];
const HOMEPAGE_PROMPT_GROUPS = [
  [
    '做一个颜色单词卡片点击游戏',
    '做一个看图选词语游戏',
    '生成一个10以内加法选答案的互动课件',
  ],
  [
    '生成字母大小写泡泡消除配对互动游戏',
    '做一个汉字与偏旁部首连线游戏',
    '做一个数字1到10认读游戏',
  ],
  [
    '生成一个形状认识的互动讲解',
    '做一个汉字图片匹配游戏',
    '做一个分数认识的互动讲解',
  ],
  [
    '做一个数学常见形状认识的互动讲解',
    '拼音学习：听音选择正确的声母',
    '生成一个幼儿园动物单词学习翻翻卡',
  ],
];

const TEXTAREA_MAX_HEIGHT = 200;
const MAX_IMAGE_COUNT = 10;
const MAX_DOCUMENT_COUNT = 10;
const MAX_IMAGE_FILE_SIZE_MB = 5;
const MAX_DOCUMENT_FILE_SIZE_MB = 10;
const BYTES_PER_MB = 1024 * 1024;
const SUPPORTED_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif'];
const SUPPORTED_DOCUMENT_EXTENSIONS = ['pdf', 'doc', 'docx', 'md'];

interface TeachingUsageSuggestion {
  label: string;
  text: string;
}

const getTeachingUsageGuidance = (
  attachments: UploadedAttachment[],
  isRevision = false,
): {
  placeholder: string;
  suggestions: TeachingUsageSuggestion[];
} | null => {
  const sourceTypes = new Set(attachments.map(item => item.teachingSource?.type).filter(Boolean));
  const hasQuestions = sourceTypes.has('question-bank');
  const hasWords = sourceTypes.has('word-book');
  const hasCloudPages = sourceTypes.has('cloud-pages');
  const hasClassic = sourceTypes.has('classic-text');
  const typeCount = Number(hasQuestions) + Number(hasWords) + Number(hasCloudPages) + Number(hasClassic);

  if (hasClassic && typeCount === 1) {
    return {
      placeholder: '请说明所选古诗文的教学环节，如逐句精讲、通假字辨析与背诵闯关',
      suggestions: [
        { label: '逐句精讲', text: '按核准原文逐句精讲，突出通假字与重点字词释义' },
        { label: '朗读闯关', text: '先带读核准原文，再围绕字义和句意设计互动闯关' },
      ],
    };
  }

  if (typeCount > 1) {
    if (isRevision) {
      return {
        placeholder: '请说明所选单词与课件页在本次修改中的组合用途，如替换某场景内容或调整版式',
        suggestions: [
          { label: '结合页面与单词修改', text: '结合所选课件页面的版式与所选单词，更新对应互动练习环节' },
          { label: '补充新练习环节', text: '参考所选课件页版式，用所选单词补充一轮听音选词练习' },
        ],
      };
    }
    if (hasQuestions && hasWords && hasCloudPages) {
      return {
        placeholder: '请说明这些内容如何组合，例如：先用课件页讲解单词，再用所选题目做闯关练习',
        suggestions: [
          { label: '讲解后闯关', text: '先用所选课件页讲解单词，再用所选题目做闯关练习' },
          { label: '沿用课件版式', text: '参考所选课件页的版式结构，把这些单词和题目编排成连续关卡' },
        ],
      };
    }
    if (hasQuestions && hasWords) {
      return {
        placeholder: '请说明题目和单词如何组合，例如：先学习单词，再用所选题目做闯关练习',
        suggestions: [
          { label: '先学后练', text: '先学习这些单词，再用所选题目做闯关练习' },
          { label: '单词热身', text: '先用单词认读热身，再进入题目讲评和互动练习' },
        ],
      };
    }
    if (hasQuestions && hasCloudPages) {
      return {
        placeholder: '请说明课件页面与题目如何配合，例如：先讲解所选页面，再用题目做互动练习',
        suggestions: [
          { label: '讲解后练习', text: '先讲解所选课件页面，再用这些题目做互动练习' },
          { label: '参考版式闯关', text: '参考所选课件页的版式结构，把这些题目做成闯关游戏' },
        ],
      };
    }
    return {
      placeholder: '请说明课件页面与单词如何配合，例如：先讲解所选页面，再做听音选词',
      suggestions: [
        { label: '讲解后练习', text: '先使用所选课件页讲解单词，再做听音选词练习' },
        { label: '参考版式拼写', text: '参考所选课件页的版式结构，用这些单词做拼写闯关' },
      ],
    };
  }

  if (hasQuestions) {
    return {
      placeholder: '请说明所选题目用途，如把这些题做成3关闯关练习，答错后展示解析',
      suggestions: [
        { label: '互动练习', text: '把这些题做成互动练习，答题后即时反馈' },
        { label: '闯关游戏', text: '把这些题做成3关闯关游戏，答错后展示解析' },
        { label: '题目讲评', text: '逐题讲评这些题目，先作答再展示答案和解析' },
      ],
    };
  }

  if (hasWords) {
    if (isRevision) {
      return {
        placeholder: '请说明所选单词在本次修改中的用途，如替换练习词汇或新增听音选词环节',
        suggestions: [
          { label: '替换练习单词', text: '将当前互动练习中的单词替换为本次所选单词' },
          { label: '新增听音选词', text: '使用所选单词补充一轮听音选词练习' },
          { label: '新增拼写闯关', text: '使用所选单词补充拼写闯关练习' },
        ],
      };
    }
    return {
      placeholder: '请说明所选单词用途，如用这些单词做听音选词和拼写闯关',
      suggestions: [
        { label: '单词认读', text: '用这些单词做图文认读练习' },
        { label: '听音选词', text: '用这些单词做听音选词练习' },
        { label: '拼写闯关', text: '用这些单词做拼写闯关游戏' },
        { label: '口语练习', text: '用这些单词做跟读和口语练习' },
      ],
    };
  }

  if (hasCloudPages) {
    if (isRevision) {
      return {
        placeholder: '请说明所选课件页在本次修改中的用途，如替换某场景教学内容、参考画面风格或参考版式结构',
        suggestions: [
          { label: '使用教学内容', text: '结合所选课件页面的教学内容修改对应环节' },
          { label: '参考画面风格', text: '参考所选课件页面的画面风格调整视觉表现' },
          { label: '参考版式结构', text: '参考所选课件页面的版式结构优化页面布局' },
        ],
      };
    }
    return {
      placeholder: '请说明所选课件页用途，如提取教学内容、参考画面风格或参考版式结构',
      suggestions: [
        { label: '使用教学内容', text: '使用所选页面的教学内容生成互动练习' },
        { label: '参考画面风格', text: '参考所选页面的画面风格生成新课件' },
        { label: '参考版式结构', text: '参考所选页面的版式结构生成新课件' },
      ],
    };
  }

  return null;
};

const HOVER_CSS = `
  .ci-icon-btn:hover { color: var(--agent-primary-text) !important; background: var(--agent-soft) !important; }
`;

import toast from '../../utils/toast';

interface AttachedFile {
  id: string;
  type: 'image' | 'document';
  name: string;
  url?: string;
  loading?: boolean;
}

const APPLIED_DEMAND_LABEL = '你的需求';

const parseAppliedInspirationDraft = (value: string) => {
  const match = value.match(/^(?:教学内容|你的需求)：([\s\S]*?)\n\n<已套用玩法>\n([\s\S]*?)\n<\/已套用玩法>$/);
  if (!match) return null;
  const body = match[2];
  const pick = (label: string) => body.match(new RegExp(`${label}：([^\\n]+)`))?.[1]?.trim() || '';
  const section = (label: string, nextLabel: string) => {
    const result = body.match(new RegExp(`${label}：\\n([\\s\\S]*?)\\n\\n${nextLabel}：`));
    return result?.[1]?.trim() || '';
  };
  const prompt = body.match(/玩法要求：\n([\s\S]*?)\n\n(?:本次生成要求|生成要求)：/)?.[1]?.trim() || '';
  return {
    demand: match[1].trim(),
    playwayName: pick('玩法名称'),
    playwayType: pick('玩法类型'),
    ageRange: pick('适用年龄'),
    suitableFor: pick('适合内容'),
    flow: section('课堂互动流程', '玩法改编建议'),
    adaptation: section('玩法改编建议', '玩法要求'),
    prompt,
  };
};

const buildAppliedInspirationDraft = (
  currentText: string,
  nextDemand: string,
) => currentText.replace(
  /^(?:教学内容|你的需求)：[\s\S]*?\n\n<已套用玩法>/,
  `${APPLIED_DEMAND_LABEL}：${nextDemand}\n\n<已套用玩法>`,
);

const formatDraftFlow = (flow: string) => flow
  .split('\n')
  .map(item => item.replace(/^\d+\.\s*/, '').trim())
  .filter(Boolean)
  .join(' → ');

const formatAppliedPlaywayMeta = (playwayType: string, ageRange: string) => (
  [playwayType, ageRange].filter(Boolean).join(' · ')
);

const renderInlineMarkdown = (value: string) => {
  const parts = value.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} style={styles.markdownInlineCode}>{part.slice(1, -1)}</code>;
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
};

const renderInlineLines = (value: string) => value.split('\n').map((line, index, lines) => (
  <React.Fragment key={`${line}-${index}`}>
    {renderInlineMarkdown(line)}
    {index < lines.length - 1 && <br />}
  </React.Fragment>
));

const isTableSeparator = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);

const parseTableCells = (line: string) => line
  .replace(/^\s*\|/, '')
  .replace(/\|\s*$/, '')
  .split('|')
  .map(cell => cell.trim());

const isMarkdownBlockStart = (line: string, nextLine = '') => {
  const trimmed = line.trim();
  return (
    trimmed === ''
    || trimmed.startsWith('```')
    || /^#{1,4}\s+/.test(trimmed)
    || /^>\s?/.test(trimmed)
    || /^[-*]\s+/.test(trimmed)
    || /^\d+\.\s+/.test(trimmed)
    || /^-{3,}$/.test(trimmed)
    || (trimmed.includes('|') && isTableSeparator(nextLine))
  );
};

const renderMarkdownHeading = (level: number, content: string, key: string) => {
  if (level === 1) return <h1 key={key} style={styles.markdownH1}>{renderInlineMarkdown(content)}</h1>;
  if (level === 2) return <h2 key={key} style={styles.markdownH2}>{renderInlineMarkdown(content)}</h2>;
  if (level === 3) return <h3 key={key} style={styles.markdownH3}>{renderInlineMarkdown(content)}</h3>;
  return <h4 key={key} style={styles.markdownH4}>{renderInlineMarkdown(content)}</h4>;
};

const MarkdownPromptPreview = ({ text }: { text: string }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre key={`code-${index}`} style={styles.markdownCodeBlock}>
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    if (/^#{1,4}\s+/.test(trimmed)) {
      const level = Math.min(trimmed.match(/^#+/)?.[0].length || 2, 4);
      const content = trimmed.replace(/^#{1,4}\s+/, '');
      blocks.push(renderMarkdownHeading(level, content, `heading-${index}`));
      index += 1;
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${index}`} style={styles.markdownHr} />);
      index += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      blocks.push(
        <blockquote key={`quote-${index}`} style={styles.markdownQuote}>
          {renderInlineLines(quoteLines.join('\n'))}
        </blockquote>,
      );
      continue;
    }

    if (trimmed.includes('|') && isTableSeparator(lines[index + 1] || '')) {
      const headerCells = parseTableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(parseTableCells(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={`table-${index}`} style={styles.markdownTableWrap}>
          <table style={styles.markdownTable}>
            <thead>
              <tr>
                {headerCells.map((cell, cellIndex) => (
                  <th key={`${cell}-${cellIndex}`} style={styles.markdownTh}>{renderInlineMarkdown(cell)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`row-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={`${cell}-${cellIndex}`} style={styles.markdownTd}>{renderInlineMarkdown(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const listItems: string[] = [];
      const itemPattern = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
      while (index < lines.length && itemPattern.test(lines[index])) {
        listItems.push(lines[index].replace(itemPattern, '').trim());
        index += 1;
      }
      blocks.push(
        ordered ? (
          <ol key={`list-${index}`} style={styles.markdownList}>
            {listItems.map((item, itemIndex) => (
              <li key={`${item}-${itemIndex}`} style={styles.markdownListItem}>{renderInlineMarkdown(item)}</li>
            ))}
          </ol>
        ) : (
          <ul key={`list-${index}`} style={styles.markdownList}>
            {listItems.map((item, itemIndex) => (
              <li key={`${item}-${itemIndex}`} style={styles.markdownListItem}>{renderInlineMarkdown(item)}</li>
            ))}
          </ul>
        ),
      );
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length && !isMarkdownBlockStart(lines[index], lines[index + 1] || '')) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    if (paragraphLines.length === 0) {
      paragraphLines.push(line);
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`} style={styles.markdownParagraph}>
        {renderInlineLines(paragraphLines.join('\n'))}
      </p>,
    );
  }

  return <div style={styles.markdownPreviewText}>{blocks}</div>;
};

const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  welcomeRobotUrl,
  disabled,
  isGenerating,
  onStop,
  centered,
  placeholder = '在这里输入你的修改意见，AI会进行修复和优化',
  injectedText,
  injectedTextVersion,
  onTextChange,
  lockedAttachments = [],
  forceHighlight = false,
  annotationBatch = null,
  onClearAnnotationBatch,
}) => {
  const { format, setFormat, exampleRequested } = useVideoComposer();
  const appMode = useUIStore((s) => s.appMode);
  const linkedCoursewareCount = useUIStore((s) => s.linkedCoursewareCount);
  const setLinkedCoursewareCount = useUIStore((s) => s.setLinkedCoursewareCount);
  const isEmbedded = appMode === 'embedded';
  const [text, setText] = useState('');
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [teachingAttachments, setTeachingAttachments] = useState<UploadedAttachment[]>([]);
  const [previewTeachingAttachmentId, setPreviewTeachingAttachmentId] = useState<string | null>(null);
  const [editingTeachingAttachment, setEditingTeachingAttachment] = useState<UploadedAttachment | null>(null);
  const [generationPreferences, setGenerationPreferences] = useState<GenerationPreferences>({
    visualStyleMode: 'smart',
    voiceMode: 'smart',
    voiceLanguage: '英语-英音',
    generationModeId: 'smart',
    htmlModelId: 'gemini-3.1-pro',
    imageModelId: 'jimeng-5.0',
  });
  const [hoveredFileId, setHoveredFileId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<AttachedFile | null>(null);
  const previewDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!previewImage?.url) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    previewDialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => { if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [previewImage]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [isDraftPromptOpen, setIsDraftPromptOpen] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [placeholderAnimating, setPlaceholderAnimating] = useState(true);
  const [homepagePromptGroupIndex, setHomepagePromptGroupIndex] = useState(0);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [sceneEdits, setSceneEdits] = useState<Record<string, string>>({});
  const sceneEditListRef = useRef<HTMLDivElement>(null);
  const pendingSceneFocusRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const sceneId = pendingSceneFocusRef.current;
    const list = sceneEditListRef.current;
    if (!sceneId || !list) return;
    pendingSceneFocusRef.current = null;
    const row = Array.from(list.children).find(child => child.getAttribute('data-scene-edit') === sceneId) as HTMLElement | undefined;
    if (!row) return;
    // Move only the edit list, preserving the scene picker and conversation position.
    list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    row.querySelector('textarea')?.focus({ preventScroll: true });
  }, [sceneEdits]);
  const [sceneEditImages, setSceneEditImages] = useState<Record<string, AttachedFile[]>>({});
  const isMacPlatform = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const sendShortcutLabel = `↵ 发送 / ${isMacPlatform ? '⌘↵' : 'Ctrl+↵'} 换行`;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const sceneImageInputRef = useRef<HTMLInputElement>(null);
  const sceneImageTargetRef = useRef<string | null>(null);
  const dragFileIdRef = useRef<string | null>(null);

  const [stopTooltip, setStopTooltip] = useState(false);
  const isInputHighlighted = isFocused || forceHighlight;

  const { status: videoAccessStatus } = useVideoAccess();
  const videoAccess = videoAccessStatus === 'allowed';
  useEffect(() => { void loadVideoCoursewareAccess(); }, []);
  // Preserve a selected video draft while entitlement is unresolved; never silently send it as H5.
  const awaitingVideoAccess = format === 'video' && (videoAccessStatus === 'loading' || videoAccessStatus === 'error');
  const effectiveFormat = videoAccess ? format : 'h5';
  const imageFiles = attachedFiles.filter(file => file.type === 'image');
  const documentFiles = attachedFiles.filter(file => file.type === 'document');
  const appliedInspirationDraft = parseAppliedInspirationDraft(text);
  const draftPromptPreview = appliedInspirationDraft
    ? appliedInspirationDraft.prompt
    : '';
  const currentConversationId = useConversationStore(s => s.activeConversationId);
  const dialogueStreaming = useDialogueStream(s=>Boolean(currentConversationId && s.active[currentConversationId]));
  const currentVideo = useVideoCoursewareStore(s => centered ? undefined : Object.values(s.projects).find(p => p.conversationId === currentConversationId));
  const modeKey = currentConversationId || 'new';
  const interactionMode = useNextVersion(s => s.modes[modeKey] || 'generate');
  const isDiscussionChat = useNextVersion(s => Boolean(currentConversationId && s.videoChats[currentConversationId]));
  const supportsDiscussion = videoAccess && (centered ? effectiveFormat === 'video' : Boolean(currentVideo || isDiscussionChat));
  const selectedPartner = useNextVersion(s=>s.partners[modeKey]);
  const discussing = supportsDiscussion && interactionMode === 'discuss';
  const canUploadVideo = supportsDiscussion && !discussing && !currentVideo && !disabled && !dialogueStreaming;
  const { clip, checking: checkingClip, choose: chooseClip, reset: resetClip, fillExample, card: clipCard } = useOriginalClip(canUploadVideo);
  const videoDraft = !!clip || checkingClip;
  const exampleLoaded = useRef(false);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (!centered || !canUploadVideo || exampleLoaded.current || query.get('demoEntry') !== 'video-upload' || query.get('sample') !== '1') return;
    exampleLoaded.current = true;
    fillExample();
    setText(examplePrompt);
    onTextChange?.(examplePrompt);
  }, [canUploadVideo, centered, fillExample, onTextChange]);
  useEffect(()=>{
    if(!currentConversationId || centered)return;
    const sceneIds=Object.keys(sceneEdits).filter(id=>sceneEdits[id]?.trim() || sceneEditImages[id]?.length);
    const hasRevisionDraft=Boolean((!discussing && text.trim())||attachedFiles.length||teachingAttachments.length||sceneIds.length||annotationBatch?.annotations.length);
    useReviewDrafts.setState(s=>({drafts:{...s.drafts,[currentConversationId]:{hasContent:hasRevisionDraft,sceneIds}}}));
    return ()=>useReviewDrafts.setState(s=>{const drafts={...s.drafts};delete drafts[currentConversationId];return {drafts};});
  },[currentConversationId,centered,discussing,text,sceneEdits,sceneEditImages,attachedFiles,teachingAttachments,annotationBatch]);
  useEffect(() => {
    function receive(event: Event) {
      const d = (event as CustomEvent<ComposerHandoff>).detail;
      if (d.conversationId !== currentConversationId || disabled) return;
      if (d.projectId && (currentVideo?.id !== d.projectId || currentVideo.revision !== d.baseVersion)) { toast('课件版本已更新，请基于新版重新确认'); return; }
      const nonEmptyScenes = Object.keys(sceneEdits).some(id => sceneEdits[id]?.trim() || sceneEditImages[id]?.length);
      const hasInputDraft = Boolean(text.trim() || attachedFiles.length || teachingAttachments.length || nonEmptyScenes || annotationBatch?.annotations.length);
      if (d.send && hasInputDraft) {
        if (!currentVideo) toast('输入框还有未发送内容，请先发送或清空');
        else if (d.source === 'dialogue') toast('输入框还有未发送修改草稿，请先处理，或点击「带入输入框编辑」合并后再发送');
        else toast('输入框还有草稿，请先发送，或选择填入场景修改合并编辑');
        return;
      }
      if(d.source==='dialogue' && !d.send && !currentVideo && text.trim() && !text.includes(d.text || '')){
        toast('输入框还有未发送内容，请先发送或清空，再带入教学方案');return;
      }
      if(!d.keepDiscussion)useNextVersion.getState().setMode(modeKey, 'generate');
      if (d.send && !currentVideo) {
        if (!d.text?.trim()) return;
        onSend(d.text, d.attachments || [], {...generationPreferences,contentFormat:'video',interactionMode:'generate'});
      } else if (d.send && currentVideo) {
        const attachments: UploadedAttachment[] = [...(d.attachments || [])];
        const entries = currentVideo.segments.flatMap((scene, index) => {
          const instruction = d.edits?.[scene.id];
          if (!instruction) return [];
          const images = (d.sceneImages?.[scene.id] || []).map(image => ({
            ...image, id:`scene-reference-${scene.id}-${image.id}`, sourceTitle:`场景「${scene.title}」问题截图`,
          }));
          attachments.push(...images);
          return [{sceneId:scene.id, sceneNumber:index+1, sceneTitle:scene.title, instruction, attachmentIds:images.map(image => image.id)}];
        });
        const summaryPrefix = d.source === 'dialogue'
          ? '请按以下确认内容修改，未列出的场景保持不变：\n'
          : '请按以下审查建议修改，未列出的场景保持不变：\n';
        const bodyLines = [
          ...entries.map(e=>`场景「${e.sceneTitle}」：${e.instruction}`),
          ...(d.text?.trim() ? [`整课补充要求：${d.text.trim()}`] : []),
        ];
        if (!bodyLines.length) return;
        onSend(summaryPrefix+bodyLines.join('\n'), attachments, {contentFormat:'video',interactionMode:'generate'}, {sceneEdits:entries.length?entries:undefined,sceneEditCount:entries.length||undefined,sceneEditIds:entries.length?entries.map(e=>e.sceneId):undefined,sceneEditRequests:d.edits});
      } else {
        if (d.text) { const next = text.includes(d.text) ? text : [text,d.text].filter(Boolean).join('\n\n'); setText(next); onTextChange?.(next); }
        if (d.sceneImages) {
          const merged = {...sceneEditImages};
          for (const [sceneId, images] of Object.entries(d.sceneImages)) {
            const previous = merged[sceneId] || [];
            const incoming = images.filter(image => !previous.some(file => file.id === image.id));
            if (previous.length + incoming.length > 3) {
              toast('每个场景最多 3 张图，请减少勾选项或移除已有参考图'); return;
            }
            merged[sceneId] = [...previous, ...incoming];
          }
          setSceneEditImages(merged);
        }
        if (d.edits) { setSceneEdits(prev=>{const next={...prev};Object.entries(d.edits!).forEach(([id,v])=>{next[id]=prev[id]?.includes(v)?prev[id]:[prev[id],v].filter(Boolean).join('\n');});return next;});setScenePickerOpen(true); }
        if (d.attachments) {
          setTeachingAttachments(prev=>Array.from(new Map([...prev,...d.attachments!.filter(a=>a.teachingSource)].map(a=>[a.id,a])).values()));
          setAttachedFiles(prev=>Array.from(new Map([...prev,...d.attachments!.filter(a=>a.type==='image'||a.type==='document').map(a=>({id:a.id,type:a.type as 'image'|'document',name:a.name,url:a.url}))].map(a=>[a.id,a])).values()));
        }
        requestAnimationFrame(()=>{
          const sceneIndex=currentVideo?.segments.findIndex(scene=>Boolean(d.edits?.[scene.id])) ?? -1;
          const field=sceneIndex>=0 ? document.querySelector<HTMLTextAreaElement>('textarea[aria-label="场景'+(sceneIndex+1)+'修改意见"]') : textareaRef.current;
          field?.scrollIntoView({behavior:'smooth',block:'center'});
          field?.focus();
        });
      }
      if(d.keepDiscussion)useNextVersion.getState().setMode(modeKey, 'discuss');
      d.accepted = true;
    }
    window.addEventListener(HANDOFF,receive); return ()=>window.removeEventListener(HANDOFF,receive);
  },[currentConversationId,currentVideo,disabled,discussing,text,attachedFiles,teachingAttachments,sceneEdits,sceneEditImages,annotationBatch,modeKey,generationPreferences,onSend,onTextChange]);
  useEffect(() => {
    function restore(event:Event) {
      const detail=(event as CustomEvent<RestoreEditDetail>).detail;
      if(!currentVideo||detail.projectId!==currentVideo.id||centered)return;
      if(text.trim()||attachedFiles.length||teachingAttachments.length||Object.keys(sceneEdits).length||annotationBatch?.annotations.length){
        toast('输入框里还有未发送的修改，请先处理这些内容，再带回原修改');return;
      }
      const message=detail.message,edits=message.sceneEdits||[];
      const sceneAttachmentIds=new Set(edits.flatMap(e=>e.attachmentIds));
      setText(edits.length?message.displayText||'':message.text);
      onTextChange?.(edits.length?message.displayText||'':message.text);
      setSceneEdits(Object.fromEntries(edits.map(e=>[e.sceneId,e.instruction])));
      setSceneEditImages(Object.fromEntries(edits.map(e=>[e.sceneId,(message.attachments||[]).filter(a=>e.attachmentIds.includes(a.id)).map(a=>({id:a.id.replace(`scene-reference-${e.sceneId}-`,''),type:'image' as const,name:a.name,url:a.url}))])));
      const generalAttachments=(message.attachments||[]).filter(a=>!sceneAttachmentIds.has(a.id));
      setAttachedFiles(generalAttachments.filter(a=>a.type==='image'||a.type==='document').map(a=>({id:a.id,type:a.type as 'image'|'document',name:a.name,url:a.url})));
      setTeachingAttachments(generalAttachments.filter(a=>a.type!=='image'&&a.type!=='document'));
      if(message.generationPreferences)setGenerationPreferences(message.generationPreferences);
      setScenePickerOpen(edits.length>0);
      detail.accepted=true;
      requestAnimationFrame(()=>{textareaRef.current?.scrollIntoView({behavior:'smooth',block:'center'});textareaRef.current?.focus({preventScroll:true});});
    }
    window.addEventListener(RESTORE_FAILED_EDIT,restore);
    return ()=>window.removeEventListener(RESTORE_FAILED_EDIT,restore);
  },[currentVideo,centered,text,attachedFiles,teachingAttachments,sceneEdits,annotationBatch,onTextChange]);
  const selectedSceneIds = currentVideo?.segments.filter(scene => Object.hasOwn(sceneEdits, scene.id)).map(scene => scene.id) || [];
  const hasSceneEditContent = selectedSceneIds.some(id => sceneEdits[id]?.trim() || sceneEditImages[id]?.length);
  const submittedSceneIds = (discussing ? [] : selectedSceneIds).filter(id => sceneEdits[id]?.trim() || sceneEditImages[id]?.length);
  const canSend = !checkingClip && (!clip || (canUploadVideo && !!text.trim())) && (text.trim().length > 0 || attachedFiles.some(f => !f.loading) || teachingAttachments.length > 0 || lockedAttachments.length > 0 || (!discussing && Boolean(annotationBatch?.annotations.length)) || (!discussing && hasSceneEditContent)) && !disabled && !dialogueStreaming && !awaitingVideoAccess && !selectedSceneIds.some(id => sceneEditImages[id]?.some(image => image.loading));
  const homepagePromptChips = effectiveFormat === 'video'
    ? VIDEO_HOMEPAGE_PROMPT_GROUPS[homepagePromptGroupIndex % VIDEO_HOMEPAGE_PROMPT_GROUPS.length]
    : HOMEPAGE_PROMPT_GROUPS[homepagePromptGroupIndex % HOMEPAGE_PROMPT_GROUPS.length].map(prompt => ({ label: prompt, prompt }));
  const shouldShowHomepageExamples = false;
  const shouldShowHomepagePromptChips = Boolean(
    centered && !videoDraft
    && lockedAttachments.length === 0
    && teachingAttachments.length === 0
    && !appliedInspirationDraft
  );
  const teachingUsageGuidance = getTeachingUsageGuidance(teachingAttachments, !centered);
  const previewTeachingAttachment = teachingAttachments.find(item => item.id === previewTeachingAttachmentId) || null;
  const hasMaterialContext = Boolean(clip || teachingUsageGuidance || imageFiles.length > 0 || documentFiles.length > 0);

  const materialUsagePlaceholder = (() => {
    if (clip) return '请描述视频内容和播完后的互动。例如：视频里三个小朋友在聊天，播完请学生选出图图说过的话。';
    if (discussing && !currentVideo && selectedPartner==='classic') return '想讲哪篇古诗文？告诉我篇名、年级或这节课的重点。';
    if (discussing) return '聊聊课件想法，或询问当前课件的内容';
    if (teachingUsageGuidance) return teachingUsageGuidance.placeholder;
    if (imageFiles.length > 0 && documentFiles.length > 0) {
      return '请分别说明图片和文档的用途，例如：图片作为角色素材，文档用于提取题目内容';
    }
    if (imageFiles.length > 0) {
      return '请描述这些图片要怎么用于互动课件，例如：作为背景、角色、道具、题目素材或参考风格';
    }
    if (documentFiles.length > 0) {
      return '请描述文档要怎么使用，例如：提取题目、作为知识内容、生成脚本或参考结构';
    }
    if (annotationBatch?.annotations.length || selectedSceneIds.length > 0) return '可直接描述整体或指定场景的修改，也可以只发送以上分场意见';
    if (centered && effectiveFormat === 'video') return '请告诉我：给哪个年级、学习什么、用什么故事或情境，以及希望学生怎样互动。\n例如：给一年级做雨字头识字课，跟悟空搬开洞口石头、找到雨字线索，再点字听读、看天气图，完成字形和字义闯关。';
    return placeholder;
  })();

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT)}px`;
    el.style.overflowY = el.scrollHeight > TEXTAREA_MAX_HEIGHT ? 'auto' : 'hidden';
  }, []);

  useEffect(() => {
    resizeTextarea();
  }, [text, resizeTextarea]);

  useEffect(() => {
    if (!shouldShowHomepageExamples) {
      setPlaceholderAnimating(false);
      setPlaceholderIndex(0);
      return;
    }
    setPlaceholderAnimating(true);
    const timer = window.setInterval(() => {
      setPlaceholderIndex(prev => prev + 1);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [shouldShowHomepageExamples]);

  useEffect(() => {
    if (!shouldShowHomepageExamples || placeholderIndex !== HOMEPAGE_PLACEHOLDER_EXAMPLES.length) return;

    const resetTimer = window.setTimeout(() => {
      setPlaceholderAnimating(false);
      setPlaceholderIndex(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setPlaceholderAnimating(true));
      });
    }, 380);

    return () => window.clearTimeout(resetTimer);
  }, [placeholderIndex, shouldShowHomepageExamples]);

  useEffect(() => {
    if (injectedTextVersion === undefined || injectedText === undefined) return;
    setText(injectedText);
    onTextChange?.(injectedText);
    requestAnimationFrame(() => {
      resizeTextarea();
      textareaRef.current?.focus();
    });
  }, [injectedText, injectedTextVersion, onTextChange, resizeTextarea]);

  const handleSend = useCallback(() => {
    if (awaitingVideoAccess || useDialogueStream.getState().active[useConversationStore.getState().activeConversationId || '']) return;
    if (selectedSceneIds.some(id => sceneEditImages[id]?.some(image => image.loading))) return;
    const trimmed = text.trim();
    if (checkingClip || (clip && !canUploadVideo)) return;
    if (clip && !trimmed) { toast('请描述视频内容和播完后的互动'); textareaRef.current?.focus(); return; }
    const readyFiles = attachedFiles.filter(f => !f.loading);
    const annotationAttachments: UploadedAttachment[] = annotationBatch?.annotations
      .filter(annotation => Boolean(annotation.screenshotDataUrl))
      .map(annotation => ({
        id: `annotation-${annotationBatch.coursewareId}-${annotationBatch.version}-${annotation.id}`,
        type: 'image' as const,
        name: `${annotationBatch.coursewareTitle}-${annotationBatch.versionLabel}-标注${annotation.id}.jpg`,
        url: annotation.screenshotDataUrl,
        sourceTitle: `页面标注 ${annotation.id}：${annotation.text}`,
      })) || [];
    const readyAttachments: UploadedAttachment[] = [
      ...(clip ? [clip] : []),
      ...lockedAttachments,
      ...readyFiles.map(({ id, type, name, url }) => ({ id, type, name, url, ...(currentVideo ? {sourceTitle:'本次修改参考材料（用途以修改意见为准）'} : {}) })),
      ...teachingAttachments,
      ...annotationAttachments,
      ...((currentVideo?.segments || []).filter(scene => submittedSceneIds.includes(scene.id)).flatMap(scene => (sceneEditImages[scene.id] || []).filter(file => file.url && !file.loading).map(file => ({
        id: `scene-reference-${scene.id}-${file.id}`,
        type: 'image' as const,
        name: file.name,
        url: file.url,
        sourceTitle: `场景「${scene.title}」修改参考图`,
      })))),
    ];
    const annotationPrompt = !discussing && annotationBatch?.annotations.length
      ? buildPreviewAnnotationPrompt(annotationBatch)
      : '';
    const sceneEditLines = currentVideo?.segments
      .filter(scene => submittedSceneIds.includes(scene.id) && (sceneEdits[scene.id]?.trim() || sceneEditImages[scene.id]?.length))
      .map((scene, index) => {
        const refs = sceneEditImages[scene.id]?.map(file => file.name).join('、');
        return `${index + 1}. 场景「${scene.title}」：${sceneEdits[scene.id]?.trim() || '请结合参考图片调整本场'}${refs ? `（参考图片：${refs}）` : ''}`;
      }) || [];
    const sceneEditPrompt = sceneEditLines.length
      ? [trimmed || readyFiles.length || teachingAttachments.length ? '以下为按场景填写的修改意见；下方直接描述的修改及所附教学内容/附件，请按其明确指向的场景或整体范围处理：' : '请按以下清单分别修改场景，未列出的场景保持不变：', ...sceneEditLines].join('\n')
      : '';
    const teachingContextLines = currentVideo && !discussing && teachingAttachments.length
      ? teachingAttachments.map(item => {
          const src = item.teachingSource;
          if (!src) return '';
          if (src.type === 'cloud-pages') return `参考云盘课件「${src.name}」（${src.summary}）`;
          if (src.type === 'word-book') return `参考双语词书「${src.name}」（${src.items?.join('、') || src.summary}）`;
          if (src.type === 'classic-text') return `参考博文古诗文「${src.name}」（${src.summary}）`;
          return `参考教学内容「${src.name}」`;
        }).filter(Boolean)
      : [];
    if (!discussing && !centered && teachingAttachments.length > 0 && !trimmed && !sceneEditLines.length && !annotationPrompt) {
      toast(currentVideo ? '请说明所选教学内容在本次修改中的用途或目标场景' : '请说明所选教学内容在本次修改中的用途');
      textareaRef.current?.focus();
      return;
    }
    if (!discussing && centered && teachingAttachments.length > 0 && !trimmed) {
      const hasCloudPages = teachingAttachments.some(item => item.teachingSource?.type === 'cloud-pages');
      const hasClassicText = teachingAttachments.some(item => item.teachingSource?.type === 'classic-text');
      if (effectiveFormat === 'video') {
        toast('请说明所选教学内容的用途或课件要求');
        textareaRef.current?.focus();
        return;
      }
      if (!hasCloudPages && !hasClassicText) {
        toast('请说明所选单词的教学用途或练习形式');
        textareaRef.current?.focus();
        return;
      }
    }
    const requestText = [
      annotationPrompt,
      sceneEditPrompt,
      trimmed ? (annotationPrompt || sceneEditPrompt ? `直接描述的修改要求：${trimmed}` : trimmed) : '',
      teachingContextLines.length ? `本次修改关联教学内容：${teachingContextLines.join('；')}` : '',
    ].filter(Boolean).join('\n\n');
    if ((!requestText && readyAttachments.length === 0) || disabled) return;
    onSend(
      requestText,
      readyAttachments,
      (currentVideo || isDiscussionChat || (centered && effectiveFormat === 'video')) ? { interactionMode: discussing ? 'discuss' : 'generate', generationModeId: generationPreferences.generationModeId, visualStyleMode: 'smart', voiceMode: 'smart', contentFormat: 'video' } : { ...generationPreferences, contentFormat: centered ? effectiveFormat : 'h5' },
      annotationPrompt || sceneEditLines.length || teachingContextLines.length
        ? {
            displayText: trimmed || undefined,
            sceneEdits: sceneEditLines.length ? (currentVideo?.segments || []).flatMap((scene, index) => submittedSceneIds.includes(scene.id) ? [{
              sceneId: scene.id,
              sceneNumber: index + 1,
              sceneTitle: scene.title,
              instruction: sceneEdits[scene.id]?.trim() || '请结合参考图片调整本场',
              attachmentIds: (sceneEditImages[scene.id] || []).filter(file => file.url && !file.loading).map(file => `scene-reference-${scene.id}-${file.id}`),
            }] : []) : undefined,
            annotationCount: annotationBatch?.annotations.length || undefined,
            sceneEditCount: sceneEditLines.length || undefined,
            sceneEditIds: sceneEditLines.length ? submittedSceneIds : undefined,
            sceneEditRequests: sceneEditLines.length ? Object.fromEntries(submittedSceneIds.map(id => [id, sceneEdits[id]?.trim() || ''])) : undefined,
            sceneEditReferences: sceneEditLines.length ? Object.fromEntries(submittedSceneIds.map(id => [id, (sceneEditImages[id] || []).map(file => file.name)])) : undefined,
          }
        : undefined,
    );
    if (clip) resetClip(true);
    if (annotationPrompt) onClearAnnotationBatch?.();
    setText('');
    onTextChange?.('');
    setAttachedFiles([]);
    setTeachingAttachments([]);
    if (!discussing) {setSceneEdits({}); setSceneEditImages({}); setScenePickerOpen(false);}
    setGenerationPreferences({
      visualStyleMode: 'smart',
      visualStyleEnhancementIds: undefined,
      voiceMode: 'smart',
      voiceLanguage: '英语-英音',
      generationModeId: 'smart',
      htmlModelId: 'gemini-3.1-pro',
      imageModelId: 'jimeng-5.0',
    });
  }, [clip, checkingClip, canUploadVideo, resetClip, centered, discussing, isDiscussionChat, awaitingVideoAccess, text, attachedFiles, teachingAttachments, lockedAttachments, annotationBatch, sceneEdits, sceneEditImages, selectedSceneIds, submittedSceneIds, currentVideo, generationPreferences, effectiveFormat, disabled, onSend, onTextChange, onClearAnnotationBatch]);

  const applyHomepagePromptChip = useCallback((prompt: string, demoFixture?: 'wukong') => {
    const example = demoFixture === 'wukong' || prompt === VIDEO_EXAMPLE_PROMPT;
    setText(prompt);
    onTextChange?.(prompt);
    if (example) {
      setAttachedFiles(previous=>[...previous.filter(a=>!a.id.startsWith('video-example-page-')),...exampleAttachments.map(a=>({id:a.id,type:'image' as const,name:a.name,url:a.url}))]);
      setGenerationPreferences(previous => ({ ...previous, voiceLanguage: '中文' }));
    } else {
      setAttachedFiles(previous => previous.filter(file => !file.id.startsWith('video-example-page-')));
      if (effectiveFormat === 'video') {
        setGenerationPreferences(previous => ({ ...previous, voiceLanguage: /英语|英文/i.test(prompt) ? '英语-英音' : '中文' }));
      }
    }
    window.requestAnimationFrame(() => {
      resizeTextarea();
      textareaRef.current?.focus();
    });
  }, [effectiveFormat, onTextChange, resizeTextarea]);

  useEffect(() => {
    if (centered && exampleRequested > 0) {
      const frame = requestAnimationFrame(() => {
        applyHomepagePromptChip(VIDEO_EXAMPLE_PROMPT);
        useVideoComposer.getState().consumeExample();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [centered, exampleRequested, applyHomepagePromptChip]);

  const updateTeachingAttachment = useCallback((nextAttachment: UploadedAttachment) => {
    setTeachingAttachments(previous => previous.map(item => item.id === nextAttachment.id ? nextAttachment : item));
  }, []);

  const removeTeachingAttachment = useCallback((attachmentId: string) => {
    setTeachingAttachments(previous => previous.filter(item => item.id !== attachmentId));
    setPreviewTeachingAttachmentId(previous => previous === attachmentId ? null : previous);
    setEditingTeachingAttachment(previous => previous?.id === attachmentId ? null : previous);
  }, []);

  const switchHomepagePromptGroup = useCallback(() => {
    setHomepagePromptGroupIndex(prev => (prev + 1) % (effectiveFormat === 'video' ? VIDEO_HOMEPAGE_PROMPT_GROUPS.length : HOMEPAGE_PROMPT_GROUPS.length));
  }, [effectiveFormat]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.shiftKey) return;

    if (e.metaKey || e.ctrlKey) {
      e.preventDefault();
      const textarea = e.currentTarget;
      const selectionStart = textarea.selectionStart ?? textarea.value.length;
      const selectionEnd = textarea.selectionEnd ?? selectionStart;
      const nextValue = `${textarea.value.slice(0, selectionStart)}\n${textarea.value.slice(selectionEnd)}`;
      const nextText = appliedInspirationDraft
        ? buildAppliedInspirationDraft(text, nextValue)
        : nextValue;

      setText(nextText);
      onTextChange?.(nextText);
      window.requestAnimationFrame(() => {
        textareaRef.current?.setSelectionRange(selectionStart + 1, selectionStart + 1);
        resizeTextarea();
      });
      return;
    }

    e.preventDefault();
    handleSendWithFiles();
  };

  const handleImageUpload = () => {
    imageInputRef.current?.click();
  };

  const handleSceneImageUpload = (sceneId: string) => {
    sceneImageTargetRef.current = sceneId;
    sceneImageInputRef.current?.click();
  };

  const addSceneImages = (sceneId: string, files: File[]) => {
    if (disabled) return;
    const slots = Math.max(0, 3 - (sceneEditImages[sceneId]?.length || 0));
    const valid = files.filter(file => {
      if (!isSupportedImage(file)) { toast('本场图片仅支持 PNG、JPG、JPEG 和 GIF 格式'); return false; }
      if (file.size > MAX_IMAGE_FILE_SIZE_MB * BYTES_PER_MB) { toast(`图片大小不能超过 ${MAX_IMAGE_FILE_SIZE_MB}MB`); return false; }
      return true;
    });
    if (valid.length > slots) toast('每场最多添加 3 张图片，请先移除不需要的图片');
    const incoming = valid.slice(0, slots).map(file => ({file, id: crypto.randomUUID()}));
    setSceneEditImages(previous => ({...previous, [sceneId]: [...previous[sceneId] || [], ...incoming.map(({file,id}) => ({id,type:'image' as const,name:file.name || '粘贴截图.png',loading:true}))].slice(0,3)}));
    incoming.forEach(({file,id}) => {
      const failed = () => { setSceneEditImages(previous => ({...previous,[sceneId]:(previous[sceneId] || []).filter(item => item.id !== id)})); toast('图片无法读取，请重新粘贴或选择图片'); };
      const reader = new FileReader();
      reader.onerror = failed;
      reader.onload = () => {
        const url = String(reader.result), image = new Image();
        image.onerror = failed;
        image.onload = () => setSceneEditImages(previous => ({...previous,[sceneId]:(previous[sceneId] || []).map(item => item.id === id ? {...item,url,loading:false} : item)}));
        image.src = url;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSceneImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const sceneId = sceneImageTargetRef.current;
    if (sceneId) addSceneImages(sceneId, Array.from(event.target.files || []));
    event.target.value = '';
    sceneImageTargetRef.current = null;
  };

  const removeSceneImage = (sceneId: string, imageId: string) => {
    setSceneEditImages(previous => {
      const image = previous[sceneId]?.find(item => item.id === imageId);
      if (image?.url) URL.revokeObjectURL(image.url);
      return { ...previous, [sceneId]: (previous[sceneId] || []).filter(item => item.id !== imageId) };
    });
  };

  const removeSceneEdit = (sceneId: string) => {
    setSceneEdits(previous => { const next = { ...previous }; delete next[sceneId]; return next; });
    setSceneEditImages(previous => { const next = { ...previous }; delete next[sceneId]; return next; });
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
  };

  const getFileExtension = (file: File) => file.name.split('.').pop()?.toLowerCase() || '';

  const isSupportedImage = (file: File) => {
    const ext = getFileExtension(file);
    return SUPPORTED_IMAGE_EXTENSIONS.includes(ext) || ['image/png', 'image/jpeg', 'image/gif'].includes(file.type);
  };

  const isSupportedDocument = (file: File) => {
    return SUPPORTED_DOCUMENT_EXTENSIONS.includes(getFileExtension(file));
  };

  const addImageFiles = (files: File[]) => {
    const currentImageCount = attachedFiles.filter(f => f.type === 'image').length;
    const availableSlots = MAX_IMAGE_COUNT - currentImageCount;
    if (availableSlots <= 0) {
      toast(`最多可上传 ${MAX_IMAGE_COUNT} 张图片`);
      return;
    }
    const supportedFiles = files.filter(isSupportedImage);
    if (supportedFiles.length < files.length) {
      toast('图片仅支持 PNG、JPG、JPEG 和 GIF 格式');
    }
    const validFiles = supportedFiles.filter(file => file.size <= MAX_IMAGE_FILE_SIZE_MB * BYTES_PER_MB);
    if (validFiles.length < supportedFiles.length) {
      toast(`图片大小不能超过 ${MAX_IMAGE_FILE_SIZE_MB}MB`);
    }
    if (validFiles.length > availableSlots) {
      toast(`最多可上传 ${MAX_IMAGE_COUNT} 张图片，本次仅添加前 ${availableSlots} 张`);
    }
    validFiles.slice(0, availableSlots).forEach(file => {
      const id = Date.now().toString() + Math.random();
      setAttachedFiles(prev => [...prev, { id, type: 'image', name: file.name, loading: true }]);
      const url = URL.createObjectURL(file);
      setTimeout(() => {
        setAttachedFiles(prev => prev.map(f => f.id === id ? { ...f, url, loading: false } : f));
        toast(`图片 "${file.name}" 已添加`);
      }, 800 + Math.random() * 600);
    });
  };

  const addDocumentFiles = (files: File[]) => {
    const currentDocumentCount = attachedFiles.filter(f => f.type === 'document').length;
    const availableSlots = MAX_DOCUMENT_COUNT - currentDocumentCount;
    if (availableSlots <= 0) {
      toast(`最多可上传 ${MAX_DOCUMENT_COUNT} 个附件`);
      return;
    }
    const validFiles = files.filter(isSupportedDocument);
    if (validFiles.length < files.length) {
      toast('附件仅支持 PDF、Word 和 MD 格式');
    }
    const sizeValidFiles = validFiles.filter(file => file.size <= MAX_DOCUMENT_FILE_SIZE_MB * BYTES_PER_MB);
    if (sizeValidFiles.length < validFiles.length) {
      toast(`文档大小不能超过 ${MAX_DOCUMENT_FILE_SIZE_MB}MB`);
    }
    if (sizeValidFiles.length > availableSlots) {
      toast(`最多可上传 ${MAX_DOCUMENT_COUNT} 个附件，本次仅添加前 ${availableSlots} 个`);
    }
    sizeValidFiles.slice(0, availableSlots).forEach(file => {
      const id = Date.now().toString() + Math.random();
      setAttachedFiles(prev => [...prev, { id, type: 'document', name: file.name, loading: true }]);
      setTimeout(() => {
        setAttachedFiles(prev => prev.map(f => f.id === id ? { ...f, loading: false } : f));
        toast(`文件 "${file.name}" 已添加`);
      }, 1000 + Math.random() * 800);
    });
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    addImageFiles(Array.from(files));
    e.target.value = '';
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    addDocumentFiles(Array.from(files));
    e.target.value = '';
  };

  const isVideoFile = (file: File) => file.type.startsWith('video/') || /\.mp4$/i.test(file.name);
  const transferredFiles = (data: DataTransfer) => {
    if (data.files.length) return Array.from(data.files);
    // Some clipboard providers expose files only as DataTransferItems.
    return Array.from(data.items).map(item => item.getAsFile()).filter((file): file is File => !!file);
  };
  const handleDropUpload = (files: File[]) => {
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    const videos = files.filter(isVideoFile);
    if (videos.length) void chooseClip(videos);
    const documentFiles = files.filter(file => !file.type.startsWith('image/') && !videos.includes(file));
    if (imageFiles.length) addImageFiles(imageFiles);
    if (documentFiles.length) addDocumentFiles(documentFiles);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    const videos = transferredFiles(e.clipboardData).filter(isVideoFile);
    if (videos.length) {
      e.preventDefault();
      void chooseClip(videos);
      return;
    }
    let hasFile = false;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          if (!isSupportedImage(file)) {
            toast('图片仅支持 PNG、JPG、JPEG 和 GIF 格式');
            continue;
          }
          if (file.size > MAX_IMAGE_FILE_SIZE_MB * BYTES_PER_MB) {
            toast(`图片大小不能超过 ${MAX_IMAGE_FILE_SIZE_MB}MB`);
            continue;
          }
          if (attachedFiles.filter(f => f.type === 'image').length >= MAX_IMAGE_COUNT) {
            toast(`最多可上传 ${MAX_IMAGE_COUNT} 张图片`);
            continue;
          }
          hasFile = true;
          const id = Date.now().toString() + Math.random();
          setAttachedFiles(prev => [...prev, {
            id, type: 'image',
            name: `粘贴图片 ${prev.filter(f => f.type === 'image').length + 1}`,
            loading: true,
          }]);
          const url = URL.createObjectURL(file);
          setTimeout(() => {
            setAttachedFiles(prev => prev.map(f => f.id === id ? { ...f, url, loading: false } : f));
            toast('图片已粘贴添加');
          }, 600 + Math.random() * 400);
        }
      } else if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file && !file.type.startsWith('image/')) {
          if (!isSupportedDocument(file)) {
            toast('附件仅支持 PDF、Word 和 MD 格式');
            continue;
          }
          if (file.size > MAX_DOCUMENT_FILE_SIZE_MB * BYTES_PER_MB) {
            toast(`文档大小不能超过 ${MAX_DOCUMENT_FILE_SIZE_MB}MB`);
            continue;
          }
          if (attachedFiles.filter(f => f.type === 'document').length >= MAX_DOCUMENT_COUNT) {
            toast(`最多可上传 ${MAX_DOCUMENT_COUNT} 个附件`);
            continue;
          }
          hasFile = true;
          const id = Date.now().toString() + Math.random();
          setAttachedFiles(prev => [...prev, { id, type: 'document', name: file.name, loading: true }]);
          setTimeout(() => {
            setAttachedFiles(prev => prev.map(f => f.id === id ? { ...f, loading: false } : f));
            toast(`文件 "${file.name}" 已粘贴添加`);
          }, 800 + Math.random() * 600);
        }
      }
    }

    if (hasFile) e.preventDefault();
  };

  const removeAttachedFile = (id: string) => {
    setAttachedFiles(prev => {
      const file = prev.find(f => f.id === id);
      if (file?.url) {
        URL.revokeObjectURL(file.url);
      }
      return prev.filter(f => f.id !== id);
    });
  };

  const handleSendWithFiles = () => {
    handleSend();
  };

  const moveAttachedFile = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setAttachedFiles(prev => {
      const fromIndex = prev.findIndex(file => file.id === fromId);
      const toIndex = prev.findIndex(file => file.id === toId);
      if (fromIndex < 0 || toIndex < 0) return prev;
      if (prev[fromIndex].type !== prev[toIndex].type) {
        toast('图片和文档需分别排序');
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const getDocumentStyle = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') {
      return { label: 'PDF', color: '#DC2626', background: '#FEF2F2', border: '#FECACA' };
    }
    if (ext === 'doc' || ext === 'docx') {
      return { label: 'DOC', color: '#2563EB', background: '#EFF6FF', border: '#BFDBFE' };
    }
    if (ext === 'md') {
      return { label: 'MD', color: '#7C3AED', background: '#F5F3FF', border: '#DDD6FE' };
    }
    return { label: 'FILE', color: '#64748B', background: '#F8FAFC', border: '#E2E8F0' };
  };

  const renderAttachmentItem = (file: AttachedFile, orderIndex: number) => (
    (() => {
      const docStyle = file.type === 'document' ? getDocumentStyle(file.name) : null;
      return (
        <div
          key={file.id}
          draggable={!file.loading}
          onDragStart={() => { dragFileIdRef.current = file.id; }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (dragFileIdRef.current) moveAttachedFile(dragFileIdRef.current, file.id);
            dragFileIdRef.current = null;
          }}
          onDragEnd={() => { dragFileIdRef.current = null; }}
          onMouseEnter={() => setHoveredFileId(file.id)}
          onMouseLeave={() => setHoveredFileId(prev => prev === file.id ? null : prev)}
          onClick={() => {
            if (!file.loading && file.type === 'image' && file.url) {
              setPreviewImage(file);
            }
          }}
          title={file.type === 'image' ? '拖动可调整图片顺序，点击预览' : '拖动可调整文档顺序'}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: file.type === 'image' ? 'center' : 'flex-start',
            gap: 7,
            padding: file.type === 'image' ? 0 : '7px 8px',
            background: docStyle?.background || '#F8FAFE',
            borderRadius: 8,
            border: `1px solid ${docStyle?.border || '#E2E8F0'}`,
            overflow: 'hidden',
            cursor: file.loading ? 'default' : file.type === 'image' ? 'zoom-in' : 'grab',
            width: file.type === 'image' ? 64 : 132,
            height: 64,
            boxSizing: 'border-box',
          }}
        >
          {!file.loading && hoveredFileId === file.id && (
            <span style={styles.orderBadge}>{orderIndex + 1}</span>
          )}
          {file.loading ? (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '100%', height: '100%',
            }}>
              <div style={{
                width: 18, height: 18, border: '2px solid #E2E8F0',
                borderTopColor: 'var(--agent-primary)', borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
              }} />
            </div>
          ) : file.type === 'image' && file.url ? (
            <img src={file.url} alt={file.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <>
              <span style={{
                ...styles.documentTypeBadge,
                color: docStyle?.color,
                borderColor: docStyle?.border,
                background: '#FFFFFF',
              }}>
                {docStyle?.label}
              </span>
              <span style={styles.documentName}>{file.name}</span>
            </>
          )}
          {!file.loading && hoveredFileId === file.id && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                removeAttachedFile(file.id);
              }}
              style={{
                position: 'absolute', top: 2, right: 2,
                width: 16, height: 16, borderRadius: '50%',
                background: 'rgba(0,0,0,0.5)', border: 'none',
                color: '#fff', fontSize: 12, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                lineHeight: 1,
              }}
            >
              ×
            </button>
          )}
        </div>
      );
    })()
  );

  const attachmentPreview = (attachedFiles.length > 0 && (
            <div style={styles.attachmentGroups}>
              {imageFiles.length > 0 && (
                <div style={styles.attachmentGroup}>
                  {documentFiles.length > 0 && (
                    <div style={styles.attachmentGroupLabel}>图片素材</div>
                  )}
                  <div style={styles.attachmentTray}>
                    {imageFiles.map((file, index) => renderAttachmentItem(file, index))}
                  </div>
                </div>
              )}
              {documentFiles.length > 0 && (
                <div style={styles.attachmentGroup}>
                  {imageFiles.length > 0 && (
                    <div style={styles.attachmentGroupLabel}>文档材料</div>
                  )}
                  <div style={styles.attachmentTray}>
                    {documentFiles.map((file, index) => renderAttachmentItem(file, index))}
                  </div>
                </div>
              )}
            </div>
          ));

  return (
    <>
      <style>{HOVER_CSS}</style>
      {canUploadVideo && !clip && <input ref={videoInputRef} type="file" accept=".mp4,video/mp4" hidden aria-label="选择 MP4 视频"
        onChange={e => {
          const files = Array.from(e.currentTarget.files || []);
          e.currentTarget.value = '';
          if (files.length) void chooseClip(files);
        }} />}
      <input ref={imageInputRef} type="file" accept=".png,.jpg,.jpeg,.gif,image/png,image/jpeg,image/gif" multiple hidden onChange={handleImageSelect} />
      <input ref={sceneImageInputRef} type="file" multiple accept=".png,.jpg,.jpeg,.gif,image/png,image/jpeg,image/gif" hidden onChange={handleSceneImageSelect} />
      <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown,text/plain" multiple hidden onChange={handleFileSelect} />
      <div inert={Boolean(centered && (videoAccessStatus === 'loading' || videoAccessStatus === 'error'))} aria-hidden={centered && (videoAccessStatus === 'loading' || videoAccessStatus === 'error') ? true : undefined} className={`agent-chat-input-wrapper ${centered ? 'is-centered' : 'is-bottom'}`} style={centered ? styles.wrapperCentered : styles.wrapperBottom}>
        {centered && (
          <div className="vc-format-choice" aria-hidden={videoAccessStatus === 'loading' || videoAccessStatus === 'error' || undefined}>
            {videoAccess && <>
            <button type="button" className={'vc-format-toggle'+(effectiveFormat === 'video' ? ' active' : '')} aria-pressed={effectiveFormat === 'video'} onClick={() => {if (videoDraft) { toast('请先移除视频，再切换课件类型'); return; } setFormat(effectiveFormat === 'video' ? 'h5' : 'video');useNextVersion.getState().setMode(modeKey,'generate');}}>
              <Film size={16}/><span>视频互动课件</span>{effectiveFormat === 'video' && <Check size={13}/>}
            </button>
            <span className="vc-format-choice-hint">{effectiveFormat === 'video' ? '可生成新视频，也可上传已有视频' : '默认生成互动课件；选中后加入视频场景'}</span>
            </>}
            {videoAccessStatus === 'loading' && <span className="vc-format-skeleton" aria-hidden="true" />}
            {videoAccessStatus === 'denied' && <span className="vc-format-description"><svg className="vc-courseware-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2" y="5" width="15" height="17" rx="3" transform="rotate(-8 2 5)" fill="#CEDBE5" /><rect x="7" y="2" width="15" height="18" rx="3.5" fill="#9AAFC1" /><path d="M11 7h7M11 10h5" stroke="white" strokeWidth="1.4" strokeLinecap="round" /><rect x="11" y="13" width="3" height="3" rx=".8" fill="white" fillOpacity=".95" /><rect x="16" y="13" width="3" height="3" rx=".8" fill="white" fillOpacity=".55" /></svg><span><span className="vc-format-description-label">互动课件：</span>知识点游戏、知识讲解、演示教具、空间展示、课堂气氛...</span></span>}
          </div>
        )}
        <div
          className="agent-chat-input-shell"
          onDragEnter={(e) => {
            if (Array.from(e.dataTransfer.types).includes('Files')) {
              e.preventDefault();
              setIsDraggingFiles(true);
            }
          }}
          onDragOver={(e) => {
            if (Array.from(e.dataTransfer.types).includes('Files')) {
              e.preventDefault();
              setIsDraggingFiles(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDraggingFiles(false);
            }
          }}
          onDrop={(e) => {
            const files = transferredFiles(e.dataTransfer);
            if (!files.length) return;
            e.preventDefault();
            setIsDraggingFiles(false);
            handleDropUpload(files);
          }}
          style={{
            ...styles.container,
            ...(centered ? styles.containerCentered : {}),
            border: isDraggingFiles
              ? '2px dashed var(--agent-primary)'
              : '2px solid transparent',
            background: isDraggingFiles
              ? 'linear-gradient(#FFFFFF, #FFFFFF) padding-box, var(--agent-gradient) border-box'
              : isInputHighlighted
                ? 'linear-gradient(#FFFFFF, #FFFFFF) padding-box, var(--agent-gradient) border-box'
                : 'linear-gradient(#FFFFFF, #FFFFFF) padding-box, var(--agent-gradient) border-box',
            boxShadow: isInputHighlighted
              ? '0 10px 28px var(--agent-focus-ring-strong)'
              : '0 2px 8px rgba(0,0,0,0.06)',
          }}
        >
          {centered && welcomeRobotUrl && <span className="agent-welcome-robot-anchor"><img className="agent-welcome-robot" src={welcomeRobotUrl} alt="" /></span>}
          {centered && (videoAccessStatus === 'loading' || videoAccessStatus === 'error') && <div className="agent-create-skeleton-input" aria-hidden="true"><span className="agent-create-skeleton-line" /><div className="agent-create-skeleton-tools"><span /><span /><i /><b /></div></div>}
          {isDraggingFiles && (
            <div style={styles.dragHint}>松开即可上传图片、PDF、Word、MD{canUploadVideo && ' 或 MP4 视频'}</div>
          )}
          <div className="agent-chat-input-content">
          {lockedAttachments.length > 0 && (
            <div style={styles.lockedAttachmentList}>
              {lockedAttachments.map(file => (
                <div key={file.id} style={styles.lockedAttachmentItem} title="该 HTML 作为同款参考随需求发送，不可打开、不可下载">
                  <HtmlTypeBadge size="mini" />
                  <span style={styles.lockedAttachmentBody}>
                    <span style={styles.lockedAttachmentName}>{file.name}</span>
                    <span style={styles.lockedAttachmentMeta}>原课件 HTML 参考 · 已锁定</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          {clipCard}
          {clip && <p className="uv-notice">视频原片播完后进入互动。AI暂不会自动分析视频，请写明视频内容和玩法插入位置，<span>也可附上参考图供互动练习使用。</span></p>}
          {(centered || !currentVideo) && attachmentPreview}

          {teachingAttachments.length > 0 && (
            <div className="aug-teaching-attachment-list">
              {teachingAttachments.map(attachment => {
                return (
                  <TeachingContentSummaryCard
                    key={attachment.id}
                    attachment={attachment}
                    onOpen={() => setPreviewTeachingAttachmentId(attachment.id)}
                    onRemove={() => removeTeachingAttachment(attachment.id)}
                  />
                );
              })}
            </div>
          )}

          {appliedInspirationDraft && (
            <div style={styles.structuredDraftPanel}>
              <div style={styles.structuredDraftTop}>
                <div style={styles.structuredDraftLabel}>
                  <Sparkles size={14} />
                  基于模板生成
                </div>
                <div style={styles.structuredDraftHint}>先写清楚你的需求，已选模板会自动带入；切换或移除模板，都不会覆盖这里填写的内容和已上传材料。</div>
              </div>
              <div style={styles.structuredFieldLabel}>
                <span style={styles.structuredFieldName}>你的需求</span>
                <span style={styles.structuredRequired}>请填写</span>
              </div>
              <textarea
                ref={textareaRef}
                value={appliedInspirationDraft.demand}
                onChange={(event) => {
                  const next = buildAppliedInspirationDraft(text, event.target.value);
                  setText(next);
                  onTextChange?.(next);
                }}
                onKeyDown={handleKeyDown}
                placeholder={HOMEPAGE_INPUT_PLACEHOLDER}
                disabled={disabled}
                rows={centered ? 2 : 3}
                style={styles.teachingContentTextarea}
              />
              <div style={styles.appliedPlaywayCard}>
                <div style={styles.appliedPlaywayHeader}>
                  <div style={styles.appliedPlaywayTitleGroup}>
                    <span style={styles.appliedPlaywayName}>已套用：{appliedInspirationDraft.playwayName}</span>
                    <span style={styles.appliedPlaywayMeta}>
                      {formatAppliedPlaywayMeta(appliedInspirationDraft.playwayType, appliedInspirationDraft.ageRange)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      const next = appliedInspirationDraft.demand;
                      setText(next);
                      onTextChange?.(next);
                    }}
                    style={styles.clearAppliedPlaywayButton}
                    aria-label="移除已套用模板"
                  >
                    <X size={12} />
                    移除模板
                  </button>
                </div>
                <div style={styles.appliedPlaywayBody}>
                  <div style={styles.appliedPlaywayFlow}>{formatDraftFlow(appliedInspirationDraft.flow)}</div>
                </div>
                <div style={styles.appliedPlaywayHintRow}>
                  <div style={styles.appliedPlaywayHint}>改编建议：{appliedInspirationDraft.adaptation}</div>
                </div>
              </div>
              <div style={styles.promptPreviewBox}>
                <button
                  type="button"
                  onClick={() => setIsDraftPromptOpen(prev => !prev)}
                  style={styles.promptPreviewToggle}
                >
                  <span>模板说明</span>
                  <span style={styles.promptPreviewMeta}>这是当前模板的原始说明，生成时会结合你的需求自动改写成新课件</span>
                  {isDraftPromptOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {isDraftPromptOpen && (
                  <div style={styles.promptTemplateContent}>
                    <MarkdownPromptPreview text={draftPromptPreview} />
                  </div>
                )}
              </div>
            </div>
          )}

              {!centered && currentVideo && !discussing && (
                <div className="ci-scene-controls"><div className="ci-scene-controls-start"><button
                  type="button"
                  disabled={disabled}
                  onClick={() => setScenePickerOpen(previous => !previous)}
                  className={'ci-scene-scope'+(scenePickerOpen || selectedSceneIds.length ? ' active' : '')}
                  aria-expanded={scenePickerOpen}
                  aria-label="选择场景修改"
                  title="修改指定场景时，选择场景可更准确地关联意见和图片；也可直接在输入框描述"
                >
                  <ListChecks size={15}/>
                  <span>按场景修改</span>
                  {selectedSceneIds.length > 0 && <strong>已选 {selectedSceneIds.length} 场</strong>}
                  <ChevronDown size={14} style={{transform:scenePickerOpen?'rotate(180deg)':undefined}}/>
                </button>
                {currentVideo.phase === 'ready' && <RevisionHelp/>}
                </div>
                {(scenePickerOpen || selectedSceneIds.length > 0) && <button type="button" className="ci-scene-collapse" onClick={() => setScenePickerOpen(previous => !previous)} aria-expanded={scenePickerOpen}>{scenePickerOpen ? '收起场景' : '展开场景'}</button>}
                </div>
              )}

          {scenePickerOpen && currentVideo && !discussing && (
            <div style={styles.scenePickerPanel}>
              <div style={styles.scenePickerHeader}>
                <div>
                  <strong style={styles.scenePickerTitle}>选择要修改的场景（可多选）</strong>
                  <span style={styles.scenePickerHint}>在右侧「教师工具」切换场景，查看后在这里填写修改意见，可附截图。</span>
                </div>
              </div>
              {scenePickerOpen && <div style={styles.scenePickerList}>
                {currentVideo.segments.map((scene, index) => {
                  const selected = Object.hasOwn(sceneEdits, scene.id);
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (selected) { removeSceneEdit(scene.id); return; }
                        pendingSceneFocusRef.current = scene.id;
                        setSceneEdits(previous => ({ ...previous, [scene.id]: '' }));
                      }}
                      style={{
                        ...styles.scenePickerItem,
                        ...(selected ? styles.scenePickerItemSelected : {}),
                      }}
                      aria-pressed={selected}
                    >
                      <span style={{ ...styles.scenePickerCheck, ...(selected ? styles.scenePickerCheckSelected : {}) }}>
                        {selected && <Check size={12} />}
                      </span>
                      <span style={styles.scenePickerNumber}>{index + 1}</span>
                      <span style={styles.scenePickerName}>{scene.title}</span>
                    </button>
                  );
                })}
              </div>}
              {selectedSceneIds.length > 0 && <div ref={sceneEditListRef} style={styles.sceneEditList}>
                {currentVideo.segments.filter(scene => Object.hasOwn(sceneEdits, scene.id)).map(scene => (
                  <div key={scene.id} data-scene-edit={scene.id} tabIndex={0}
                    onPaste={event => {
                      const images = Array.from(event.clipboardData.items).filter(item => item.type.startsWith('image/')).map(item => item.getAsFile()).filter((file): file is File => Boolean(file));
                      if (!images.length) return;
                      event.preventDefault(); event.stopPropagation(); addSceneImages(scene.id, images);
                    }}
                    onDragEnter={event => { if (!Array.from(event.dataTransfer.types).includes('Files')) return; event.preventDefault(); event.stopPropagation(); if (!disabled) setDraggedSceneId(scene.id); }}
                    onDragOver={event => { if (!Array.from(event.dataTransfer.types).includes('Files')) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
                    onDragLeave={event => { event.stopPropagation(); if (!event.currentTarget.contains(event.relatedTarget as Node)) setDraggedSceneId(null); }}
                    onDrop={event => { event.preventDefault(); event.stopPropagation(); setDraggedSceneId(null); setIsDraggingFiles(false); addSceneImages(scene.id, Array.from(event.dataTransfer.files)); }}
                    style={{...styles.sceneEditRow,outline:draggedSceneId===scene.id?'2px dashed var(--agent-primary)':undefined,background:draggedSceneId===scene.id?'var(--agent-soft)':undefined}}>
                    <div style={styles.sceneEditLabel}><span style={styles.sceneEditBadge}>{currentVideo.segments.findIndex(item => item.id === scene.id) + 1}</span><span style={styles.sceneEditName}>{scene.title}</span></div>
                    <div className="ci-scene-composer" style={styles.sceneEditComposer}>
                    {(sceneEditImages[scene.id] || []).length > 0 && <div style={styles.sceneEditReferenceRow}>
                      {(sceneEditImages[scene.id] || []).map(image => (
                        <span key={image.id} style={styles.sceneEditReferenceThumb} title={image.name}>
                          {image.url && <button type="button" onClick={() => setPreviewImage(image)} aria-label={`放大查看参考图 ${image.name}`} title="点击放大查看" style={{ width: '100%', height: '100%', padding: 0, border: 0, borderRadius: 5, background: 'transparent', cursor: 'zoom-in', display: 'block' }}>
                            <img src={image.url} alt={image.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 5 }} />
                          </button>}
                          <button type="button" onClick={() => removeSceneImage(scene.id, image.id)} aria-label={`移除参考图 ${image.name}`} style={{ position: 'absolute', top: -6, right: -6, width: 16, height: 16, border: '1px solid #FFFFFF', borderRadius: '50%', background: '#334155', color: '#FFFFFF', display: 'grid', placeItems: 'center', padding: 0, cursor: 'pointer' }}><X size={10} /></button>
                        </span>
                      ))}
                    </div>}
                    <AutoGrowSceneTextarea
                      value={sceneEdits[scene.id]}
                      onChange={event => setSceneEdits(previous => ({ ...previous, [scene.id]: event.target.value }))}
                      placeholder="填写这个场景的修改意见"
                      style={styles.sceneEditInput}
                      aria-label={`场景${currentVideo.segments.findIndex(item => item.id === scene.id) + 1}修改意见`}
                      rows={2}
                      disabled={disabled}
                    />
                    <div style={styles.sceneEditToolbar}>
                      <button type="button" disabled={disabled} onClick={() => handleSceneImageUpload(scene.id)} className="ci-icon-btn" style={styles.iconBtn} aria-label="添加本场图片">
                        <ImagePlus size={19} />
                      </button>
                    </div>
                    </div>
                    <span className="ci-scene-image-hint">截图后在本场输入框粘贴（⌘V / Ctrl+V），也可拖拽图片到这里</span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeSceneEdit(scene.id)}
                      style={styles.sceneEditRemove}
                      aria-label={`移除场景 ${scene.title}`}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>}
            </div>
          )}

          {annotationBatch && annotationBatch.annotations.length > 0 && (
            <div className="ci-annotation-context">
              <div className="ci-annotation-thumbs">
                {annotationBatch.annotations.slice(0, 5).map(annotation => (
                  <span key={annotation.id} className="ci-annotation-thumb" tabIndex={0} aria-label={`标注 ${annotation.id}：${annotation.text}`}>
                    {annotation.screenshotDataUrl && <img src={annotation.screenshotDataUrl} alt="" />}
                    <b>{annotation.id}</b>
                    <span className="ci-annotation-tip" role="tooltip">{annotation.text}</span>
                  </span>
                ))}
                {annotationBatch.annotations.length > 5 && <span className="ci-annotation-more">+{annotationBatch.annotations.length - 5}</span>}
              </div>
              <div className="ci-annotation-summary" tabIndex={0} aria-label={`${annotationBatch.annotations.length} 条注释，悬停查看详情`}>
                <MessageSquarePlus size={14} /> {annotationBatch.annotations.length} 条注释
                <div className="ci-annotation-list" role="tooltip">
                  {annotationBatch.annotations.map(annotation => <p key={annotation.id}><b>{annotation.id}</b> {annotation.text}</p>)}
                </div>
              </div>
                <button
                  type="button"
                  onClick={onClearAnnotationBatch}
                  className="ci-annotation-remove"
                  aria-label="移除页面标注"
                >
                  <X size={14} />
                </button>
            </div>
          )}

          {!appliedInspirationDraft && (
            <div className={'agent-chat-input-textarea-wrap'+(!centered && currentVideo && scenePickerOpen && !discussing ? ' ci-freeform-after-scenes' : '')} style={styles.textareaWrap}>
              {!centered && currentVideo && attachmentPreview}
              {shouldShowHomepageExamples && (
                <div style={styles.rotatingPlaceholder} aria-hidden="true">
                  <div
                    style={{
                      ...styles.rotatingPlaceholderTrack,
                      transform: `translateY(-${placeholderIndex * 24}px)`,
                      transition: placeholderAnimating ? 'transform 0.36s ease' : 'none',
                    }}
                  >
                    {HOMEPAGE_PLACEHOLDER_LOOP.map((example, index) => (
                      <div key={`${example}-${index}`} style={styles.rotatingPlaceholderItem}>{example}</div>
                    ))}
                  </div>
                </div>
              )}
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  if(centered&&attachedFiles.some(f=>f.id.startsWith('video-example-page-'))&&!/雨字头|悟空借芭蕉扇/.test(e.target.value)){
                    setAttachedFiles(prev=>prev.filter(f=>!f.id.startsWith('video-example-page-')));
                  }
                  setText(e.target.value);
                  onTextChange?.(e.target.value);
                }}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                aria-label={discussing ? '对话内容' : !centered && currentVideo ? '直接描述修改' : undefined}
                placeholder={!discussing && !centered && currentVideo && !hasMaterialContext ? '补充修改意见。例如：所有场景画面更明亮一点' : materialUsagePlaceholder}
                disabled={disabled}
                rows={3}
                style={{
                  ...styles.textarea,
                  ...(centered ? styles.textareaCentered : {}),
                }}
              />
            </div>
          )}

          </div>
          <div className={`agent-chat-input-toolbar${supportsDiscussion ? ' nv-video-toolbar' : ''}`} style={styles.toolbar}>
            <div className="aug-chat-tool-group" style={styles.toolGroup}>
              <button
                type="button"
                className="ci-icon-btn"
                style={styles.iconBtn}
                disabled={disabled}
                onClick={handleImageUpload}
                aria-label="上传图片"
              >
                <ImagePlus size={19} />
              </button>
              <button
                type="button"
                className="ci-icon-btn"
                style={styles.iconBtn}
                disabled={disabled}
                onClick={handleFileUpload}
                aria-label="上传附件"
              >
                <Paperclip size={19} />
              </button>

              {canUploadVideo && !clip && (
                <button
                  type="button"
                  className="ci-icon-btn uv-add"
                  style={styles.iconBtn}
                  disabled={checkingClip}
                  onClick={() => videoInputRef.current?.click()}
                  aria-label="上传视频"
                >
                  <Film size={19} />
                </button>
              )}
              <TeachingContentPicker
                key={editingTeachingAttachment?.id || 'new-teaching-content'}
                disabled={disabled}
                hasSelection={teachingAttachments.length > 0}
                onAdd={attachment => setTeachingAttachments(previous => [...previous, attachment])}
                editAttachment={editingTeachingAttachment}
                onUpdate={updateTeachingAttachment}
                onEditEnd={() => setEditingTeachingAttachment(null)}
              />
              {discussing && !currentVideo && <PartnerPicker id={modeKey} text={text}
                disabled={disabled||dialogueStreaming} focus={()=>textareaRef.current?.focus()}/>}
              <TeachingContentPreviewModal
                attachment={previewTeachingAttachment}
                onClose={() => setPreviewTeachingAttachmentId(null)}
                onChange={updateTeachingAttachment}
                onRemove={removeTeachingAttachment}
                onAdd={attachment => {
                  setPreviewTeachingAttachmentId(null);
                  setEditingTeachingAttachment(attachment);
                }}
              />

              {!(centered ? format === 'video' && videoAccessStatus !== 'denied' : Boolean(currentVideo || isDiscussionChat)) && <><span className="aug-toolbar-divider" />
              <GenerationPreferencePicker
                voiceLabel={(centered ? effectiveFormat === 'video' : Boolean(currentVideo)) ? '旁白音色' : '课件音色'}
                value={currentVideo?.preferences || generationPreferences}
                onChange={value => {
                  setGenerationPreferences(value);
                  if(currentVideo) useVideoCoursewareStore.getState().update(currentVideo.id, {preferences:value,approvedPlanKey:undefined,framework:{...currentVideo.framework,designStyle:value.visualStyleName || currentVideo.framework.designStyle},speakers:currentVideo.speakers.map(s=>s.role==='narrator'?{...s,voiceId:value.voiceId,voiceName:value.voiceName || s.voiceName,voiceLanguage:value.voiceLanguage}:s)});
                }}
                prompt={text}
                disabled={disabled || Boolean(currentVideo && currentVideo.phase !== 'plan')}
                showMode={false}
              />
              </>}

              {isEmbedded && (
                <button
                  className="ci-icon-btn"
                  style={styles.iconBtn}
                  onClick={() => setLinkModalOpen(true)}
                  aria-label="关联课件"
                >
                  <Link size={20} />
                </button>
              )}
            </div>

            <div className="agent-send-controls">
              {!isGenerating && !dialogueStreaming && (
                <GenerationModeDropdown
                  variant="input"
                  workMode={supportsDiscussion ? interactionMode : undefined}
                  onWorkModeChange={mode => { if (videoDraft && mode === 'discuss') { toast('请先移除视频，再切换到对话'); return; } useNextVersion.getState().setMode(modeKey, mode); }}
                  value={generationPreferences.generationModeId}
                  disabled={disabled}
                  onChange={modeId => {
                    const mode = generationModeOptions.find(option => option.id === modeId);
                    if (!mode) return;
                    setGenerationPreferences(previous => ({
                      ...previous,
                      generationModeId: mode.id as GenerationPreferences['generationModeId'],
                      htmlModelId: mode.htmlModelId,
                      imageModelId: mode.imageModelId,
                      estimatedMinutes: undefined,
                    }));
                  }}
                />
              )}
              {isGenerating || dialogueStreaming ? (
              <div style={{ position: 'relative' }}
                onMouseEnter={() => setStopTooltip(true)}
                onMouseLeave={() => setStopTooltip(false)}
              >
                {stopTooltip && (
                  <div style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    marginBottom: 6,
                    padding: '5px 10px',
                    background: 'rgba(0,0,0,0.75)',
                    color: '#fff',
                    fontSize: 12,
                    borderRadius: 6,
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}>停止输出</div>
                )}
                <button
                  style={{
                    ...styles.sendBtn,
                    background: 'var(--agent-hero-gradient)',
                    cursor: 'pointer',
                  }}
                  onClick={dialogueStreaming ? ()=>interruptDialogue(currentConversationId!) : onStop}
                  aria-label={dialogueStreaming ? "停止回答" : "停止输出"}
                >
                  <Square size={14} color="#FFFFFF" fill="#FFFFFF" />
                </button>
              </div>
              ) : (
              <div className="agent-send-action">
                <span className="agent-send-shortcut-tooltip" aria-hidden="true">{sendShortcutLabel}</span>
                <button
                  style={{
                    ...styles.sendBtn,
                    background: canSend ? 'var(--agent-hero-gradient)' : '#CBD5E1',
                    cursor: canSend ? 'pointer' : 'not-allowed',
                  }}
                  disabled={!canSend}
                  onClick={() => handleSendWithFiles()}
                  aria-label={`${discussing ? '发送对话' : '发送'}，${sendShortcutLabel}`}
                >
                  <SendHorizontal size={18} color="#FFFFFF" />
                </button>
              </div>
              )}
            </div>
          </div>
        </div>

        {shouldShowHomepagePromptChips && (
          <div className="agent-home-prompt-row" style={styles.homepagePromptRow}>
            <span className="agent-home-prompt-label" style={styles.homepagePromptLabel}>试试这些</span>
            <div className="agent-home-prompt-chips" style={styles.homepagePromptChips}>
              {homepagePromptChips.map(item => (
                <button
                  key={item.label}
                  type="button"
                  disabled={disabled}
                  className="agent-home-prompt-chip"
                  style={styles.homepagePromptChip}
                  onClick={() => applyHomepagePromptChip(item.prompt, 'demoFixture' in item && item.demoFixture === 'wukong' ? 'wukong' : undefined)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={disabled}
              className="agent-home-prompt-refresh"
              style={styles.homepagePromptRefresh}
              onClick={switchHomepagePromptGroup}
            >
              <RotateCw size={16} />
              换一换
            </button>
          </div>
        )}
      </div>

      {/* 关联课件回显 */}
      {isEmbedded && linkedCoursewareCount > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '6px 12px', marginTop: 6,
          fontSize: 12, color: 'var(--agent-primary)', fontWeight: 500,
        }}>
          <Link size={13} />
          已关联 {linkedCoursewareCount} 个课件页面
        </div>
      )}

      {/* 关联课件弹窗 */}
      {linkModalOpen && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 2000,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0,0,0,0.4)',
          }}
          onClick={() => setLinkModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff', borderRadius: 12, overflow: 'hidden',
              boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
              maxWidth: 960, width: '95%',
              maxHeight: '90vh',
              display: 'flex', flexDirection: 'column',
            }}
          >
            <div style={{ flex: 1, overflow: 'auto' }}>
              <img
                src="/editor-assets/课件关联弹窗.png"
                alt="关联课件"
                style={{ width: '100%', display: 'block' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 16px', borderTop: '1px solid #E2E8F0' }}>
              <button
                onClick={() => setLinkModalOpen(false)}
                style={{
                  padding: '7px 20px', borderRadius: 6, border: '1px solid #E2E8F0',
                  background: '#fff', color: '#64748B', fontSize: 13, cursor: 'pointer',
                }}
              >
                取消
              </button>
              <button
                onClick={() => {
                  setLinkedCoursewareCount(3);
                  setLinkModalOpen(false);
                  toast('已关联 3 个课件页面');
                }}
                style={{
                  padding: '7px 20px', borderRadius: 6, border: 'none',
                  background: 'var(--agent-action-gradient)', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                确认关联
              </button>
            </div>
          </div>
        </div>
      )}

      {previewImage?.url && createPortal(
        <div style={styles.previewMask} onClick={() => setPreviewImage(null)}>
          <div ref={previewDialogRef} role="dialog" aria-modal="true" aria-label="图片预览" style={styles.previewDialog} onClick={e => e.stopPropagation()} onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setPreviewImage(null); }
            if (event.key === 'Tab') { event.preventDefault(); previewDialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus(); }
          }}>
            <img src={previewImage.url} alt={previewImage.name} style={styles.previewImage} />
            <div style={styles.previewFooter}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{previewImage.name}</span>
              <button onClick={() => setPreviewImage(null)} style={styles.previewClose}>关闭</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};

const styles: Record<string, React.CSSProperties> = {
  wrapperCentered: {
    width: '100%',
    maxWidth: HOMEPAGE_CONTENT_MAX_WIDTH,
    margin: '0 auto',
  },
  wrapperBottom: {
    width: '100%',
  },
  container: {
    background: '#FFFFFF',
    borderRadius: 16,
    border: '1px solid #E2E8F0',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    padding: '20px 24px 16px',
    minWidth: 320,
    transition: 'border 0.15s, background 0.15s, box-shadow 0.15s',
  },
  containerCentered: {
    padding: '16px 24px 13px',
  },
  homepagePromptRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    marginTop: 19,
  },
  homepagePromptLabel: {
    color: '#718096',
    fontSize: 14,
    fontWeight: 400,
    whiteSpace: 'nowrap',
  },
  homepagePromptChips: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
    flex: '1 1 560px',
    minWidth: 0,
  },
  homepagePromptChip: {
    height: 36,
    padding: '0 20px',
    border: 'none',
    borderRadius: 18,
    background: 'rgba(15, 23, 42, 0.035)',
    color: '#66768E',
    fontSize: 14,
    fontWeight: 400,
    boxShadow: 'none',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
  },
  homepagePromptRefresh: {
    height: 28,
    marginLeft: 'auto',
    padding: 0,
    borderRadius: 999,
    border: 'none',
    background: 'transparent',
    color: '#718096',
    fontSize: 13,
    fontWeight: 400,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    boxShadow: 'none',
    flexShrink: 0,
    transition: 'background 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease',
  },
  dragHint: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    marginBottom: 10,
    borderRadius: 10,
    background: 'var(--agent-soft-strong)',
    color: 'var(--agent-primary-text)',
    fontSize: 13,
    fontWeight: 700,
  },
  annotationContext: {
    display: 'grid',
    gap: 8,
    marginBottom: 10,
    padding: '10px 11px',
    borderRadius: 12,
    border: '1px solid #BFE0FF',
    background: 'linear-gradient(135deg, #F0F8FF 0%, #F8FCFF 100%)',
  },
  annotationContextHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  annotationContextIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#FFFFFF',
    background: '#0274FC',
    flexShrink: 0,
  },
  annotationContextTitle: {
    minWidth: 0,
    color: '#0F3F72',
    fontSize: 12,
    fontWeight: 850,
  },
  annotationContextMeta: {
    color: '#71879D',
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  annotationContextClose: {
    marginLeft: 'auto',
    width: 26,
    height: 26,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    color: '#71879D',
    cursor: 'pointer',
    flexShrink: 0,
  },
  annotationContextList: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
    overflow: 'hidden',
  },
  annotationContextItem: {
    minWidth: 0,
    maxWidth: 190,
    height: 26,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '0 9px 0 6px',
    borderRadius: 8,
    border: '1px solid #D6E9FA',
    background: '#FFFFFF',
    color: '#49647E',
    fontSize: 12,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  annotationContextThumb: {
    width: 34,
    height: 20,
    borderRadius: 4,
    objectFit: 'cover',
    border: '1px solid #D6E9FA',
    flexShrink: 0,
  },
  annotationContextMore: {
    color: '#0759C9',
    fontSize: 12,
    fontWeight: 800,
    flexShrink: 0,
  },
  scenePickerPanel: {
    display: 'grid',
    gap: 10,
    marginBottom: 10,
    padding: 12,
    borderRadius: 13,
    border: '1px solid #CFDCEA',
    background: '#F8FBFE',
  },
  scenePickerHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  scenePickerTitle: {
    display: 'block',
    color: '#172B45',
    fontSize: 13,
    fontWeight: 850,
  },
  scenePickerHint: {
    display: 'block',
    marginTop: 2,
    color: '#73859A',
    fontSize: 12,
  },
  scenePickerCount: {
    padding: '3px 8px',
    borderRadius: 999,
    background: '#EAF4FF',
    color: '#0759C9',
    fontSize: 12,
    fontWeight: 800,
    whiteSpace: 'nowrap',
  },
  scenePickerList: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 6,
    maxHeight: 118,
    overflowY: 'auto',
    paddingRight: 2,
  },
  scenePickerItem: {
    minWidth: 0,
    height: 36,
    display: 'grid',
    gridTemplateColumns: '18px 20px minmax(0, 1fr)',
    alignItems: 'center',
    gap: 6,
    padding: '0 8px',
    borderRadius: 9,
    border: '1px solid #DFE7F0',
    background: '#FFFFFF',
    color: '#50657B',
    cursor: 'pointer',
    textAlign: 'left',
  },
  scenePickerItemSelected: {
    borderColor: '#8CCBFF',
    background: '#EEF8FF',
    color: '#0B579E',
  },
  scenePickerCheck: {
    width: 16,
    height: 16,
    borderRadius: 5,
    border: '1px solid #BBCADA',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#FFFFFF',
  },
  scenePickerCheckSelected: {
    borderColor: '#0274FC',
    background: '#0274FC',
  },
  scenePickerNumber: {
    color: '#8A9BAD',
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
  },
  scenePickerName: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 12,
    fontWeight: 750,
  },
  scenePickerFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
  },
  scenePickerDone: {
    height: 31,
    padding: '0 13px',
    borderRadius: 9,
    border: 'none',
    background: '#0274FC',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
  },
  sceneEditPanel: {
    display: 'grid',
    gap: 8,
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    border: '1px solid #D6E5F3',
    background: '#F8FBFE',
  },
  sceneEditHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    color: '#31516F',
    fontSize: 12,
    fontWeight: 850,
  },
  sceneEditChange: {
    padding: 0,
    border: 'none',
    background: 'transparent',
    color: '#0274FC',
    fontSize: 12,
    fontWeight: 750,
    cursor: 'pointer',
  },
  sceneEditList: {
    display: 'grid',
    gap: 8,
    maxHeight: 260,
    overflowY: 'auto',
  },
  sceneEditRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 26px',
    alignItems: 'start',
    gap: 6,
    minWidth: 0,
  },
  sceneEditLabel: {
    gridColumn: '1',
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  sceneEditBadge: {
    width: 22,
    height: 22,
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#EAF4FF',
    color: '#0759C9',
    fontSize: 12,
    fontWeight: 850,
  },
  sceneEditName: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: '#405B75',
    fontSize: 12,
    fontWeight: 750,
  },
  sceneEditComposer: {
    gridColumn: '1 / -1',
    minWidth: 0,
    borderRadius: 8,
    border: '1px solid #D8E3EE',
    background: '#FFFFFF',
  },
  sceneEditInput: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    minWidth: 0,
    minHeight: 54,
    padding: '8px 10px',
    borderRadius: 8,
    border: 'none',
    outline: 'none',
    background: '#FFFFFF',
    color: '#172B45',
    fontSize: 12,
    lineHeight: '18px',
    resize: 'none',
  },
  sceneEditReferenceRow: {
    padding: '12px 10px 2px',
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sceneEditReferenceThumb: {
    position: 'relative',
    width: 42,
    height: 34,
    borderRadius: 6,
    overflow: 'visible',
    border: '1px solid #CFE1F3',
    background: '#FFFFFF',
  },
  sceneEditToolbar: {
    display: 'flex',
    padding: '0 6px 4px',
  },
  sceneEditRemove: {
    gridColumn: '2',
    gridRow: '1',
    width: 26,
    height: 26,
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    color: '#8A9BAD',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  scenePickerEntry: {
    height: 34,
    padding: '0 9px',
    borderRadius: 9,
    border: '1px solid #DCE5EE',
    background: '#FFFFFF',
    color: '#60758B',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 750,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  scenePickerEntryActive: {
    borderColor: '#8CCBFF',
    background: '#EEF8FF',
    color: '#0759C9',
  },
  scenePickerEntryCount: {
    minWidth: 18,
    height: 18,
    padding: '0 5px',
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0274FC',
    color: '#FFFFFF',
    fontSize: 12,
  },
  attachmentGroups: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
    padding: '2px 0 8px',
    marginBottom: 2,
  },
  lockedAttachmentList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    paddingBottom: 10,
  },
  lockedAttachmentItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 12,
    border: '1px solid var(--agent-border)',
    background: 'linear-gradient(135deg, var(--agent-soft), #EFF6FF)',
    cursor: 'default',
  },
  lockedAttachmentIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--agent-primary-text)',
    background: 'var(--agent-soft-strong)',
    flexShrink: 0,
  },
  lockedAttachmentBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
    flex: 1,
  },
  lockedAttachmentName: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: 850,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  lockedAttachmentMeta: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: 650,
  },
  lockedBadge: {
    flexShrink: 0,
    height: 24,
    padding: '0 8px',
    borderRadius: 999,
    background: '#FFFFFF',
    color: 'var(--agent-secondary-text)',
    border: '1px solid var(--agent-border)',
    fontSize: 12,
    fontWeight: 850,
    lineHeight: '24px',
  },
  attachmentGroup: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    minWidth: 0,
  },
  attachmentGroupLabel: {
    height: 22,
    padding: '0 7px',
    borderRadius: 999,
    background: '#F1F5F9',
    color: '#64748B',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: '22px',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    marginTop: 4,
  },
  attachmentTray: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  documentTypeBadge: {
    width: 34,
    height: 22,
    borderRadius: 5,
    border: '1px solid #E2E8F0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 0,
    flexShrink: 0,
  },
  documentName: {
    flex: 1,
    minWidth: 0,
    color: '#334155',
    fontSize: 12,
    fontWeight: 600,
    lineHeight: '16px',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    wordBreak: 'break-all',
  },
  orderBadge: {
    position: 'absolute',
    left: 3,
    top: 3,
    minWidth: 16,
    height: 16,
    padding: '0 4px',
    borderRadius: 999,
    background: 'rgba(15, 23, 42, 0.62)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: '16px',
    textAlign: 'center',
    zIndex: 2,
    pointerEvents: 'none',
  },
  textareaWrap: {
    position: 'relative',
    width: '100%',
  },
  rotatingPlaceholder: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: 24,
    overflow: 'hidden',
    color: '#94A3B8',
    fontSize: 15,
    lineHeight: '24px',
    pointerEvents: 'none',
    zIndex: 1,
  },
  rotatingPlaceholderTrack: {
    display: 'flex',
    flexDirection: 'column',
  },
  rotatingPlaceholderItem: {
    height: 24,
    lineHeight: '24px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  textarea: {
    width: '100%',
    border: 'none',
    outline: 'none',
    fontSize: 15,
    lineHeight: 1.5,
    resize: 'none' as const,
    background: 'transparent',
    color: '#1E293B',
    overflowY: 'hidden',
  },
  textareaCentered: {
    minHeight: 56,
  },
  textareaWithStructuredDraft: {
    marginTop: 10,
    padding: '10px 12px',
    borderRadius: 12,
    border: '1px dashed #CBD5E1',
    background: '#F8FAFC',
    color: '#64748B',
    fontSize: 13,
    lineHeight: 1.55,
  },
  structuredDraftPanel: {
    display: 'grid',
    gap: 9,
    marginBottom: 10,
    padding: 14,
    borderRadius: 12,
    border: '1px solid var(--agent-border)',
    background: 'linear-gradient(135deg, var(--agent-soft-strong), #FFFFFF 78%)',
  },
  structuredDraftTop: {
    display: 'grid',
    gap: 4,
  },
  structuredDraftLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    width: 'fit-content',
    padding: '4px 9px',
    borderRadius: 10,
    background: '#FFFFFF',
    color: 'var(--agent-primary-text)',
    border: '1px solid var(--agent-border)',
    fontSize: 13,
    fontWeight: 900,
  },
  structuredDraftHint: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 1.45,
  },
  structuredFieldLabel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  structuredFieldName: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: 900,
  },
  structuredRequired: {
    padding: '2px 7px',
    borderRadius: 8,
    background: 'var(--agent-action-soft)',
    color: 'var(--agent-action-text)',
    fontSize: 12,
    fontWeight: 850,
  },
  teachingContentTextarea: {
    width: '100%',
    minHeight: 92,
    padding: '12px 13px',
    borderRadius: 10,
    border: '1px solid var(--agent-border)',
    outline: 'none',
    background: '#FFFFFF',
    color: '#0F172A',
    fontSize: 15,
    lineHeight: 1.55,
    resize: 'vertical' as const,
    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.72)',
  },
  appliedPlaywayCard: {
    padding: 10,
    borderRadius: 10,
    background: '#FFFFFF',
    border: '1px solid var(--agent-border)',
  },
  appliedPlaywayHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  appliedPlaywayTitleGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    flex: 1,
    flexWrap: 'wrap' as const,
  },
  appliedPlaywayName: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: 900,
  },
  appliedPlaywayMeta: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: 750,
    whiteSpace: 'nowrap',
  },
  clearAppliedPlaywayButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 26,
    padding: '0 9px',
    borderRadius: 9,
    border: '1px solid #BFE9F5',
    background: '#F1FAFF',
    color: 'var(--agent-primary-text)',
    fontSize: 12,
    fontWeight: 850,
    cursor: 'pointer',
    flexShrink: 0,
    marginLeft: 'auto',
  },
  appliedPlaywayBody: {
    marginTop: 4,
  },
  appliedPlaywayFlow: {
    color: 'var(--agent-primary-text)',
    fontSize: 12,
    fontWeight: 850,
    lineHeight: 1.5,
  },
  appliedPlaywayHint: {
    minWidth: 0,
    flex: 1,
    color: '#64748B',
    fontSize: 12,
    lineHeight: 1.45,
  },
  appliedPlaywayHintRow: {
    marginTop: 5,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  promptPreviewBox: {
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    background: 'rgba(255,255,255,0.78)',
    overflow: 'hidden',
  },
  promptPreviewToggle: {
    width: '100%',
    minHeight: 38,
    padding: '0 11px',
    border: 'none',
    background: 'transparent',
    display: 'grid',
    gridTemplateColumns: 'auto 1fr auto',
    alignItems: 'center',
    gap: 8,
    color: '#334155',
    fontSize: 12,
    fontWeight: 850,
    cursor: 'pointer',
    textAlign: 'left' as const,
  },
  promptPreviewMeta: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: 650,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  markdownPreviewText: {
    maxHeight: 'none',
    overflowY: 'visible' as const,
    padding: '10px 12px 12px',
    color: '#334155',
    fontSize: 12,
    lineHeight: 1.55,
    fontFamily: 'inherit',
  },
  promptTemplateContent: {
    borderTop: '1px solid #E2E8F0',
    maxHeight: 260,
    overflowY: 'auto' as const,
    overflowX: 'hidden' as const,
  },
  markdownH1: {
    margin: '0 0 8px',
    color: '#0F172A',
    fontSize: 16,
    lineHeight: 1.3,
    fontWeight: 950,
  },
  markdownH2: {
    margin: '10px 0 6px',
    color: '#0F172A',
    fontSize: 14,
    lineHeight: 1.35,
    fontWeight: 950,
  },
  markdownH3: {
    margin: '9px 0 5px',
    color: '#0F172A',
    fontSize: 13,
    lineHeight: 1.35,
    fontWeight: 900,
  },
  markdownH4: {
    margin: '8px 0 4px',
    color: '#0F172A',
    fontSize: 12,
    lineHeight: 1.35,
    fontWeight: 900,
  },
  markdownParagraph: {
    margin: '0 0 8px',
    color: '#475569',
    fontSize: 12,
    lineHeight: 1.62,
  },
  markdownQuote: {
    margin: '0 0 8px',
    padding: '8px 10px',
    borderRadius: 9,
    borderLeft: '3px solid var(--agent-primary)',
    background: 'rgba(14, 165, 156, 0.08)',
    color: '#334155',
    fontSize: 12,
    lineHeight: 1.6,
    fontStyle: 'normal',
  },
  markdownList: {
    margin: '0 0 8px',
    paddingLeft: 18,
    color: '#475569',
    fontSize: 12,
    lineHeight: 1.58,
  },
  markdownListItem: {
    margin: '2px 0',
  },
  markdownCodeBlock: {
    margin: '0 0 8px',
    padding: '9px 10px',
    borderRadius: 9,
    background: '#0F172A',
    color: '#E2E8F0',
    overflowX: 'auto' as const,
    whiteSpace: 'pre-wrap' as const,
    fontSize: 12,
    lineHeight: 1.55,
    fontFamily: 'SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  markdownInlineCode: {
    padding: '1px 4px',
    borderRadius: 5,
    background: '#F1F5F9',
    color: '#0F766E',
    fontSize: 12,
    fontFamily: 'SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  markdownHr: {
    margin: '10px 0',
    border: 'none',
    borderTop: '1px solid #E2E8F0',
  },
  markdownTableWrap: {
    margin: '0 0 8px',
    overflowX: 'auto' as const,
    border: '1px solid #E2E8F0',
    borderRadius: 9,
    background: '#FFFFFF',
  },
  markdownTable: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: 12,
    lineHeight: 1.45,
  },
  markdownTh: {
    padding: '7px 8px',
    background: '#F8FAFC',
    color: '#0F172A',
    fontWeight: 900,
    textAlign: 'left' as const,
    borderBottom: '1px solid #E2E8F0',
    whiteSpace: 'nowrap' as const,
  },
  markdownTd: {
    padding: '7px 8px',
    color: '#475569',
    borderTop: '1px solid #EEF2F7',
    verticalAlign: 'top' as const,
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  toolGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  tooltipAnchor: {
    position: 'relative',
    display: 'inline-flex',
  },
  uploadTooltip: {
    position: 'absolute',
    left: 0,
    bottom: 40,
    zIndex: 30,
    width: 190,
    padding: '9px 11px',
    borderRadius: 9,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(15, 23, 42, 0.94)',
    color: '#FFFFFF',
    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.18)',
    backdropFilter: 'blur(10px)',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: 1.7,
    pointerEvents: 'none',
    whiteSpace: 'normal',
  },
  uploadTooltipArrow: {
    position: 'absolute',
    left: 16,
    bottom: -5,
    width: 10,
    height: 10,
    background: 'rgba(15, 23, 42, 0.94)',
    transform: 'rotate(45deg)',
    borderRight: '1px solid rgba(255, 255, 255, 0.08)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  iconBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'none',
    border: 'none',
    color: '#64748B',
    cursor: 'pointer',
    transition: 'color 0.15s, background 0.15s',
  },
  sendBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 10,
    border: 'none',
    boxShadow: '0 8px 18px var(--agent-shadow)',
    transition: 'background 0.15s, transform 0.15s',
  },
  previewMask: {
    position: 'fixed',
    inset: 0,
    zIndex: 24000,
    background: 'rgba(15, 23, 42, 0.62)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  previewDialog: {
    maxWidth: '78vw',
    maxHeight: '84vh',
    background: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 24px 80px rgba(15, 23, 42, 0.28)',
  },
  previewImage: {
    display: 'block',
    maxWidth: '78vw',
    maxHeight: '74vh',
    objectFit: 'contain',
  },
  previewFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '10px 12px',
    fontSize: 13,
    color: '#334155',
    borderTop: '1px solid #E2E8F0',
  },
  previewClose: {
    border: 'none',
    borderRadius: 6,
    padding: '6px 12px',
    background: 'var(--agent-primary)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    flexShrink: 0,
  },
};

export default ChatInput;
