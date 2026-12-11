import type { CallRecordVO } from '@/api/callcenter/call-record/types';

export function recentCallerProfile(records: CallRecordVO[], caller: string, now = Date.now()) {
  const seen = new Set<string>();
  const recent = records
    .filter((record) => record.direction === 'INBOUND' && record.callStatus === 'ENDED' && record.callerNumber?.trim() === caller)
    .map((record) => ({ record, started: Date.parse((record.startedAt || '').replace(' ', 'T')) }))
    .filter(({ started }) => started <= now && now - started <= 7 * 86400000)
    .sort((a, b) => b.started - a.started)
    .filter(({ record }) => {
      const key = record.businessCallId || String(record.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 5);
  const daily = recent.filter(({ started }) => now - started <= 86400000).length;
  const missed = recent.filter(({ record }) => !record.answeredAt && !record.billableSeconds).length;
  const tags: string[] = [];
  if (daily >= 3) tags.push('24 小时频繁来电');
  else if (recent.length >= 2) tags.push('重复来电');
  if (missed >= 2) tags.push('多次未接通');
  return { tags, total: recent.length, daily, missed };
}
