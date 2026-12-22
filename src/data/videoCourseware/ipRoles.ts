import {brandByName} from './brandVoices';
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
  releasedVoice?: { id: string; name: string; language: 'zh-CN'|'en-GB' };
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
    voiceStatusLabel: '官方声音待补录',
    voiceNote: '布布的官方声音还需补录。本节可使用通用配音。',
  },
  {
    id: 'dongdong',
    name: '东东',
    system: '博文体系',
    aliases: ['东东', '小鹿东东'],
    defaultStage: 'lower',
    stageLabels: IP_STAGE_LABELS,
    views: {
      preschool: { front: '/ip-assets/1-0-0.png', side: '/ip-assets/1-0-1.png', back: '/ip-assets/1-0-2.png' },
      lower: { front: '/ip-assets/1-1-0.png', side: '/ip-assets/1-1-1.png', back: '/ip-assets/1-1-2.png' },
      upper: { front: '/ip-assets/1-2-0.png', side: '/ip-assets/1-2-1.png', back: '/ip-assets/1-2-2.png' },
    },
    visualAnchors: '橙棕色小鹿、双角清晰、红色拉链外套、黄白条纹内搭、蓝色短裤、红白球鞋',
    forbiddenTraits: '禁止丢失鹿角或改变服装主色；第三人称引导旁白不可未经确认直接当东东本人音色',
    voiceStatus: 'pending-owner',
    voiceStatusLabel: '官方声音待确认',
    voiceNote: '东东的官方声音还在核对。本节可使用通用配音。',
  },
  {
    id: 'pax',
    name: 'Pax（盼盼）',
    system: '双语体系',
    aliases: ['Pax', 'pax', '盼盼'],
    defaultStage: 'lower',
    stageLabels: IP_STAGE_LABELS,
    views: {
      preschool: { front: '/ip-assets/2-0-0.png', side: '/ip-assets/2-0-1.png', back: '/ip-assets/2-0-2.png' },
      lower: { front: '/ip-assets/2-1-0.png', side: '/ip-assets/2-1-1.png', back: '/ip-assets/2-1-2.png' },
      upper: { front: '/ip-assets/2-2-0.png', side: '/ip-assets/2-2-1.png', back: '/ip-assets/2-2-2.png' },
    },
    visualAnchors: '双语体系官方角色形象，按所选学段正/侧/背参考图锁定造型与比例',
    forbiddenTraits: '禁止未经授权替换为其他动物或跨学段混用形象',
    voiceStatus: 'missing-sample',
    voiceStatusLabel: '官方声音暂不可用',
    voiceNote: '盼盼的官方声音暂不可用。本节可使用通用配音。',
  },
];



export function matchIpRoleByAlias(text: string): IpRoleSpec | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  return matchingRoles(trimmed)[0];
}

export function getIpRoleById(id?: string): IpRoleSpec | undefined {
  return IP_ROLES.find(role => role.id === id);
}

export function matchingRoles(text: string) {
  return IP_ROLES.filter(role => role.aliases.some(alias => {
    const name=alias.toLowerCase();
    const input=text.toLowerCase().replace(/(?:不要用|不使用|不用|去掉|别用|不要|删除|不选|不需要)\s*(?:小象布布|布布|小鹿东东|东东|盼盼|pax)/gi,'');
    return name==='pax' ? /(^|[^a-z])pax([^a-z]|$)/i.test(input) : input.indexOf(name)>=0;
  })).sort((a,b)=>firstMention(a,text)-firstMention(b,text));
}
function firstMention(role:IpRoleSpec,text:string){
 const indexes=role.aliases.map(a=>text.toLowerCase().indexOf(a.toLowerCase())).filter(n=>n>=0);
 return Math.min(...indexes);
}
export function releasedFor(role:IpRoleSpec) {
  if(role.id!=='pax')return brandByName(role.id==='bubu'?'小象布布':'小鹿东东');
  return role.voiceStatus==='ready' && role.releasedVoice?.id ? role.releasedVoice : undefined;
}
