export type IpStage = 'preschool' | 'lower' | 'upper';

export interface IpRoleSpec {
  id: 'bubu' | 'dongdong' | 'pax';
  name: string;
  system: string;
  aliases: string[];
  defaultStage: IpStage;
  stageLabels: Record<IpStage, string>;
  views: Record<IpStage, { front: string; side: string; back: string }>;
  visualAnchors: string;
  forbiddenTraits: string;
  voiceStatus: 'ready' | 'pending-record' | 'pending-owner' | 'missing-sample';
  voiceStatusLabel: string;
  voiceNote: string;
  sampleAudioUrl?: string;
  sampleAudioLabel?: string;
}

export const IP_STAGE_LABELS: Record<IpStage, string> = {
  preschool: '幼儿',
  lower: '小低',
  upper: '小高',
};

export const IP_ROLES: IpRoleSpec[] = [
  {
    id: 'bubu',
    name: '布布',
    system: '脑力体系',
    aliases: ['布布', '小象布布'],
    defaultStage: 'lower',
    stageLabels: IP_STAGE_LABELS,
    views: {
      preschool: { front: '/ip-assets/0-0-0.png', side: '/ip-assets/0-0-1.png', back: '/ip-assets/0-0-2.png' },
      lower: { front: '/ip-assets/0-1-0.png', side: '/ip-assets/0-1-1.png', back: '/ip-assets/0-1-2.png' },
      upper: { front: '/ip-assets/0-2-0.png', side: '/ip-assets/0-2-1.png', back: '/ip-assets/0-2-2.png' },
    },
    visualAnchors: '蓝色象身、粉色耳内、深蓝外套、红色帽兜、白色运动鞋；圆润 3D Q 版头身比',
    forbiddenTraits: '禁止换物种、混用其他学段服饰、在变化后的场景里改变服装主色或把三视图拼图当首帧',
    voiceStatus: 'pending-record',
    voiceStatusLabel: '官方声音·待补录',
    voiceNote: '现有 2 条教研录音仅 3.1s / 6.5s（合计 9.6s），不足 MiniMax 10s 复刻下限；补录前请改用临时通用声音。',
    sampleAudioUrl: '/ip-assets/bubu-1.mp3',
    sampleAudioLabel: '布布教研原音 1（3.1s · 未复刻）',
  },
  {
    id: 'dongdong',
    name: '东东',
    system: '博文体系',
    aliases: ['东东', '小鹿东东'],
    defaultStage: 'lower',
    stageLabels: IP_STAGE_LABELS,
    views: {
      preschool: { front: '/ip-assets/1-1-0.png', side: '/ip-assets/1-1-1.png', back: '/ip-assets/1-1-2.png' },
      lower: { front: '/ip-assets/1-1-0.png', side: '/ip-assets/1-1-1.png', back: '/ip-assets/1-1-2.png' },
      upper: { front: '/ip-assets/1-1-0.png', side: '/ip-assets/1-1-1.png', back: '/ip-assets/1-1-2.png' },
    },
    visualAnchors: '橙棕色小鹿、双角清晰、红色拉链外套、黄白条纹内搭、蓝色短裤、红白球鞋',
    forbiddenTraits: '禁止丢失鹿角或改变服装主色；第三人称引导旁白不可未经确认直接当东东本人音色',
    voiceStatus: 'pending-owner',
    voiceStatusLabel: '待确认说话人',
    voiceNote: '现有 1 条录音 15.4s（满足复刻时长），但台词为第三人称“让我们跟着小鹿东东……”，需教研先确认是否本人发声。',
    sampleAudioUrl: '/ip-assets/dong-guide.mp3',
    sampleAudioLabel: '小鹿东东候选录音（15.4s · 未复刻）',
  },
  {
    id: 'pax',
    name: 'Pax（盼盼）',
    system: '双语体系',
    aliases: ['Pax', 'pax', '盼盼'],
    defaultStage: 'lower',
    stageLabels: IP_STAGE_LABELS,
    views: {
      preschool: { front: '/ip-assets/2-1-0.png', side: '/ip-assets/2-1-1.png', back: '/ip-assets/2-1-2.png' },
      lower: { front: '/ip-assets/2-1-0.png', side: '/ip-assets/2-1-1.png', back: '/ip-assets/2-1-2.png' },
      upper: { front: '/ip-assets/2-1-0.png', side: '/ip-assets/2-1-1.png', back: '/ip-assets/2-1-2.png' },
    },
    visualAnchors: '双语体系官方角色形象，按所选学段正/侧/背参考图锁定造型与比例',
    forbiddenTraits: '禁止未经授权替换为其他动物或跨学段混用形象',
    voiceStatus: 'missing-sample',
    voiceStatusLabel: '暂无对应录音',
    voiceNote: '现有 84 份教研录音中未找到同名样本，需业务指定现有声音或补录；语种（中/英）待确认。',
  },
];

export const LINE_MOOD_OPTIONS = [
  { id: 'auto', label: '自动', apiValue: 'auto', hint: '交由语音模型按台词自动判断' },
  { id: 'calm', label: '平静', apiValue: 'calm', hint: '平稳清晰，适合讲解与旁白' },
  { id: 'happy', label: '开心', apiValue: 'happy', hint: '轻快上扬，适合招呼与表扬' },
  { id: 'surprised', label: '惊讶', apiValue: 'surprised', hint: '短停放大反应，适合发现线索' },
  { id: 'sad', label: '难过', apiValue: 'sad', hint: '放慢压低句尾，适合共情转折' },
  { id: 'urgent', label: '着急', apiValue: 'fearful/angry(待映射)', hint: '紧凑有张力，适合遇险情节' },
] as const;

export type LineMoodId = (typeof LINE_MOOD_OPTIONS)[number]['id'];

export function matchIpRoleByAlias(text: string): IpRoleSpec | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return IP_ROLES.find(role => role.aliases.some(alias => trimmed.includes(alias)));
}

export function getIpRoleById(id?: string): IpRoleSpec | undefined {
  return IP_ROLES.find(role => role.id === id);
}
