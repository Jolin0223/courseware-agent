import type { ClassicTextItem, TeachingContentSource, TeachingWordItem, UploadedAttachment } from '../../types';
import { CLASSIC_TEXT_CATALOG, classicTextToSource } from '../classicTexts';
import { IP_ROLES, IP_STAGE_LABELS, matchIpRoleByAlias, type IpRoleSpec, type IpStage } from './ipRoles';

export interface AutoWordBookUnit {
  id: string;
  series: string;
  grade: string;
  term: string;
  unit: string;
  label: string;
  matchTokens: string[];
  words: Array<{ word: string; phonetic: string; meaning: string }>;
}

export const AUTO_WORDBOOK_CATALOG: AutoWordBookUnit[] = [
  {
    id: 'pep-g3a-u1',
    series: '人教PEP',
    grade: '三年级',
    term: '上册',
    unit: 'Unit 1',
    label: '人教PEP 三年级上册 Unit 1 Hello!（文具与问候）',
    matchTokens: ['人教', '三上', '三年级', '上册', '上学期', '第一单元', 'unit 1', 'unit1', '文具'],
    words: [
      { word: 'ruler', phonetic: '/ˈruːlə(r)/', meaning: '尺子' },
      { word: 'pencil', phonetic: '/ˈpensl/', meaning: '铅笔' },
      { word: 'eraser', phonetic: '/ɪˈreɪzə(r)/', meaning: '橡皮' },
      { word: 'crayon', phonetic: '/ˈkreɪən/', meaning: '蜡笔' },
      { word: 'bag', phonetic: '/bæɡ/', meaning: '包；书包' },
      { word: 'pen', phonetic: '/pen/', meaning: '钢笔' },
      { word: 'pencil box', phonetic: '/ˈpensl bɒks/', meaning: '铅笔盒' },
      { word: 'book', phonetic: '/bʊk/', meaning: '书' },
    ],
  },
  {
    id: 'renjiao1-g1a-u1',
    series: '人教一起',
    grade: '一年级',
    term: '上册',
    unit: 'Unit 1',
    label: '人教一起 一年级上册 Unit 1 School',
    matchTokens: ['人教一起', '一上', '一年级', '上册', '上学期', '第一单元', 'unit 1', 'unit1'],
    words: [
      { word: 'book', phonetic: '/bʊk/', meaning: '书' },
      { word: 'ruler', phonetic: '/ˈruːlə(r)/', meaning: '尺子' },
      { word: 'pencil', phonetic: '/ˈpensl/', meaning: '铅笔' },
      { word: 'schoolbag', phonetic: '/ˈskuːlbæɡ/', meaning: '书包' },
      { word: 'teacher', phonetic: '/ˈtiːtʃə(r)/', meaning: '老师' },
      { word: 'I', phonetic: '/aɪ/', meaning: '我' },
      { word: 'have', phonetic: '/hæv/', meaning: '有' },
      { word: 'a/an', phonetic: '/ə; æn/', meaning: '一个' },
    ],
  },
  {
    id: 'renjiao1-g2a-u1',
    series: '人教一起',
    grade: '二年级',
    term: '上册',
    unit: 'Unit 1',
    label: '人教一起 二年级上册 Unit 1 My Family',
    matchTokens: ['人教', '二上', '二年级', '家庭', 'family', '第一单元', 'unit 1', 'unit1'],
    words: [
      { word: 'father', phonetic: '/ˈfɑːðə(r)/', meaning: '爸爸' },
      { word: 'mother', phonetic: '/ˈmʌðə(r)/', meaning: '妈妈' },
      { word: 'brother', phonetic: '/ˈbrʌðə(r)/', meaning: '兄弟' },
      { word: 'sister', phonetic: '/ˈsɪstə(r)/', meaning: '姐妹' },
      { word: 'grandmother', phonetic: '/ˈɡrænmʌðə(r)/', meaning: '奶奶；外婆' },
      { word: 'grandfather', phonetic: '/ˈɡrænfɑːðə(r)/', meaning: '爷爷；外公' },
      { word: 'who', phonetic: '/huː/', meaning: '谁' },
      { word: 'he', phonetic: '/hiː/', meaning: '他' },
      { word: 'she', phonetic: '/ʃiː/', meaning: '她' },
    ],
  },
  {
    id: 'bilingual-pu1-u1',
    series: '双语 PU',
    grade: '幼儿',
    term: '上册',
    unit: 'Unit 1',
    label: '双语 PU1 Unit 1 Our Classroom',
    matchTokens: ['双语', 'pu1', 'pu', 'classroom', '第一单元', 'unit 1', 'unit1'],
    words: [
      { word: 'desk', phonetic: '/desk/', meaning: '课桌' },
      { word: 'chair', phonetic: '/tʃeə(r)/', meaning: '椅子' },
      { word: 'book', phonetic: '/bʊk/', meaning: '书' },
      { word: 'bag', phonetic: '/bæɡ/', meaning: '书包' },
      { word: 'pencil', phonetic: '/ˈpensl/', meaning: '铅笔' },
      { word: 'rubber', phonetic: '/ˈrʌbə(r)/', meaning: '橡皮（英音）' },
    ],
  },
];

export function matchClassicTextFromPrompt(text: string): ClassicTextItem | undefined {
  const q = text.trim();
  if (!q) return undefined;
  const hits=CLASSIC_TEXT_CATALOG.filter(x=>x.status==='approved'&&(q.includes(x.title)||q.includes(x.lines[0].text.slice(0,5)))&&(!q.includes('人教')||x.book.includes('人教'))&&(!q.includes('妙笔')||x.book==='妙笔')&&!q.includes('书香'));
  return hits.length===1?hits[0]:undefined;
}

function requestedWords(text:string,unit?:AutoWordBookUnit){
 if(!unit||!/只[用讲教选]|仅[用讲教选]|只要/.test(text))return unit;
 const part=text.split(/只[用讲教选]|仅[用讲教选]|只要/).pop()!.toLowerCase();
 const words=unit.words.filter(w=>new RegExp('(?:^|[^a-z])'+w.word+'(?![a-z]'+(w.word==='pencil'?'| box':'')+')').test(part));
 return words.length?{...unit,words}:undefined;
}
export function matchWordBookFromPrompt(text: string): AutoWordBookUnit | undefined {
  const q = text.toLowerCase();
  if (/\bpw\d*\b/i.test(text)) return undefined;
  const wantsEnglishUnit =
    /(单词|词汇|词书|英语|英音|人教|pep|pu1|unit\s*1|第一单元|上学期|上册)/i.test(text);
  if (!wantsEnglishUnit||!/(词书|单词|词汇|英语|英音|pep|pu1|unit|文具)/i.test(q)||!/(第一单元|unit\s*1\b|文具|classroom|family)/i.test(q)||/下册|unit\s*[2-9]|第[二三四五六]单元/.test(q)) return undefined;
  // Ignore pure Chinese classic-text requests that don't mention English/unit
  if (/古诗|古文|小古文|甄女|静夜思|咏鹅/.test(text) && !/(单词|词汇|词书|英语|unit|pep|pu1)/i.test(text)) {
    return undefined;
  }
  if (/二年级|二上|家庭|family/.test(text)) return requestedWords(text,AUTO_WORDBOOK_CATALOG.find(u => u.id === 'renjiao1-g2a-u1'));
  if (/一年级|一上/.test(text) && /人教/.test(text)) return requestedWords(text,AUTO_WORDBOOK_CATALOG.find(u => u.id === 'renjiao1-g1a-u1'));
  if (/pu1|双语|classroom/.test(text.toLowerCase())) return requestedWords(text,AUTO_WORDBOOK_CATALOG.find(u => u.id === 'bilingual-pu1-u1'));
  if (/三上|三年级/.test(q)&&/人教|pep/.test(q)) {
    return requestedWords(text,AUTO_WORDBOOK_CATALOG.find(u => u.id === 'pep-g3a-u1'));
  }
  return undefined;
}

export function wordBookUnitToSource(unit: AutoWordBookUnit, id?: string): TeachingContentSource {
  const wordItems: TeachingWordItem[] = unit.words.map(w => ({
    id: `${unit.id}-${w.word.toLowerCase().replace(/\s+/g, '-')}`,
    word: w.word,
    phonetic: w.phonetic,
    meaning: w.meaning,
    audioAvailable: true,
    unit: unit.unit,
  }));
  return {
    id: id || `auto-wb-${unit.id}`,
    type: 'word-book',
    name: `${unit.series} ${unit.grade}${unit.term} · ${unit.unit}`,
    sourceLabel: '提示词自动匹配 · 双语词书与标准发音',
    summary: `${unit.series} ${unit.grade}${unit.term} ${unit.unit} · 自动拉取 ${wordItems.length} 个单词与英式标准发音`,
    itemCount: wordItems.length,
    items: wordItems.map(w => w.word),
    wordItems,
    unit: unit.unit,
    wordBook: { grade: unit.grade, term: unit.term, series: unit.series, book: `${unit.series} ${unit.grade}${unit.term}` },
  };
}

export function inferIpStageFromPrompt(text: string, role: IpRoleSpec): IpStage {
  const local=role.aliases.map(alias=>new RegExp('(幼儿|小低|小高)(?:的)?'+alias,'i').exec(text.replace(/\s/g,''))).find(Boolean);
  if(local)return local[1]==='幼儿'?'preschool':local[1]==='小高'?'upper':'lower';
  if (/幼儿|小班|中班|大班|启蒙/.test(text)) return 'preschool';
  if (/小高|四年级|五年级|六年级|高年级/.test(text)) return 'upper';
  if (/小低|一年级|二年级|三年级|一上|二上|三上|低年级/.test(text)) return 'lower';
  return role.defaultStage;
}

export interface AutoResolvedAssets {
  attachments: UploadedAttachment[];
  matchedClassic?: ClassicTextItem;
  matchedWordBook?: AutoWordBookUnit;
  matchedIp?: { role: IpRoleSpec; stage: IpStage };
  summaryLines: string[];
}

export function autoResolvePromptAssets(
  promptText: string,
  existingAttachments: UploadedAttachment[] = [],
): AutoResolvedAssets {
  const attachments: UploadedAttachment[] = [...existingAttachments];
  const summaryLines: string[] = [];

  let matchedClassic: ClassicTextItem | undefined;
  const hasClassicAlready = attachments.some(a => a.teachingSource?.type === 'classic-text');
  if (!hasClassicAlready) {
    matchedClassic = matchClassicTextFromPrompt(promptText);
    if (matchedClassic) {
      const src = classicTextToSource(matchedClassic, `auto-classic-${matchedClassic.id}`);
      src.sourceLabel = '提示词自动匹配 · 博文古诗文';
      attachments.push({ id: src.id, type: 'classic-text', name: src.name, teachingSource: src });
      summaryLines.push(`已自动匹配博文古诗文：${matchedClassic.book}·${matchedClassic.grade}${matchedClassic.term}《${matchedClassic.title}》`);
    }
  }

  let matchedWordBook: AutoWordBookUnit | undefined;
  const hasWordBookAlready = attachments.some(a => a.teachingSource?.type === 'word-book');
  if (!hasWordBookAlready) {
    matchedWordBook = matchWordBookFromPrompt(promptText);
    if (matchedWordBook) {
      const src = wordBookUnitToSource(matchedWordBook);
      attachments.push({ id: src.id, type: 'word-book', name: src.name, teachingSource: src });
      summaryLines.push(`已自动匹配双语词书与标准发音：${matchedWordBook.series} ${matchedWordBook.grade}${matchedWordBook.term} ${matchedWordBook.unit}（${matchedWordBook.words.length} 词）`);
    }
  }

  const role = matchIpRoleByAlias(promptText);
  let matchedIp: { role: IpRoleSpec; stage: IpStage } | undefined;
  if (role) {
    const stage = inferIpStageFromPrompt(promptText, role);
    matchedIp = { role, stage };
    summaryLines.push(`已自动匹配官方 IP：${role.name}（${IP_STAGE_LABELS[stage]}学段 · 正/侧/背参考图与头部圆头像）`);
  }

  return { attachments, matchedClassic, matchedWordBook, matchedIp, summaryLines };
}

export function getHeroAvatarUrl(ipBindings?: Array<{ ipRoleId: IpRoleSpec['id']; stage: IpStage }>): {
  heroName: string;
  heroAvatarUrl: string;
} {
  const first = ipBindings?.[0];
  if (first) {
    const role = IP_ROLES.find(r => r.id === first.ipRoleId);
    if (role) {
      return { heroName: role.name, heroAvatarUrl: role.views[first.stage].front };
    }
  }
  return { heroName: '孙悟空', heroAvatarUrl: '/wukong/assets/images/v21/wukong-cloud-cutout.png' };
}
