import { describe, expect, it } from 'vitest';
import type { CallRecordVO } from '@/api/callcenter/call-record/types';
import { recentCallerProfile } from './recentCallerProfile';

const now = Date.parse('2026-12-10T12:00:00Z');
const caller = '0012345678';

function record(id: number, hoursAgo: number, overrides: Partial<CallRecordVO> = {}): CallRecordVO {
  return {
    id, nodeId: 1, direction: 'INBOUND', callerNumber: caller, callStatus: 'ENDED',
    startedAt: new Date(now - hoursAgo * 3600000).toISOString(),
    durationSeconds: 10, billableSeconds: 0, ...overrides
  };
}

describe('recent caller profile', () => {
  it('counts distinct completed inbound calls for the exact caller', () => {
    const rows = [
      record(1, 1, { businessCallId: 'same-call' }),
      record(2, 2, { businessCallId: 'same-call' }),
      record(3, 3, { direction: 'OUTBOUND' }),
      record(4, 4, { callerNumber: '00123456789' }),
      record(5, 5, { callStatus: 'RINGING' }),
      record(6, 7 * 24 + 1),
      record(7, 30, { billableSeconds: 10 })
    ];
    expect(recentCallerProfile(rows, caller, now)).toEqual({ tags: ['重复来电'], total: 2, daily: 1, missed: 1 });
  });

  it('uses at most the five newest results and marks frequent calls separately from missed calls', () => {
    const rows = [record(6, 60), record(5, 48), record(4, 30), record(3, 3), record(2, 2), record(1, 1)];
    expect(recentCallerProfile(rows, caller, now)).toEqual({
      tags: ['24 小时频繁来电', '多次未接通'], total: 5, daily: 3, missed: 5
    });
  });
});
