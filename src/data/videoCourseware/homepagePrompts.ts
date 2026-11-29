import prompt03 from './homepagePrompts/VH-03_Panda买新玩具.txt?raw';
import prompt04 from './homepagePrompts/VH-04_悟空雨字头.txt?raw';
import prompt05 from './homepagePrompts/VH-05_悟空赴宴.txt?raw';
import prompt06 from './homepagePrompts/VH-06_Bobo魔法午餐车.txt?raw';
import prompt01 from './homepagePrompts/VH-01_量词游乐园.txt?raw';
import prompt02 from './homepagePrompts/VH-02_小熊野餐分饼干.txt?raw';
import prompt09 from './homepagePrompts/VH-09_AnimalFriends.txt?raw';
import prompt07 from './homepagePrompts/VH-07_森林路标找朋友.txt?raw';
import prompt08 from './homepagePrompts/VH-08_宝石寻宝.txt?raw';
import prompt12 from './homepagePrompts/VH-12_MyBreakfast.txt?raw';
import prompt10 from './homepagePrompts/VH-10_小兔的花园日记.txt?raw';
import prompt11 from './homepagePrompts/VH-11_图形小镇修房子.txt?raw';

export interface VideoHomepagePrompt {
  label: string;
  prompt: string;
  subject: '语文' | '数学' | '英语';
}

// One English, Chinese and math example per page. The first page highlights
// Panda, Wukong's weather-character adventure and Wukong's outfit combinations.
// Raw text files preserve the complete reviewed generation inputs.
export const VIDEO_HOMEPAGE_PROMPT_GROUPS: VideoHomepagePrompt[][] = [
  [
    { label: 'Panda买新玩具学英语', subject: '英语', prompt: prompt03 },
    { label: '悟空借扇探秘雨字头', subject: '语文', prompt: prompt04 },
    { label: '悟空赴宴学有序搭配', subject: '数学', prompt: prompt05 },
  ],
  [
    { label: 'Bobo魔法餐车学单复数', subject: '英语', prompt: prompt06 },
    { label: '小兔花园日记练组句', subject: '语文', prompt: prompt10 },
    { label: '小熊野餐学平均分', subject: '数学', prompt: prompt02 },
  ],
  [
    { label: '动物朋友拍照学英语', subject: '英语', prompt: prompt09 },
    { label: '逛游乐园学量词搭配', subject: '语文', prompt: prompt01 },
    { label: '宝石寻宝学10以内加法', subject: '数学', prompt: prompt08 },
  ],
  [
    { label: '小熊早餐学礼貌点餐', subject: '英语', prompt: prompt12 },
    { label: '森林路标辨认形近字', subject: '语文', prompt: prompt07 },
    { label: '小熊修房子认识图形', subject: '数学', prompt: prompt11 },
  ],
];
