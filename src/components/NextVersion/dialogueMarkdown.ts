import type { DialogueReply } from './state';
// The fixture adapter produces the same Markdown body expected from the service.
// Legacy row payloads are supported only here, not as dedicated UI components.
export function dialogueMarkdown(reply: DialogueReply, request = ''): string {
  if (!reply.rows?.length) return reply.text;
  const columns = reply.columns || [];
  const escape = (s: string) => s.replace(/[\\`*_{}\[\]<>#|]/g, '\\$&').replace(/\n/g, ' ');
  if (/表格|对照表|对比表/.test(request)) {
    return [reply.text, '', `| ${columns.map(escape).join(' | ')} |`, `| ${columns.map(()=>'---').join(' | ')} |`,
      ...reply.rows.map(row=>`| ${row.map(escape).join(' | ')} |`)].join('\n');
  }
  if (reply.kind === 'transcript') {
    let group = '';
    return reply.text + '\n\n' + reply.rows.map(([scene,speaker,line])=>{
      const heading = group === scene ? '' : `### ${escape(scene)}\n\n`;
      group = scene;
      return heading + `**${escape(speaker)}**：${escape(line)}`;
    }).join('\n\n');
  }
  if (columns.length === 2 && columns[0] === '原文') {
    return reply.text + '\n\n' + reply.rows.map(row=>`**原文**\n\n${escape(row[0])}\n\n**修改稿**\n\n${escape(row[1])}`).join('\n\n');
  }
  return reply.text + '\n\n' + reply.rows.map(row=>`- ${row.map((cell,i)=>`**${escape(columns[i] || '')}**：${escape(cell)}`).join('；')}`).join('\n');
}
