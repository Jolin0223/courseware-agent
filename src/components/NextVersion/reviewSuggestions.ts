import type { VideoProject } from '../../data/videoCourseware/model';

interface ReviewSuggestion {
  id: string;
  sceneId: string;
  label: string;
  title: string;
  instruction: string;
  picture?: string;
}

const wukong: ReviewSuggestion[] = [
  {
    id: 'stones', sceneId: 'move', picture: 'stones', label: '石头凭空多了一块',
    title: '视频里有三块石头，到了互动页却有四块',
    instruction: '把石堆改成下二上一，顶石贴住底石。孩子只搬顶石，搬完洞口剩两块，随后出现雨字线索。',
  },
  {
    id: 'opening', sceneId: 'opening', picture: 'opening', label: '旁白像是悟空在说',
    title: '旁白介绍火焰山时，悟空却正对学生挥手',
    instruction: '把这个镜头换成悟空背对学生望向火焰山，保留完整旁白。后面邀请学生搬石头时，再给悟空正面镜头。',
  },
  {
    id: 'reward', sceneId: 'move', picture: 'reward', label: '搬完还在提示搬石头',
    title: '雨字奖励已经出现，画面上还留着搬石指令',
    instruction: '石头到位后收起搬石提示和虚线落点，让奖励字卡轻弹出现，学生就知道这一步已经完成。',
  },
  {
    id: 'layout', sceneId: 'learn', picture: 'layout', label: '字卡和操作挤在底部',
    title: '天气图下方挤着五张字卡、讲解和闯关入口',
    instruction: '左边放天气图，右边把五张字卡排成两行。底部单独留给雨字头规律和「去闯关」，保留点字听词。',
  },
  {
    id: 'instruction', sceneId: 'learn', picture: 'instruction', label: '读完字卡找不到下一步',
    title: '读完五张卡，还要自己点喇叭才能去闯关',
    instruction: '等五张字卡都点过、最后一个词读完，自动播放雨字头讲解并显示「去闯关」。保留重听入口，播放失败也可以继续。',
  },
  {
    id: 'retry', sceneId: 'quiz1', picture: 'retry', label: '错选的红叉需要退场',
    title: '选错「大风」后，应该让学生继续观察字形',
    instruction: '让错选的词卡轻晃，给一句「看看哪个字上面有雨字头」。约 1.5 秒后收起错答反馈，学生改选时立即收起，保留重试。',
  },
  {
    id: 'recap', sceneId: 'finish', picture: 'recap', label: '回顾页看不出哪些字能点',
    title: '结尾五个可以点读的字，看起来像一行正文',
    instruction: '把五个字做成独立、等宽的点读卡。天气规律另放一行，「再闯一次」放在面板下方。',
  },
];

export function reviewSuggestions(project: VideoProject): ReviewSuggestion[] {
  if (project.fixtureId === 'wukong') {
    return wukong.filter(item => project.segments.some(scene => scene.id === item.sceneId));
  }
  const first = project.segments[0];
  if (!first) return [];
  const interaction = project.segments.find(scene => scene.kind !== 'video') || first;
  const last = project.segments[project.segments.length - 1];
  return [
    {id: 'instruction', sceneId: first.id, label: '首次操作指引', title: '第一次操作时，学生要点哪里？', instruction: '首次操作前加一句简短提示，指明要点哪个物品或拖到哪里。'},
    {id: 'transition', sceneId: first.id, label: '视频结束后接到哪一步', title: '开场视频结束后，下一步操作足够清楚吗？', instruction: '结束时停在最后一帧，保留场景里的目标物，给出进入练习的按钮。'},
    {id: 'targets', sceneId: interaction.id, label: '操作目标是否容易点中', title: '学生站在大屏前，能一眼找到并点中目标吗？', instruction: '给每个可选物品留出独立的点击区域，提示文字放在操作区上方，避免遮住目标。'},
    {id: 'feedback', sceneId: interaction.id, label: '答错后的反馈', title: '答错后，学生可以立即重试吗？', instruction: '给一句具体提示，保留已完成的进度并恢复操作，让学生再试一次。'},
    {id: 'replay', sceneId: last.id, label: '下一位学生能否重新练习', title: '点「再练一次」时，上一次的答案清空了吗？', instruction: '重新练习时清空已选答案、对错标记和完成状态，回到可作答的初始画面。'},
  ];
}

export function pictureUrl(picture: string, state: 'before' | 'after') {
  return `/review-evidence/wukong/${picture}-${state}.webp`;
}
