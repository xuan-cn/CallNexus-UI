export const conversationSpeakerLabels = {
  customer: '客户',
  ai: '智能体',
  agent: '坐席',
  system: '系统',
  unknown: '未知角色',
  unlabeled: '原始转写'
};

type Speaker = keyof typeof conversationSpeakerLabels;
type ConversationTurn = { speaker: Speaker; text: string };

const speakerByPrefix = new Map<string, Speaker>([
  ['客户', 'customer'], ['CUSTOMER', 'customer'],
  ['智能体', 'ai'], ['AI', 'ai'],
  ['坐席', 'agent'], ['AGENT', 'agent'],
  ['系统', 'system'], ['SYSTEM', 'system'],
  ['未知', 'unknown'], ['UNKNOWN', 'unknown']
]);

export function parseDraftConversation(conversation?: string): ConversationTurn[] {
  if (!conversation?.trim()) return [];
  const turns: ConversationTurn[] = [];
  for (const line of conversation.split(/\r\n?|\n/)) {
    const match = line.match(/^\s*([^:：]+?)\s*[:：]\s*(.*)$/);
    const speaker = match && speakerByPrefix.get(match[1].toUpperCase());
    if (match && speaker) {
      turns.push({ speaker, text: match[2] });
    } else if (turns.length) {
      turns[turns.length - 1].text += '\n' + line;
    } else if (line.trim()) {
      turns.push({ speaker: 'unlabeled', text: line });
    }
  }
  return turns.map((turn) => ({ ...turn, text: turn.text.trim() })).filter((turn) => turn.text);
}
