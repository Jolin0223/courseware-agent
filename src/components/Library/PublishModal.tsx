import {autoReviewEnabled,useReports, recommended} from '../NextVersion/reviewState';
import {useVideoCoursewareStore} from '../../store/videoCoursewareStore';
import {useUIStore} from '../../store/uiStore';
import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { X, Search, ChevronRight, ChevronDown, Check, Wand2, Loader2 } from 'lucide-react';
import { mockCoursewares } from '../../data/mockCoursewares';
import { useCoursewareStore } from '../../store/coursewareStore';
import { knowledgeTagTree, autoTagByTitle, getTagLabel } from '../../data/knowledgeTags';
import type { KnowledgeTag } from '../../data/knowledgeTags';
import toast from '../../utils/toast';
import { formatLocalDateTime } from '../../utils/dateTime';

const subjects = [
  '双语故事表演', '脑力与思维', '博文妙笔',
  '语文', '创客', '美术', '思辨与口才',
  '机器人', '编程', '书法', '数学', '英语', '顾问通识', '系统工具',
];

const grades = [
  'S1', 'S2', 'S3',
  '一年级', '二年级', '三年级',
  '四年级', '五年级', '六年级',
];

const publishScopes = [
  { key: 'group', label: '集团资源库', hint: '全国/集团老师可见' },
  { key: 'school', label: '校本资源库', hint: '按学校沉淀校本内容' },
  { key: 'personal', label: '个人资源库', hint: '仅自己可见' },
] as const;

const schools = ['北京学校', '上海学校', '广州学校', '武汉学校', '天津学校', '西安学校', '南京学校', '深圳学校'];

type PublishMode = 'publish' | 'update' | 'new-game';
type PublishScope = 'group' | 'school' | 'personal';
type PublishUpdateResult = 'success' | 'failure';

type AutoTagStatus = 'idle' | 'loading' | 'ready';

type AutoTagCacheItem = {
  resourceTags: string[];
  contentTags: string[];
  hasManualTagEdit?: boolean;
  hasManualResourceTagEdit?: boolean;
  hasManualContentTagEdit?: boolean;
};

type AutoTagTarget = 'resource' | 'content' | 'all';
type RetagConfirmAnchor = 'resource' | 'content';

const AUTO_TAG_CACHE_KEY = 'ai-courseware-publish-auto-tags-v5';
const DEMO_INVALID_TAG_ID = 'demo-iteach-deleted-tag';
const DEMO_INVALID_TAG_LABEL = '水果';

const readAutoTagCache = (): Record<string, AutoTagCacheItem> => {
  try {
    const raw = window.localStorage.getItem(AUTO_TAG_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const writeAutoTagCache = (cache: Record<string, AutoTagCacheItem>) => {
  try {
    window.localStorage.setItem(AUTO_TAG_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // localStorage may be unavailable in private browser contexts.
  }
};

const cloneTagTree = (nodes: KnowledgeTag[]): KnowledgeTag[] => nodes.map(node => ({
  ...node,
  children: node.children ? cloneTagTree(node.children) : undefined,
}));

const getSubjectTree = (subject: string) => {
  const subjectMap: Record<string, string> = {
    '语文': 'chinese', '数学': 'math', '英语': 'english', '科学': 'science',
  };
  const matchId = subjectMap[subject];
  if (!matchId) return cloneTagTree(knowledgeTagTree);
  const matched = knowledgeTagTree.find(n => n.id === matchId);
  return matched ? cloneTagTree(matched.children || []) : cloneTagTree(knowledgeTagTree);
};

const fetchGroupKnowledgeTree = async (subject: string) => getSubjectTree(subject);

const fetchSchoolTagTree = async (schoolName: string, subject: string) => {
  const tree = getSubjectTree(subject);
  if (subject === '英语') {
    tree.push({
      id: `school-${schoolName}-english-oral`,
      label: '校本口语表达',
      children: [
        { id: `school-${schoolName}-english-oral-read`, label: '跟读表达' },
        { id: `school-${schoolName}-english-oral-listen`, label: '听说联动' },
      ],
    });
  }
  return tree;
};

const getTagLabelFromTree = (id: string, tree: KnowledgeTag[]): string | null => {
  for (const node of tree) {
    if (node.id === id) return node.label;
    if (node.children) {
      const found = getTagLabelFromTree(id, node.children);
      if (found) return found;
    }
  }
  return null;
};

const getDisplayTagLabel = (id: string, tree: KnowledgeTag[]) => (
  id === DEMO_INVALID_TAG_ID
    ? DEMO_INVALID_TAG_LABEL
    : getTagLabelFromTree(id, tree) || getTagLabel(id) || id
);

const collectTagIds = (nodes: KnowledgeTag[], ids = new Set<string>()) => {
  nodes.forEach(node => {
    ids.add(node.id);
    if (node.children) collectTagIds(node.children, ids);
  });
  return ids;
};

const getPermissionKey = (scope: PublishScope, subject: string, schoolName?: string) => (
  scope === 'school' ? `${scope}:${schoolName || 'unknown'}:${subject}` : `${scope}:${subject}`
);

const getAutoTagCacheKey = (coursewareId: number, scope: PublishScope, subject: string, schoolName?: string) => (
  `${coursewareId}:${getPermissionKey(scope, subject, schoolName)}`
);

const inferContentTags = (title: string, subject: string, htmlContent = ''): string[] => {
  const text = `${title} ${subject} ${htmlContent.slice(0, 20000)}`.toLowerCase();
  const tags = new Set<string>();

  if (/闯关|关卡|adventure|level|挑战/.test(text)) tags.add('闯关玩法');
  if (/跟读|朗读|口语|语音|read|speak|oral/.test(text)) tags.add('语音跟读');
  if (/果园|水果|fruit|garden/.test(text)) tags.add('果园视觉风格');
  if (/森林|动物|animal/.test(text)) tags.add('森林视觉风格');
  if (/配对|匹配|match/.test(text)) tags.add('配对玩法');
  if (/拼写|字母|letter|spell/.test(text)) tags.add('拼写练习');
  if (/颜色|color/.test(text)) tags.add('颜色认知');
  if (/数学|加法|减法|乘法|除法/.test(text)) tags.add('数感练习');

  if (tags.size === 0) {
    tags.add('互动练习');
    tags.add('轻游戏玩法');
  }

  return Array.from(tags).slice(0, 5);
};

const inferKnowledgeTags = (title: string, subject: string, tagTree: KnowledgeTag[], htmlContent = '') => {
  const sourceText = `${title} ${htmlContent.slice(0, 12000)}`.toLowerCase();
  const titleText = title.toLowerCase();
  const priorityTags: string[] = [];
  const findIdByLabel = (nodes: KnowledgeTag[], label: string): string | null => {
    for (const node of nodes) {
      if (node.label === label) return node.id;
      if (node.children) {
        const found = findIdByLabel(node.children, label);
        if (found) return found;
      }
    }
    return null;
  };

  if (subject === '英语') {
    if (/水果|fruit/.test(titleText)) priorityTags.push('english-words-fruit');
    if (/动物|animal/.test(titleText)) priorityTags.push('english-words-animal');
    if (/颜色|color/.test(titleText)) priorityTags.push('english-words-color');
    if (/身体|body/.test(titleText)) priorityTags.push('english-words-body');
    if (/跟读|朗读|口语|read|speak|oral/.test(sourceText)) {
      const oralReadId = findIdByLabel(tagTree, '跟读表达');
      if (oralReadId) priorityTags.push(oralReadId);
    }
  }

  const autoTags = priorityTags.length > 0
    ? priorityTags
    : autoTagByTitle(title, subject);
  const availableIds = new Set<string>();
  const collectIds = (nodes: KnowledgeTag[]) => {
    nodes.forEach(node => {
      availableIds.add(node.id);
      if (node.children) collectIds(node.children);
    });
  };
  collectIds(tagTree);
  return Array.from(new Set(autoTags.filter(id => availableIds.has(id)))).slice(0, 4);
};

interface UpdateTargetOption {
  id: string;
  name: string;
  currentSessionNumber?: number;
  nextSessionNumber?: number;
  urlLabel?: string;
  resourceScope?: PublishScope;
  schoolName?: string;
  subject?: string;
}

interface PublishModalProps {
  coursewareId: number;
  onClose: () => void;
  onPublishSuccess?: (payload?: {
    mode: PublishMode;
    result?: PublishUpdateResult;
    scopeLabel: string;
    jobId?: string;
    resourceVersion?: string;
  }) => void;
  mode?: PublishMode;
  updateTargets?: UpdateTargetOption[];
  selectedUpdateTargetId?: string | null;
  onUpdateTargetChange?: (id: string) => void;
}

export default function PublishModal({
  coursewareId,
  onClose,
  onPublishSuccess,
  mode = 'publish',
  updateTargets = [],
  selectedUpdateTargetId,
  onUpdateTargetChange,
}: PublishModalProps) {
  const { coursewares, addCourseware, updateCourseware } = useCoursewareStore();

  const courseware = useMemo(() => {
    return coursewares.find(c => c.id === coursewareId)
      || mockCoursewares.find(c => c.id === coursewareId);
  }, [coursewareId, coursewares]);
  const reviewProject=useVideoCoursewareStore(s=>courseware?.videoProjectId?s.projects[courseware.videoProjectId]:undefined);
  const review=useReports(s=>reviewProject?s.reports[`${reviewProject.id}:${reviewProject.revision}`]:undefined);
  const reviewAttention=review && !review.submitted ? review.itemIds.filter(recommended).length : 0;
  const coursewareHtmlContent = courseware?.htmlContent;

  const [title, setTitle] = useState(courseware?.title || '');
  const [publishScope, setPublishScope] = useState<PublishScope>(courseware?.resourceScope || 'school');
  const [selectedSchool, setSelectedSchool] = useState(courseware?.schoolName || '广州学校');
  const [subject, setSubject] = useState(courseware?.subject || '语文');
  const [grade, setGrade] = useState(courseware?.grade || '一年级');
  const [selectedTags, setSelectedTags] = useState<string[]>(() =>
    autoTagByTitle(courseware?.title || '', courseware?.subject || '')
  );
  const [contentTags, setContentTags] = useState<string[]>(['闯关玩法', '语音跟读', '果园视觉风格']);
  const [resourceTagTree, setResourceTagTree] = useState<KnowledgeTag[]>(() => getSubjectTree(courseware?.subject || '语文'));
  const [resourceAutoTagStatus, setResourceAutoTagStatus] = useState<AutoTagStatus>('idle');
  const [contentAutoTagStatus, setContentAutoTagStatus] = useState<AutoTagStatus>('idle');
  const [autoTagCache, setAutoTagCache] = useState<Record<string, AutoTagCacheItem>>(() => readAutoTagCache());
  const [hasManualResourceTagEdit, setHasManualResourceTagEdit] = useState(false);
  const [hasManualContentTagEdit, setHasManualContentTagEdit] = useState(false);
  const [confirmRetagOpen, setConfirmRetagOpen] = useState(false);
  const [confirmRetagAnchor, setConfirmRetagAnchor] = useState<RetagConfirmAnchor | null>(null);
  const [demoInvalidTagDismissed, setDemoInvalidTagDismissed] = useState(false);
  const [contentTagInput, setContentTagInput] = useState('');
  const [editingContentTagIndex, setEditingContentTagIndex] = useState<number | null>(null);
  const [editingContentTagValue, setEditingContentTagValue] = useState('');
  const [tagSearch, setTagSearch] = useState('');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    const autoTags = autoTagByTitle(courseware?.title || '', courseware?.subject || '');
    const expandParents = (nodes: KnowledgeTag[], parents: string[]) => {
      for (const node of nodes) {
        if (autoTags.includes(node.id)) {
          parents.forEach(p => initial.add(p));
        }
        if (node.children) {
          expandParents(node.children, [...parents, node.id]);
        }
      }
    };
    expandParents(knowledgeTagTree, []);
    return initial;
  });
  const tagDropdownRef = useRef<HTMLDivElement>(null);
  const schoolDropdownRef = useRef<HTMLDivElement>(null);
  const updateTargetDropdownRef = useRef<HTMLDivElement>(null);
  const selectedTagsRef = useRef(selectedTags);
  const contentTagsRef = useRef(contentTags);
  const resourceTagTreeRef = useRef(resourceTagTree);
  const autoTagCacheRef = useRef(autoTagCache);
  const hasManualResourceTagEditRef = useRef(hasManualResourceTagEdit);
  const hasManualContentTagEditRef = useRef(hasManualContentTagEdit);
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [schoolDropdownOpen, setSchoolDropdownOpen] = useState(false);
  const [updateTargetDropdownOpen, setUpdateTargetDropdownOpen] = useState(false);
  const [hoveredScope, setHoveredScope] = useState<PublishScope | null>(null);
  const [hoveredSubject, setHoveredSubject] = useState<string | null>(null);
  const [hoveredGrade, setHoveredGrade] = useState<string | null>(null);
  const [schoolSelectHovered, setSchoolSelectHovered] = useState(false);
  const [updateTargetHovered, setUpdateTargetHovered] = useState(false);
  const [tagSelectorHovered, setTagSelectorHovered] = useState(false);
  const isUpdateMode = mode === 'update';
  const shouldDemoInvalidTag = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('demoInvalidTag') === '1';
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    selectedTagsRef.current = selectedTags;
  }, [selectedTags]);

  useEffect(() => {
    contentTagsRef.current = contentTags;
  }, [contentTags]);

  useEffect(() => {
    resourceTagTreeRef.current = resourceTagTree;
  }, [resourceTagTree]);

  useEffect(() => {
    autoTagCacheRef.current = autoTagCache;
  }, [autoTagCache]);

  useEffect(() => {
    hasManualResourceTagEditRef.current = hasManualResourceTagEdit;
  }, [hasManualResourceTagEdit]);

  useEffect(() => {
    hasManualContentTagEditRef.current = hasManualContentTagEdit;
  }, [hasManualContentTagEdit]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target as Node)) {
        setTagDropdownOpen(false);
      }
      if (schoolDropdownRef.current && !schoolDropdownRef.current.contains(e.target as Node)) {
        setSchoolDropdownOpen(false);
      }
      if (updateTargetDropdownRef.current && !updateTargetDropdownRef.current.contains(e.target as Node)) {
        setUpdateTargetDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (publishScope === 'personal') {
      setTagDropdownOpen(false);
      setTagSearch('');
    }
  }, [publishScope]);

  useEffect(() => {
    if (!shouldDemoInvalidTag || demoInvalidTagDismissed || publishScope === 'personal') return;
    setSelectedTags(prev => (
      prev.includes(DEMO_INVALID_TAG_ID) ? prev : [DEMO_INVALID_TAG_ID, ...prev]
    ));
  }, [demoInvalidTagDismissed, publishScope, shouldDemoInvalidTag]);

  const activeAutoTagCacheKey = useMemo(
    () => getAutoTagCacheKey(coursewareId, publishScope, subject, selectedSchool),
    [coursewareId, publishScope, selectedSchool, subject],
  );
  const validResourceTagIds = useMemo(() => collectTagIds(resourceTagTree), [resourceTagTree]);
  const invalidSelectedTagIds = useMemo(
    () => publishScope === 'personal' ? [] : selectedTags.filter(tagId => !validResourceTagIds.has(tagId)),
    [publishScope, selectedTags, validResourceTagIds],
  );

  const runAutoTag = useCallback(async (options: { silent?: boolean; target?: AutoTagTarget } = {}) => {
    const target = options.target || 'all';
    const shouldTagResource = target === 'resource' || target === 'all';
    const shouldTagContent = target === 'content' || target === 'all';
    if (shouldTagResource && publishScope !== 'personal') {
      setResourceAutoTagStatus('loading');
    }
    if (shouldTagContent) {
      setContentAutoTagStatus('loading');
    }
    try {
      const nextTree = shouldTagResource && publishScope !== 'personal'
        ? publishScope === 'school'
          ? await fetchSchoolTagTree(selectedSchool, subject)
          : await fetchGroupKnowledgeTree(subject)
        : resourceTagTreeRef.current;
      const nextResourceTags = shouldTagResource && publishScope !== 'personal'
        ? inferKnowledgeTags(title, subject, nextTree, coursewareHtmlContent)
        : selectedTagsRef.current;
      const nextContentTags = shouldTagContent
        ? inferContentTags(title, subject, coursewareHtmlContent)
        : contentTagsRef.current;

      await new Promise(resolve => window.setTimeout(resolve, options.silent ? 0 : 650));
      if (shouldTagResource && publishScope !== 'personal') {
        setResourceTagTree(nextTree);
        setSelectedTags(nextResourceTags);
        setHasManualResourceTagEdit(false);
        setResourceAutoTagStatus('ready');
      }
      if (shouldTagContent) {
        setContentTags(nextContentTags);
        setHasManualContentTagEdit(false);
        setContentAutoTagStatus('ready');
      }
      if (!options.silent) {
        toast('AI智能打标完成~如有问题可人工修改。');
      }

      const nextCache = {
        ...autoTagCacheRef.current,
        [activeAutoTagCacheKey]: {
          resourceTags: publishScope === 'personal' ? [] : nextResourceTags,
          contentTags: nextContentTags,
          hasManualTagEdit: false,
          hasManualResourceTagEdit: shouldTagResource ? false : hasManualResourceTagEditRef.current,
          hasManualContentTagEdit: shouldTagContent ? false : hasManualContentTagEditRef.current,
        },
      };
      autoTagCacheRef.current = nextCache;
      setAutoTagCache(nextCache);
      writeAutoTagCache(nextCache);
    } catch {
      if (shouldTagResource && publishScope !== 'personal') {
        setResourceAutoTagStatus('idle');
      }
      if (shouldTagContent) {
        setContentAutoTagStatus('idle');
      }
      if (!options.silent) {
        toast('AI智能打标失败，已保留当前标签，请稍后重试或手动修改。');
      }
    }
  }, [
    activeAutoTagCacheKey,
    coursewareHtmlContent,
    publishScope,
    selectedSchool,
    subject,
    title,
  ]);

  const handleAutoTagClick = useCallback((target: RetagConfirmAnchor) => {
    const currentStatus = target === 'resource' ? resourceAutoTagStatus : contentAutoTagStatus;
    const hasManualEdit = target === 'resource' ? hasManualResourceTagEdit : hasManualContentTagEdit;
    if (currentStatus === 'loading') return;
    if (hasManualEdit) {
      setConfirmRetagAnchor(target);
      setConfirmRetagOpen(true);
      return;
    }
    runAutoTag({ target });
  }, [
    contentAutoTagStatus,
    hasManualContentTagEdit,
    hasManualResourceTagEdit,
    resourceAutoTagStatus,
    runAutoTag,
  ]);

  const updateCurrentTagCache = useCallback((
    nextResourceTags: string[],
    nextContentTags: string[],
    manualEdited: Partial<Pick<AutoTagCacheItem, 'hasManualResourceTagEdit' | 'hasManualContentTagEdit'>> = {},
  ) => {
    const nextHasManualResourceTagEdit = manualEdited.hasManualResourceTagEdit ?? hasManualResourceTagEditRef.current;
    const nextHasManualContentTagEdit = manualEdited.hasManualContentTagEdit ?? hasManualContentTagEditRef.current;
    const nextCache = {
      ...autoTagCacheRef.current,
      [activeAutoTagCacheKey]: {
        resourceTags: publishScope === 'personal' ? [] : nextResourceTags,
        contentTags: nextContentTags,
        hasManualTagEdit: nextHasManualResourceTagEdit || nextHasManualContentTagEdit,
        hasManualResourceTagEdit: nextHasManualResourceTagEdit,
        hasManualContentTagEdit: nextHasManualContentTagEdit,
      },
    };
    autoTagCacheRef.current = nextCache;
    setAutoTagCache(nextCache);
    writeAutoTagCache(nextCache);
  }, [
    activeAutoTagCacheKey,
    publishScope,
  ]);

  useEffect(() => {
    let cancelled = false;
    const loadTree = async () => {
      const nextTree = publishScope === 'school'
        ? await fetchSchoolTagTree(selectedSchool, subject)
        : publishScope === 'group'
          ? await fetchGroupKnowledgeTree(subject)
          : [];
      if (!cancelled) setResourceTagTree(nextTree);
    };
    loadTree();
    return () => {
      cancelled = true;
    };
  }, [publishScope, selectedSchool, subject]);

  useEffect(() => {
    const cached = autoTagCache[activeAutoTagCacheKey];
    if (cached) {
      if (publishScope !== 'personal') {
        setSelectedTags(
          shouldDemoInvalidTag && !demoInvalidTagDismissed
            ? Array.from(new Set([DEMO_INVALID_TAG_ID, ...cached.resourceTags]))
            : cached.resourceTags,
        );
      }
      setContentTags(cached.contentTags);
      setHasManualResourceTagEdit(cached.hasManualResourceTagEdit ?? Boolean(cached.hasManualTagEdit));
      setHasManualContentTagEdit(cached.hasManualContentTagEdit ?? Boolean(cached.hasManualTagEdit));
      setResourceAutoTagStatus(publishScope === 'personal' ? 'idle' : 'ready');
      setContentAutoTagStatus('ready');
      return;
    }

    setHasManualResourceTagEdit(false);
    setHasManualContentTagEdit(false);
    setResourceAutoTagStatus(publishScope === 'personal' ? 'idle' : 'loading');
    setContentAutoTagStatus('loading');

    runAutoTag({
      silent: true,
      target: publishScope === 'personal' ? 'content' : 'all',
    });
  }, [activeAutoTagCacheKey, autoTagCache, demoInvalidTagDismissed, publishScope, runAutoTag, shouldDemoInvalidTag]);

  const toggleTag = useCallback((id: string) => {
    setHasManualResourceTagEdit(true);
    setSelectedTags(prev => {
      const next = prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id];
      updateCurrentTagCache(next, contentTags, { hasManualResourceTagEdit: true });
      return next;
    });
  }, [contentTags, updateCurrentTagCache]);

  const removeTag = useCallback((id: string) => {
    if (id === DEMO_INVALID_TAG_ID) {
      setDemoInvalidTagDismissed(true);
    }
    setHasManualResourceTagEdit(true);
    setSelectedTags(prev => {
      const next = prev.filter(t => t !== id);
      updateCurrentTagCache(next, contentTags, { hasManualResourceTagEdit: true });
      return next;
    });
  }, [contentTags, updateCurrentTagCache]);

  const addContentTag = useCallback((value: string) => {
    const next = value.trim();
    if (!next) return;
    setContentTags(prev => {
      if (prev.includes(next)) return prev;
      const nextTags = [...prev, next];
      setHasManualContentTagEdit(true);
      updateCurrentTagCache(selectedTags, nextTags, { hasManualContentTagEdit: true });
      return nextTags;
    });
    setContentTagInput('');
  }, [selectedTags, updateCurrentTagCache]);

  const removeContentTag = useCallback((index: number) => {
    setContentTags(prev => {
      const nextTags = prev.filter((_, i) => i !== index);
      setHasManualContentTagEdit(true);
      updateCurrentTagCache(selectedTags, nextTags, { hasManualContentTagEdit: true });
      return nextTags;
    });
    if (editingContentTagIndex === index) {
      setEditingContentTagIndex(null);
      setEditingContentTagValue('');
    }
  }, [editingContentTagIndex, selectedTags, updateCurrentTagCache]);

  const startEditContentTag = useCallback((index: number, value: string) => {
    setEditingContentTagIndex(index);
    setEditingContentTagValue(value);
  }, []);

  const commitEditContentTag = useCallback(() => {
    if (editingContentTagIndex === null) return;
    const next = editingContentTagValue.trim();
    setContentTags(prev => {
      const current = prev[editingContentTagIndex];
      const nextTags = next
        ? prev.map((tag, i) => i === editingContentTagIndex ? next : tag)
        : prev.filter((_, i) => i !== editingContentTagIndex);
      if (current !== next) {
        setHasManualContentTagEdit(true);
        updateCurrentTagCache(selectedTags, nextTags, { hasManualContentTagEdit: true });
      }
      return nextTags;
    });
    setEditingContentTagIndex(null);
    setEditingContentTagValue('');
  }, [editingContentTagIndex, editingContentTagValue, selectedTags, updateCurrentTagCache]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const filterTree = useCallback((nodes: KnowledgeTag[], query: string): KnowledgeTag[] => {
    if (!query) return nodes;
    const q = query.toLowerCase();
    return nodes.reduce<KnowledgeTag[]>((acc, node) => {
      if (node.label.toLowerCase().includes(q)) {
        acc.push(node);
      } else if (node.children) {
        const filtered = filterTree(node.children, query);
        if (filtered.length > 0) {
          acc.push({ ...node, children: filtered });
        }
      }
      return acc;
    }, []);
  }, []);

  const filteredTree = useMemo(() => filterTree(resourceTagTree, tagSearch), [tagSearch, filterTree, resourceTagTree]);
  const filteredSchools = useMemo(() => {
    const query = schoolSearch.trim().toLowerCase();
    if (!query) return schools;
    return schools.filter(school => school.toLowerCase().includes(query));
  }, [schoolSearch]);

  const modalTitle = mode === 'update' ? '替换' : mode === 'new-game' ? '发布' : '发布作品';
  const primaryText = mode === 'update' ? '确认替换' : '确认发布';
  const shouldShowUpdateTargets = mode === 'update' && updateTargets.length > 1;
  const selectedUpdateTarget = updateTargets.find(target => target.id === selectedUpdateTargetId) || updateTargets[0];
  const effectivePublishScope = isUpdateMode ? (selectedUpdateTarget?.resourceScope || publishScope) : publishScope;
  const effectiveSchoolName = effectivePublishScope === 'school'
    ? (isUpdateMode ? selectedUpdateTarget?.schoolName || selectedSchool : selectedSchool)
    : undefined;
  const effectiveSubject = isUpdateMode ? (selectedUpdateTarget?.subject || subject) : subject;
  const shouldShowResourceTags = effectivePublishScope !== 'personal';
  const resourceTagLabel = effectivePublishScope === 'school' ? '校本标签' : '知识点标签';
  const resourceTagPlaceholder = effectivePublishScope === 'school' ? '点击选择校本标签...' : '点击选择知识点标签...';
  const getScopeCardStyle = (active: boolean, hovered: boolean): React.CSSProperties => ({
    ...styles.scopeCard,
    ...(hovered && !active ? styles.choiceHover : {}),
    ...(active ? styles.scopeCardActive : {}),
    ...(hovered && active ? styles.choiceActiveHover : {}),
  });
  const getChipStyle = (active: boolean, hovered: boolean): React.CSSProperties => ({
    ...styles.chip,
    ...(hovered && !active ? styles.chipHover : {}),
    ...(active ? styles.chipActive : {}),
    ...(hovered && active ? styles.chipActiveHover : {}),
  });
  const getScopeLabel = (scope?: PublishScope) => publishScopes.find(item => item.key === scope)?.label || '资源库';
  const getUpdateTargetMeta = (target?: UpdateTargetOption) => {
    if (!target) return '';
    const scope = target.resourceScope || publishScope;
    const parts = [`原发布：${getScopeLabel(scope)}`];
    if (scope === 'school') {
      parts.push(target.schoolName || selectedSchool);
    }
    parts.push(target.subject || subject);
    return parts.join(' / ');
  };

  const handlePublish = () => {
    if (!title.trim()) {
      toast('请输入AI互动课件名称');
      return;
    }
    if (mode === 'update' && updateTargets.length > 1 && !selectedUpdateTargetId) {
      toast('请选择要替换的互动课件');
      return;
    }
    if (effectivePublishScope === 'school' && !effectiveSchoolName) {
      toast('请选择发布到哪个学校');
      return;
    }
    if (effectivePublishScope !== 'personal' && invalidSelectedTagIds.length > 0) {
      toast('当前标签已失效，请删除后重新选择标签');
      return;
    }
    const scopeLabel = publishScopes.find(item => item.key === effectivePublishScope)?.label || '资源库';
    if (mode === 'update') {
      onPublishSuccess?.({
        mode,
        result: 'success',
        scopeLabel,
        jobId: `UPDATE-${Date.now().toString().slice(-6)}`,
        resourceVersion: `rv-${coursewareId}-${Date.now().toString().slice(-5)}`,
      });
      toast('更新替换已提交，预计 30 秒内生效~');
      onClose();
      return;
    }
    if (mode === 'new-game' && courseware) {
      const nextId = Math.max(...coursewares.map(item => item.id), coursewareId) + 1;
      const publishedAt = formatLocalDateTime(new Date());
      addCourseware({
        ...courseware,
        id: nextId,
        title: title.trim(),
        resourceScope: effectivePublishScope,
        schoolName: effectiveSchoolName,
        subject: effectiveSubject,
        grade,
        publishTime: publishedAt.slice(0, 10),
        publishedAt,
        views: 0,
        favorites: 0,
        likes: 0,
        isOwn: true,
        isPublished: true,
      });
    } else {
      const publishedAt = formatLocalDateTime(new Date());
      updateCourseware(coursewareId, {
        title: title.trim(),
        resourceScope: effectivePublishScope,
        schoolName: effectiveSchoolName,
        subject: effectiveSubject,
        grade,
        isPublished: true,
        publishTime: publishedAt.slice(0, 10),
        publishedAt,
      });
    }
    toast(mode === 'new-game' ? `已发布为新互动课件，并同步到${scopeLabel}~` : `发布成功，已同步到${scopeLabel}~`);
    onPublishSuccess?.({ mode, scopeLabel });
    onClose();

    const params = new URLSearchParams(window.location.search);
    const returnTo = params.get('returnTo');
    if (returnTo) {
      window.setTimeout(() => {
        const nextReturnUrl = new URL(returnTo);
        nextReturnUrl.searchParams.set('scene', 'collected');
        nextReturnUrl.searchParams.set('scope', effectivePublishScope === 'school' ? 'school' : 'group');
        window.location.href = nextReturnUrl.toString();
      }, 650);
    }
  };

  const handleUpdateTargetSelect = (target: UpdateTargetOption) => {
    onUpdateTargetChange?.(target.id);
    if (target.resourceScope) {
      setPublishScope(target.resourceScope);
    }
    if (target.schoolName) {
      setSelectedSchool(target.schoolName);
    }
    if (target.subject) {
      setSubject(target.subject);
    }
    setUpdateTargetDropdownOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={styles.overlay}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        style={styles.modal}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={styles.header}>
          <span style={styles.title}>{modalTitle}</span>
          <button style={styles.closeBtn} onClick={onClose}><X size={18} /></button>
        </div>

        <div style={styles.content}>
          {autoReviewEnabled && reviewProject && (reviewAttention>0 || Boolean(review?.pendingIds.length) || !review || review.status==='checking') && <div style={{background:'#fff8ed',border:'1px solid #f0dfbe',borderRadius:8,padding:12,marginBottom:16,fontSize:13,lineHeight:1.7,color:'#7b633d'}}>
            第 {reviewProject.revision} 版{review?.pendingIds.length?`仍有 ${review.pendingIds.length} 处改动待复核`:reviewAttention>0?`有 ${reviewAttention} 处可能影响理解或操作的问题`:'正在检查课件'}，建议发布前查看。
            <button type="button" style={{border:0,background:'transparent',color:'#1677cc',cursor:'pointer',marginLeft:8}} onClick={()=>{onClose();useUIStore.getState().closePreview();requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent('courseware:open-review',{detail:{projectId:reviewProject.id,version:reviewProject.revision}})));}}>查看检查结果</button>
          </div>}
          {mode === 'update' && (
            <div style={styles.updateNotice}>
              本次替换操作会更新当前互动课件的已发布版本，已插入课件中的互动课件会同步使用新版本。
            </div>
          )}

          {mode === 'new-game' && (
            <div style={styles.newGameNotice}>
              本次发布会创建一个新的互动课件资源，原已发布/插入课件的互动课件不会受到影响。
            </div>
          )}

          {!isUpdateMode && (
            <div style={styles.field}>
              <label style={styles.label}><span style={styles.required}>*</span> 发布到</label>
              <div style={styles.scopeGrid}>
                {publishScopes.map(item => {
                  const active = publishScope === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setPublishScope(item.key)}
                      onMouseEnter={() => setHoveredScope(item.key)}
                      onMouseLeave={() => setHoveredScope(prev => prev === item.key ? null : prev)}
                      onMouseDown={event => event.preventDefault()}
                      style={getScopeCardStyle(active, hoveredScope === item.key)}
                    >
                      <span style={styles.scopeLabelRow}>
                        <span style={styles.radioDotOuter}>
                          {active && <span style={styles.radioDotInner} />}
                        </span>
                        <span style={styles.scopeCopy}>
                          <span style={styles.scopeName}>{item.label}</span>
                          <span style={styles.scopeHint}>{item.hint}</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!isUpdateMode && publishScope === 'school' && (
            <div style={styles.field} ref={schoolDropdownRef}>
              <label style={styles.label}><span style={styles.required}>*</span> 选择学校</label>
              <button
                type="button"
                onClick={() => setSchoolDropdownOpen(open => !open)}
                onMouseEnter={() => setSchoolSelectHovered(true)}
                onMouseLeave={() => setSchoolSelectHovered(false)}
                style={{
                  ...styles.schoolSelect,
                  ...(schoolSelectHovered && !schoolDropdownOpen ? styles.choiceHover : {}),
                  ...(schoolDropdownOpen ? styles.schoolSelectActive : {}),
                  ...(schoolSelectHovered && schoolDropdownOpen ? styles.choiceActiveHover : {}),
                }}
              >
                <span style={styles.schoolSelectValue}>{selectedSchool || '请选择学校'}</span>
                <ChevronDown
                  size={16}
                  color="#64748B"
                  style={{
                    flexShrink: 0,
                    transform: schoolDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s',
                  }}
                />
              </button>
              {schoolDropdownOpen && (
                <div style={styles.schoolDropdown}>
                  <div style={styles.schoolSearchBox}>
                    <Search size={14} color="#94A3B8" />
                    <input
                      value={schoolSearch}
                      onChange={e => setSchoolSearch(e.target.value)}
                      placeholder="搜索学校"
                      style={styles.schoolSearchInput}
                      autoFocus
                    />
                  </div>
                  <div style={styles.schoolOptionList}>
                    {filteredSchools.length === 0 ? (
                      <div style={styles.schoolEmpty}>未找到匹配学校</div>
                    ) : (
                      filteredSchools.map(school => {
                        const active = selectedSchool === school;
                        return (
                          <button
                            key={school}
                            type="button"
                            onClick={() => {
                              setSelectedSchool(school);
                              setSchoolDropdownOpen(false);
                              setSchoolSearch('');
                            }}
                            style={{
                              ...styles.schoolOption,
                              ...(active ? styles.schoolOptionActive : {}),
                            }}
                          >
                            <span>{school}</span>
                            {active && <Check size={15} color="#00A67D" strokeWidth={2.6} />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AI互动课件名称 */}
          <div style={styles.field}>
            <label style={styles.label}><span style={styles.required}>*</span> AI互动课件名称</label>
            <div style={styles.inputWrap}>
              <input
                type="text"
                value={title}
                maxLength={30}
                onChange={e => setTitle(e.target.value.slice(0, 30))}
                style={styles.input}
                onFocus={e => e.currentTarget.parentElement!.style.borderColor = 'var(--agent-primary)'}
                onBlur={e => e.currentTarget.parentElement!.style.borderColor = '#E2E8F0'}
              />
              <span style={styles.count}>{title.length} / 30</span>
            </div>
          </div>

          {shouldShowUpdateTargets && selectedUpdateTarget && (
            <div style={styles.field} ref={updateTargetDropdownRef}>
              <div style={styles.labelRow}>
                <label style={{ ...styles.label, marginBottom: 0 }}><span style={styles.required}>*</span> 选择要替换的互动课件</label>
                    <span style={styles.inlineHelp}>当前会话窗口中有多个已发布的互动课件，需要选择替换哪一个。</span>
              </div>
              <button
                type="button"
                onClick={() => setUpdateTargetDropdownOpen(open => !open)}
                onMouseEnter={() => setUpdateTargetHovered(true)}
                onMouseLeave={() => setUpdateTargetHovered(false)}
                style={{
                  ...styles.updateTargetSelect,
                  ...(updateTargetHovered && !updateTargetDropdownOpen ? styles.choiceHover : {}),
                  ...(updateTargetDropdownOpen ? styles.updateTargetSelectActive : {}),
                  ...(updateTargetHovered && updateTargetDropdownOpen ? styles.choiceActiveHover : {}),
                }}
              >
                <span style={styles.updateTargetSelected}>
                  <span style={styles.updateTargetTitleRow}>
                    <span style={styles.updateTargetName}>{selectedUpdateTarget.name}</span>
                    <span style={styles.updateTargetMetaStrong}>{getUpdateTargetMeta(selectedUpdateTarget)}</span>
                  </span>
                  <span style={styles.updateTargetMeta}>
                    当前课件中使用：第 {selectedUpdateTarget.currentSessionNumber || '-'} 版；更新后替换为：第 {selectedUpdateTarget.nextSessionNumber || '-'} 版，原链接不变
                  </span>
                </span>
                <ChevronDown
                  size={16}
                  color="#64748B"
                  style={{
                    flexShrink: 0,
                    transform: updateTargetDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s',
                  }}
                />
              </button>

              {updateTargetDropdownOpen && (
                <div style={styles.updateTargetDropdown}>
                  {updateTargets.map(target => {
                    const selected = selectedUpdateTargetId === target.id;
                    return (
                        <button
                        key={target.id}
                        type="button"
                        onClick={() => handleUpdateTargetSelect(target)}
                        style={{
                          ...styles.updateTargetOption,
                          ...(selected ? styles.updateTargetOptionActive : {}),
                        }}
                      >
                        <span style={styles.updateTargetOptionTop}>
                          <span style={styles.updateTargetName}>{target.name}</span>
                          <span style={styles.updateTargetMetaStrong}>{getUpdateTargetMeta(target)}</span>
                          {selected && <Check size={15} color="#00A67D" strokeWidth={2.5} />}
                        </span>
                        <span style={styles.updateTargetMeta}>当前课件中使用：第 {target.currentSessionNumber || '-'} 版；更新后替换为：第 {target.nextSessionNumber || '-'} 版，原链接不变</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 科目 */}
          {!isUpdateMode && (
            <div style={styles.field}>
              <label style={styles.label}><span style={styles.required}>*</span> 科目</label>
              <div style={styles.chipGroup}>
                {subjects.map(s => (
                  <button
                    key={s}
                    onClick={() => setSubject(s)}
                    onMouseEnter={() => setHoveredSubject(s)}
                    onMouseLeave={() => setHoveredSubject(prev => prev === s ? null : prev)}
                    onMouseDown={event => event.preventDefault()}
                    style={getChipStyle(subject === s, hoveredSubject === s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 年级 */}
          <div style={styles.field}>
            <label style={styles.label}><span style={styles.required}>*</span> 年级</label>
            <div style={styles.chipGroup}>
              {grades.map(g => (
                <button
                  key={g}
                  onClick={() => setGrade(g)}
                  onMouseEnter={() => setHoveredGrade(g)}
                  onMouseLeave={() => setHoveredGrade(prev => prev === g ? null : prev)}
                  onMouseDown={event => event.preventDefault()}
                  style={getChipStyle(grade === g, hoveredGrade === g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {shouldShowResourceTags && (
            <div style={styles.field} ref={tagDropdownRef}>
                <div style={styles.labelRow}>
                  <label style={{ ...styles.label, marginBottom: 0 }}>{resourceTagLabel} <span style={styles.aiTag}>AI默认推荐</span></label>
                  <div style={styles.labelActions}>
                    <span style={styles.autoTagBtnWrap}>
                      {confirmRetagOpen && confirmRetagAnchor === 'resource' && (
                        <RetagConfirmPopover
                          onCancel={() => {
                            setConfirmRetagOpen(false);
                            setConfirmRetagAnchor(null);
                          }}
                          onConfirm={() => {
                            setConfirmRetagOpen(false);
                            setConfirmRetagAnchor(null);
                            runAutoTag({ target: 'resource' });
                          }}
                        />
                      )}
                      <button
                        type="button"
                        style={{
                          ...styles.autoTagInlineBtn,
                          ...(resourceAutoTagStatus === 'loading' ? styles.autoTagInlineBtnLoading : {}),
                        }}
                        onClick={() => handleAutoTagClick('resource')}
                        disabled={resourceAutoTagStatus === 'loading'}
                      >
                        {resourceAutoTagStatus === 'loading'
                          ? <Loader2 size={13} style={styles.spinIcon} />
                          : <Wand2 size={13} />}
                        {resourceAutoTagStatus === 'loading' ? 'AI智能打标中' : 'AI智能打标'}
                      </button>
                    </span>
                  </div>
                </div>
                
                <div
                  onClick={() => setTagDropdownOpen(true)}
                  onMouseEnter={() => setTagSelectorHovered(true)}
                  onMouseLeave={() => setTagSelectorHovered(false)}
                  style={{
                    ...styles.tagSelector,
                    ...(tagSelectorHovered && !tagDropdownOpen ? styles.choiceHover : {}),
                    ...(tagDropdownOpen ? styles.tagSelectorActive : {}),
                    ...(tagSelectorHovered && tagDropdownOpen ? styles.choiceActiveHover : {}),
                  }}
                >
                  {selectedTags.length === 0 && (
                    <span style={{ color: '#94A3B8', fontSize: 13, lineHeight: '26px' }}>{resourceTagPlaceholder}</span>
                  )}
                  {selectedTags.map(tagId => {
                    const label = getDisplayTagLabel(tagId, resourceTagTree);
                    const invalid = invalidSelectedTagIds.includes(tagId);
                    return (
                      <span
                        key={tagId}
                        style={{
                          ...styles.selectedTag,
                          ...(invalid ? styles.selectedTagInvalid : {}),
                        }}
                      >
                        {label}
                        {invalid && <span style={styles.invalidTagBadge}>已失效</span>}
                        <span
                          onClick={(e) => { e.stopPropagation(); removeTag(tagId); }}
                          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', opacity: 0.6 }}
                          onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                          onMouseLeave={e => e.currentTarget.style.opacity = '0.6'}
                        >
                          <X size={12} />
                        </span>
                      </span>
                    );
                  })}
                </div>

                {tagDropdownOpen && (
                  <div style={styles.tagDropdown}>
                    <div style={styles.tagDropdownHeader}>
                      <div style={styles.tagSearchBox}>
                        <Search size={14} color="#94A3B8" />
                        <input
                          type="text"
                          value={tagSearch}
                          onChange={e => setTagSearch(e.target.value)}
                          placeholder={`搜索${resourceTagLabel}...`}
                          style={styles.tagSearchInput}
                          autoFocus
                        />
                      </div>
                      <span style={styles.tagSelectedCount}>已选 {selectedTags.length}</span>
                    </div>
                    <div style={styles.tagTree}>
                      {filteredTree.length === 0 ? (
                        <div style={{ padding: '16px', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>无匹配结果</div>
                      ) : (
                        filteredTree.map(node => (
                          <TreeNode
                            key={node.id}
                            node={node}
                            depth={0}
                            selectedTags={selectedTags}
                            expandedNodes={expandedNodes}
                            onToggleTag={toggleTag}
                            onToggleExpand={toggleExpand}
                            searchQuery={tagSearch}
                          />
                        ))
                      )}
                    </div>
                  </div>
                )}
            </div>
          )}

          <div style={styles.field}>
            <div style={styles.labelRow}>
              <label style={{ ...styles.label, marginBottom: 0 }}>内容标签 <span style={styles.aiTag}>AI默认推荐</span></label>
              <div style={styles.labelActions}>
                <span style={styles.autoTagBtnWrap}>
                  {confirmRetagOpen && confirmRetagAnchor === 'content' && (
                    <RetagConfirmPopover
                      onCancel={() => {
                        setConfirmRetagOpen(false);
                        setConfirmRetagAnchor(null);
                      }}
                      onConfirm={() => {
                        setConfirmRetagOpen(false);
                        setConfirmRetagAnchor(null);
                        runAutoTag({ target: 'content' });
                      }}
                    />
                  )}
                  <button
                    type="button"
                    style={{
                      ...styles.autoTagInlineBtn,
                      ...(contentAutoTagStatus === 'loading' ? styles.autoTagInlineBtnLoading : {}),
                    }}
                    onClick={() => handleAutoTagClick('content')}
                    disabled={contentAutoTagStatus === 'loading'}
                  >
                    {contentAutoTagStatus === 'loading'
                      ? <Loader2 size={13} style={styles.spinIcon} />
                      : <Wand2 size={13} />}
                    {contentAutoTagStatus === 'loading' ? 'AI智能打标中' : 'AI智能打标'}
                  </button>
                </span>
              </div>
            </div>
            <div style={styles.contentTagBox}>
              {contentTags.map((tag, index) => (
                editingContentTagIndex === index ? (
                  <input
                    key={`editing-${index}`}
                    value={editingContentTagValue}
                    onChange={e => setEditingContentTagValue(e.target.value)}
                    onBlur={commitEditContentTag}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitEditContentTag();
                      }
                      if (e.key === 'Escape') {
                        setEditingContentTagIndex(null);
                        setEditingContentTagValue('');
                      }
                    }}
                    style={styles.contentTagEditInput}
                    autoFocus
                  />
                ) : (
                  <span key={`${tag}-${index}`} style={styles.contentTag}>
                    <button
                      type="button"
                      onClick={() => startEditContentTag(index, tag)}
                      style={styles.contentTagText}
                      title="点击修改内容标签"
                    >
                      {tag}
                    </button>
                    <span
                      onClick={() => removeContentTag(index)}
                      style={styles.contentTagRemove}
                      title="删除内容标签"
                    >
                      <X size={12} />
                    </span>
                  </span>
                )
              ))}
              <input
                value={contentTagInput}
                onChange={e => setContentTagInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addContentTag(contentTagInput);
                  }
                }}
                onBlur={() => addContentTag(contentTagInput)}
                placeholder="输入自定义标签，回车添加"
                style={styles.contentTagInput}
              />
            </div>
          </div>

        </div>

        <div style={styles.footer}>
          <div style={styles.footerActions}>
            <button
              style={{ ...styles.btn, ...styles.btnCancel }}
              onClick={onClose}
            >
              返回预览测试
            </button>
            <button
              style={{ ...styles.btn, ...styles.btnPrimary }}
              onClick={handlePublish}
            >
              {primaryText}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.38)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
  },
  modal: {
    position: 'relative' as const,
    background: '#FFFFFF',
    borderRadius: 12,
    width: '100%',
    maxWidth: 1040,
    maxHeight: '92vh',
    overflow: 'hidden',
    boxShadow: '0 24px 80px rgba(15, 23, 42, 0.22)',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '18px 22px 12px',
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#1E293B',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748B',
  },
  content: {
    padding: '8px 22px 20px',
    overflowY: 'auto',
    flex: '0 1 auto',
  },
  field: {
    marginBottom: 18,
    position: 'relative' as const,
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 14,
    fontWeight: 600,
    color: '#1E293B',
    marginBottom: 8,
  },
  labelRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  labelActions: {
    position: 'relative' as const,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  autoTagBtnWrap: {
    position: 'relative' as const,
    display: 'inline-flex',
  },
  tagManageBtn: {
    height: 26,
    border: '1px solid #BFEFE4',
    background: 'var(--agent-soft)',
    color: '#008F78',
    borderRadius: 6,
    padding: '0 10px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  required: {
    color: '#EF4444',
    fontWeight: 700,
  },
  aiTag: {
    fontSize: 12,
    color: 'var(--agent-primary)',
    background: '#ECFDF5',
    padding: '1px 6px',
    borderRadius: 4,
    fontWeight: 500,
  },
  autoTagInlineBtn: {
    height: 26,
    padding: '0 10px',
    borderRadius: 6,
    border: '1px solid #BFEFE4',
    background: '#FFFFFF',
    color: 'var(--agent-primary-text)',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  autoTagInlineBtnLoading: {
    background: 'var(--agent-soft)',
    color: 'var(--agent-primary-text)',
    cursor: 'default',
  },
  spinIcon: {
    animation: 'spin 0.8s linear infinite',
  },
  updateNotice: {
    padding: '10px 12px',
    borderRadius: 8,
    background: '#FEF3C7',
    color: '#92400E',
    fontSize: 13,
    lineHeight: 1.5,
    marginBottom: 16,
  },
  newGameNotice: {
    padding: '10px 12px',
    borderRadius: 8,
    background: '#E0F2FE',
    color: '#075985',
    fontSize: 13,
    lineHeight: 1.5,
    marginBottom: 16,
  },
  updateTargetSelect: {
    width: '100%',
    minHeight: 52,
    padding: '9px 12px',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    background: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.15s',
    outline: 'none',
  },
  updateTargetSelectActive: {
    borderColor: '#BFE9F5',
    boxShadow: '0 8px 20px rgba(14, 165, 233, 0.08)',
  },
  choiceHover: {
    background: '#F6FCFF',
    borderColor: '#BFE9F5',
    color: 'var(--agent-primary-text)',
    boxShadow: '0 4px 10px rgba(14, 165, 233, 0.08)',
  },
  choiceActiveHover: {
    borderColor: '#8DDFF2',
    boxShadow: '0 4px 10px rgba(14, 165, 233, 0.08)',
  },
  updateTargetSelected: {
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    minWidth: 0,
    flex: 1,
  },
  updateTargetTitleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    minWidth: 0,
  },
  updateTargetName: {
    fontSize: 14,
    fontWeight: 700,
    color: '#1E293B',
    lineHeight: 1.35,
    minWidth: 0,
  },
  updateTargetMeta: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 1.45,
  },
  updateTargetMetaStrong: {
    fontSize: 12,
    color: 'var(--agent-primary-text)',
    lineHeight: 1.45,
    fontWeight: 700,
    flexShrink: 0,
  },
  updateTargetDropdown: {
    position: 'absolute',
    left: 0,
    right: 0,
    marginTop: 4,
    background: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
    zIndex: 30,
    maxHeight: 280,
    overflowY: 'auto',
    padding: 6,
  },
  updateTargetOption: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
    padding: '10px 12px',
    borderRadius: 8,
    border: 'none',
    background: '#FFFFFF',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.12s',
    outline: 'none',
  },
  updateTargetOptionActive: {
    background: '#F1FAFF',
  },
  updateTargetOptionTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
  },
  inputWrap: {
    width: '100%',
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    transition: 'border-color 0.15s',
    background: '#FFFFFF',
    boxSizing: 'border-box' as const,
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: '9px 12px',
    border: 'none',
    fontSize: 14,
    outline: 'none',
    background: 'transparent',
    boxSizing: 'border-box' as const,
  },
  count: {
    padding: '0 10px',
    color: '#94A3B8',
    fontSize: 13,
    flexShrink: 0,
  },
  chipGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    minWidth: 52,
    height: 30,
    padding: '0 16px',
    borderRadius: 10,
    border: '1px solid #CBD5E1',
    borderColor: '#CBD5E1',
    background: '#F8FAFC',
    color: '#334155',
    fontSize: 14,
    cursor: 'pointer',
    transition: 'all 0.15s',
    outline: 'none',
  },
  chipActive: {
    borderColor: '#BFE9F5',
    background: '#F1FAFF',
    color: 'var(--agent-primary-text)',
    fontWeight: 700,
  },
  chipHover: {
    borderColor: '#BFE9F5',
    background: '#F6FCFF',
    color: 'var(--agent-primary-text)',
    boxShadow: '0 4px 10px rgba(14, 165, 233, 0.08)',
  },
  chipActiveHover: {
    borderColor: '#8DDFF2',
    background: '#EAF9FF',
    boxShadow: '0 6px 14px rgba(14, 165, 233, 0.10)',
  },
  schoolSelect: {
    width: '100%',
    height: 42,
    borderRadius: 8,
    border: '1px solid #D8E2EF',
    borderColor: '#D8E2EF',
    background: '#FFFFFF',
    padding: '0 12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    cursor: 'pointer',
    transition: 'all 0.15s',
    outline: 'none',
  },
  schoolSelectActive: {
    borderColor: '#BFE9F5',
    boxShadow: '0 8px 20px rgba(14, 165, 233, 0.08)',
  },
  schoolSelectValue: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: 600,
  },
  schoolDropdown: {
    position: 'absolute',
    left: 0,
    right: 0,
    marginTop: 6,
    borderRadius: 10,
    border: '1px solid #D8E5EF',
    borderColor: '#D8E5EF',
    background: '#FFFFFF',
    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.14)',
    padding: 8,
    zIndex: 35,
  },
  schoolSearchBox: {
    height: 36,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '0 10px',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    background: '#F8FAFE',
    marginBottom: 6,
  },
  schoolSearchInput: {
    flex: 1,
    minWidth: 0,
    border: 'none',
    outline: 'none',
    background: 'transparent',
    color: '#1E293B',
    fontSize: 13,
  },
  schoolOptionList: {
    maxHeight: 220,
    overflowY: 'auto',
    padding: '2px 0',
  },
  schoolOption: {
    width: '100%',
    minHeight: 36,
    border: 'none',
    borderRadius: 8,
    background: '#FFFFFF',
    color: '#334155',
    fontSize: 14,
    padding: '0 10px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    textAlign: 'left',
    outline: 'none',
  },
  schoolOptionActive: {
    background: '#F1FAFF',
    color: 'var(--agent-primary-text)',
    fontWeight: 700,
  },
  schoolEmpty: {
    padding: '14px 10px',
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
  },
  scopeGrid: {
    display: 'flex',
    gap: 12,
  },
  scopeCard: {
    flex: 1,
    minHeight: 68,
    borderRadius: 10,
    border: '1px solid #D8E2EF',
    borderColor: '#D8E2EF',
    background: '#FFFFFF',
    padding: '12px 14px',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.15s',
    outline: 'none',
  },
  scopeCardActive: {
    background: '#F1FAFF',
    borderColor: '#BFE9F5',
    boxShadow: 'none',
  },
  scopeLabelRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    height: '100%',
  },
  radioDotOuter: {
    width: 16,
    height: 16,
    borderRadius: '50%',
    border: '1.5px solid var(--agent-primary)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 2,
  },
  radioDotInner: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'var(--agent-primary)',
  },
  scopeCopy: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    minWidth: 0,
  },
  scopeName: {
    fontSize: 14,
    fontWeight: 700,
    color: '#1E293B',
    flexShrink: 0,
  },
  scopeHint: {
    display: 'block',
    paddingLeft: 0,
    fontSize: 12,
    lineHeight: 1.4,
    color: '#64748B',
    whiteSpace: 'normal',
  },
  inlineHelp: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 1.4,
  },
  optionalHint: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
  },
  contentTagHint: {
    marginTop: -2,
    marginBottom: 8,
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 1.4,
    textAlign: 'right' as const,
  },
  tagSelector: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    padding: '7px 10px',
    minHeight: 40,
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    borderRadius: 8,
    background: '#FAFBFC',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  tagSelectorActive: {
    borderColor: '#BFE9F5',
    background: '#FFFFFF',
    boxShadow: '0 8px 20px rgba(14, 165, 233, 0.08)',
  },
  selectedTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '2px 8px 2px 10px',
    background: '#E0FBF4',
    color: 'var(--agent-primary-text)',
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 600,
    lineHeight: '22px',
  },
  selectedTagInvalid: {
    background: '#F1F5F9',
    border: '1px solid #CBD5E1',
    borderColor: '#CBD5E1',
    color: '#64748B',
  },
  invalidTagBadge: {
    marginLeft: 2,
    padding: '0 5px',
    borderRadius: 6,
    background: '#E2E8F0',
    color: '#64748B',
    fontSize: 12,
    lineHeight: '18px',
    fontWeight: 700,
  },
  contentTagBox: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minHeight: 44,
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    background: '#FAFBFC',
  },
  contentTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    padding: '3px 7px 3px 10px',
    borderRadius: 8,
    background: '#E0FBF4',
    border: '1px solid #BFEFE4',
    borderColor: '#BFEFE4',
    color: 'var(--agent-primary-text)',
    fontSize: 12,
    fontWeight: 600,
    lineHeight: '22px',
  },
  contentTagText: {
    border: 'none',
    padding: 0,
    margin: 0,
    background: 'transparent',
    color: 'inherit',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'text',
    maxWidth: 150,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  contentTagRemove: {
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    opacity: 0.65,
  },
  contentTagInput: {
    minWidth: 160,
    flex: 1,
    height: 28,
    border: 'none',
    outline: 'none',
    background: 'transparent',
    color: '#1E293B',
    fontSize: 13,
  },
  contentTagEditInput: {
    width: 132,
    height: 28,
    padding: '0 9px',
    borderRadius: 8,
    border: '1px solid #BFE9F5',
    borderColor: '#BFE9F5',
    outline: 'none',
    background: '#FFFFFF',
    color: '#1E293B',
    fontSize: 12,
    fontWeight: 600,
    boxShadow: '0 8px 20px rgba(14, 165, 233, 0.08)',
  },
  tagDropdown: {
    marginTop: 6,
    background: '#fff',
    border: '1px solid #D8E5EF',
    borderColor: '#D8E5EF',
    borderRadius: 10,
    boxShadow: '0 8px 22px rgba(15, 23, 42, 0.10)',
    maxHeight: 230,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  tagDropdownHeader: {
    padding: '8px 10px',
    borderBottom: '1px solid #F1F5F9',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  tagSearchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    background: '#F8FAFE',
    borderRadius: 7,
    border: '1px solid #E2E8F0',
    borderColor: '#E2E8F0',
    flex: 1,
  },
  tagSearchInput: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 13,
    color: '#1E293B',
    flex: 1,
  },
  tagSelectedCount: {
    color: '#00A67D',
    background: '#ECFDF5',
    borderRadius: 8,
    padding: '4px 9px',
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  tagTree: {
    flex: 1,
    overflowY: 'auto',
    padding: '4px 0',
  },
  fieldTip: {
    marginTop: 8,
    fontSize: 12,
    color: '#64748B',
  },
  switchRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  switchTrack: {
    width: 44,
    height: 24,
    border: 'none',
    borderRadius: 12,
    cursor: 'pointer',
    transition: 'background 0.2s',
    position: 'relative' as const,
    flexShrink: 0,
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
    position: 'absolute' as const,
    top: 2,
    transition: 'transform 0.2s',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 16,
    padding: '14px 22px 18px',
    borderTop: '1px solid #E2E8F0',
    flexShrink: 0,
    background: '#FFFFFF',
  },
  footerActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    flexShrink: 0,
  },
  btn: {
    height: 38,
    padding: '0 18px',
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    border: 'none',
    transition: 'all 0.15s',
  },
  btnCancel: {
    background: '#FFFFFF',
    color: '#64748B',
    border: '1px solid #E2E8F0',
  },
  btnPrimary: {
    background: 'var(--agent-gradient)',
    color: '#FFFFFF',
  },
  confirmPopover: {
    position: 'absolute' as const,
    right: 0,
    bottom: 'calc(100% + 12px)',
    width: 360,
    maxWidth: 'min(360px, calc(100vw - 48px))',
    borderRadius: 12,
    background: '#FFFFFF',
    border: '1px solid #E2E8F0',
    boxShadow: '0 18px 48px rgba(15, 23, 42, 0.18)',
    padding: 20,
    zIndex: 20,
  },
  confirmPopoverArrow: {
    position: 'absolute' as const,
    right: 44,
    bottom: -7,
    width: 14,
    height: 14,
    background: '#FFFFFF',
    borderRight: '1px solid #E2E8F0',
    borderBottom: '1px solid #E2E8F0',
    transform: 'rotate(45deg)',
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: '#1E293B',
    marginBottom: 8,
  },
  confirmText: {
    fontSize: 14,
    lineHeight: 1.6,
    color: '#475569',
    marginBottom: 18,
  },
  confirmActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 10,
  },
  confirmBtn: {
    height: 34,
    padding: '0 16px',
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  confirmCancelBtn: {
    border: '1px solid #E2E8F0',
    background: '#FFFFFF',
    color: '#64748B',
  },
  confirmPrimaryBtn: {
    border: 'none',
    background: '#EF4444',
    color: '#FFFFFF',
  },
};

function RetagConfirmPopover({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div style={styles.confirmPopover}>
      <div style={styles.confirmTitle}>重新打标</div>
      <div style={styles.confirmText}>重新打标会覆盖当前已选标签，确定继续吗？</div>
      <div style={styles.confirmActions}>
        <button
          type="button"
          style={{ ...styles.confirmBtn, ...styles.confirmCancelBtn }}
          onClick={onCancel}
        >
          取消
        </button>
        <button
          type="button"
          style={{ ...styles.confirmBtn, ...styles.confirmPrimaryBtn }}
          onClick={onConfirm}
        >
          重新打标
        </button>
      </div>
      <span style={styles.confirmPopoverArrow} />
    </div>
  );
}

function TreeNode({
  node,
  depth,
  selectedTags,
  expandedNodes,
  onToggleTag,
  onToggleExpand,
  searchQuery,
}: {
  node: KnowledgeTag;
  depth: number;
  selectedTags: string[];
  expandedNodes: Set<string>;
  onToggleTag: (id: string) => void;
  onToggleExpand: (id: string) => void;
  searchQuery: string;
}) {
  const hasChildren = !!node.children && node.children.length > 0;
  const isExpanded = expandedNodes.has(node.id) || !!searchQuery;
  const isLeaf = !hasChildren;
  const isSelected = selectedTags.includes(node.id);

  const getAllLeafIds = (n: KnowledgeTag): string[] => {
    if (!n.children) return [n.id];
    return n.children.flatMap(getAllLeafIds);
  };

  const leafIds = hasChildren ? getAllLeafIds(node) : [];
  const selectedLeafCount = leafIds.filter(id => selectedTags.includes(id)).length;
  const isPartial = hasChildren && selectedLeafCount > 0 && selectedLeafCount < leafIds.length;
  const isAllSelected = hasChildren && leafIds.length > 0 && selectedLeafCount === leafIds.length;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '5px 10px 5px ' + (12 + depth * 20) + 'px',
          cursor: 'pointer',
          transition: 'background 0.1s',
          fontSize: 13,
          color: '#334155',
        }}
        onMouseEnter={e => e.currentTarget.style.background = '#F8FAFE'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        onClick={() => {
          if (isLeaf) {
            onToggleTag(node.id);
          } else {
            onToggleExpand(node.id);
          }
        }}
      >
        {hasChildren ? (
          <span style={{ display: 'flex', alignItems: 'center', width: 16, flexShrink: 0 }}>
            {isExpanded ? <ChevronDown size={14} color="#94A3B8" /> : <ChevronRight size={14} color="#94A3B8" />}
          </span>
        ) : (
          <span style={{ width: 16, flexShrink: 0 }} />
        )}

        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 16,
            height: 16,
            borderRadius: 3,
            border: (isSelected || isAllSelected) ? 'none' : '1.5px solid #CBD5E1',
            background: (isSelected || isAllSelected) ? 'var(--agent-primary)' : isPartial ? 'var(--agent-primary)' : '#fff',
            flexShrink: 0,
            transition: 'all 0.15s',
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (isLeaf) {
              onToggleTag(node.id);
            }
          }}
        >
          {(isSelected || isAllSelected) && <Check size={11} color="#fff" strokeWidth={3} />}
          {isPartial && !isAllSelected && (
            <span style={{ width: 8, height: 2, background: '#fff', borderRadius: 1 }} />
          )}
        </span>

        <span style={{ flex: 1, userSelect: 'none' }}>{node.label}</span>
        {hasChildren && (
          <span style={{ fontSize: 12, color: '#94A3B8' }}>{selectedLeafCount}/{leafIds.length}</span>
        )}
      </div>

      {hasChildren && isExpanded && node.children!.map(child => (
        <TreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedTags={selectedTags}
          expandedNodes={expandedNodes}
          onToggleTag={onToggleTag}
          onToggleExpand={onToggleExpand}
          searchQuery={searchQuery}
        />
      ))}
    </div>
  );
}
