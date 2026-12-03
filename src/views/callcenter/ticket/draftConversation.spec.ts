import { describe, expect, it } from 'vitest';
import { parseDraftConversation } from './draftConversation';

describe('draft conversation', () => {
  it('keeps call order and supports both Chinese and English speaker prefixes', () => {
    expect(parseDraftConversation('AI：您好\r\nCUSTOMER: 家里没水\n智能体：请问地址\nAGENT: 我帮您核查\n系统：转接成功')).toEqual([
      { speaker: 'ai', text: '您好' },
      { speaker: 'customer', text: '家里没水' },
      { speaker: 'ai', text: '请问地址' },
      { speaker: 'agent', text: '我帮您核查' },
      { speaker: 'system', text: '转接成功' }
    ]);
  });

  it('keeps multiline and unlabeled text without guessing the speaker', () => {
    expect(parseDraftConversation('转写摘要\n地址：阳光花园\n客户：一号楼\n二单元\n备注：路边漏水\nUNKNOWN: 好')).toEqual([
      { speaker: 'unlabeled', text: '转写摘要\n地址：阳光花园' },
      { speaker: 'customer', text: '一号楼\n二单元\n备注：路边漏水' },
      { speaker: 'unknown', text: '好' }
    ]);
  });

  it('does not render blank bubbles', () => {
    expect(parseDraftConversation()).toEqual([]);
    expect(parseDraftConversation(' \n客户：\nAI: ')).toEqual([]);
  });
});
