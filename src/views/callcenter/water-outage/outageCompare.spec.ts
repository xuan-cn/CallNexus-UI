import { describe, expect, it } from 'vitest';
import {
  alignLibs,
  buildSummaryReport,
  detailItems,
  loadLibs,
  parseGisUsers,
  summaryItems,
  buildNoticeReport,
  buildRowsCsv,
  compareRows,
  countLibs,
  countOfNotice,
  metricsOf,
  readLibs,
  sumCounts,
  writeLibs
} from './outageCompare';

const acc = (...nos: string[]) => nos.map((accountNo) => ({ accountNo }));

describe('停水人工库与 GIS 库对比', () => {
  it('保存后重合户号两边都保留', () => {
    const libs = { manual: ['1', '2', '3'], gis: ['2', '3', '4'], legacy: false, history: [] };
    const extra = writeLibs({ valveSize: 'DN100', manualAccountNos: ['1'] }, libs, 't1');
    expect(extra.valveSize).toBe('DN100');
    expect(extra.manualAccountNos).toBeUndefined();
    const back = readLibs({ extra, accounts: acc('1', '2', '3', '4') });
    expect(countLibs(back)).toEqual({ manual: 3, gis: 3, both: 2 });
    expect(countOfNotice({ extra, accountCount: 4, accounts: [] })).toEqual({ manual: 3, gis: 3, both: 2 });
    expect(writeLibs(extra, back, 't2').accountLibs.history).toHaveLength(1);
  });

  it('兼容旧版合并名单', () => {
    expect(readLibs({ accounts: acc('1') }).manual).toEqual(['1']);
    expect(readLibs({ geomJson: '{}', accounts: acc('1') }).gis).toEqual(['1']);
    const mixed = { geomJson: '{}', extra: { manualAccountNos: ['1'] }, accountCount: 2 };
    expect(readLibs({ ...mixed, accounts: acc('1', '2') })).toMatchObject({ manual: ['1'], gis: ['2'], legacy: true });
    expect(countOfNotice(mixed)).toEqual({ manual: 1, gis: 1, both: 0 });
  });

  it('计算置信度与等级', () => {
    expect(metricsOf({ manual: 10, gis: 10, both: 10 })).toMatchObject({ confidence: 100, level: 'high' });
    expect(metricsOf({ manual: 5, gis: 5, both: 4 })).toMatchObject({ confidence: 66.7, hitRate: 80, missRate: 20, level: 'mid' });
    expect(metricsOf({ manual: 4, gis: 2, both: 1 })).toMatchObject({ confidence: 20, overRate: 50, level: 'low' });
    expect(metricsOf({ manual: 4, gis: 0, both: 0 })).toMatchObject({ confidence: null, levelText: '缺GIS库' });
    expect(
      sumCounts([
        { manual: 4, gis: 0, both: 0 },
        { manual: 2, gis: 2, both: 1 }
      ])
    ).toEqual({ manual: 2, gis: 2, both: 1 });
  });

  it('报告转义内容，CSV 保留户号前导零', () => {
    const libs = { manual: ['001'], gis: ['001'], legacy: false, history: [] };
    const html = buildNoticeReport({ title: '<b>x</b>' }, libs, acc('001'), 't');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('100.0%');
    expect(buildRowsCsv(compareRows(acc('001'), libs))).toContain('"=""001"""');
  });

  it('仅差前导零的户号视为同一户', () => {
    const extra = { accountLibs: { manual: ['123', '0045', 'A01'], gis: ['0123', '45', 'A1'] } };
    expect(countOfNotice({ extra })).toEqual({ manual: 3, gis: 3, both: 2 });
    const source = [{ accountNo: '123', accountName: '张三' }, ...acc('0045', 'A01', '0123', '45', 'A1')];
    const { libs, accounts, aligned } = loadLibs({ extra, accounts: source });
    expect(aligned).toBe(2);
    expect(libs.manual).toEqual(['0123', '0045', 'A01']);
    expect(accounts.find((a) => a.accountNo === '0123')?.accountName).toBe('张三');
    expect(alignLibs([], { manual: ['1', '01'], gis: ['001'] }).aligned).toBe(0);
  });

  it('扩展比率', () => {
    const m = metricsOf({ manual: 5, gis: 5, both: 4 });
    expect(m).toMatchObject({ agreeRate: 80, diffRate: 33.3 });
    expect(detailItems([{ accountNo: '1', accountName: 'a', address: 'b' }, ...acc('2')]).map((i) => i.value)).toEqual([50, 0]);
    const none = metricsOf({ manual: 1, gis: 0, both: 0 });
    expect(summaryItems([m, none]).map((i) => i.value)).toEqual([50, 0, 100, 0]);
    expect(buildSummaryReport([{ notice: {}, metrics: m }], '全部', 't')).toContain('对比完成率');
  });

  it('兼容 GIS 回传明细', () => {
    expect(parseGisUsers({ userIds: ['1', 1, ' ', 2] })).toEqual(acc('1', '2'));
    expect(parseGisUsers({ userIds: ['1'], users: [{ userId: '1', userName: '李四', mobile: '138' }, { userId: '9' }] })).toEqual([
      { accountNo: '1', accountName: '李四', phone: '138' }
    ]);
    expect(parseGisUsers({ userIds: [{ 用户号: '3', 表号: 'M3' }] })).toEqual([{ accountNo: '3', meterNo: 'M3' }]);
  });
});
