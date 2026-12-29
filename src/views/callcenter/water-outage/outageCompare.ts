import type { WaterOutageAccountItem, WaterOutageNotice } from '@/api/callcenter/water-outage/types';

/** 停水通知的两套户号库。生效名单（accounts）是两者的并集，扩展字段只记录归属。 */
export interface AccountLibs {
  manual: string[];
  gis: string[];
  /** 由旧版合并名单推断，重合户号的归属可能已丢失 */
  legacy: boolean;
  history: CompareSnapshot[];
}

export interface CompareCounts {
  manual: number;
  gis: number;
  both: number;
}

export interface CompareSnapshot extends CompareCounts {
  at: string;
}

export type CompareKind = 'both' | 'manual' | 'gis';
export type CompareRow = WaterOutageAccountItem & { kind: CompareKind };

export interface CompareMetrics extends CompareCounts {
  comparable: boolean;
  manualOnly: number;
  gisOnly: number;
  union: number;
  /** 以下百分比为 0-100，不可对比时为 null */
  confidence: number | null;
  hitRate: number | null;
  precision: number | null;
  missRate: number | null;
  overRate: number | null;
  agreeRate: number | null;
  diffRate: number | null;
  level: 'high' | 'mid' | 'low' | 'none';
  levelText: string;
}

export interface ReportNotice {
  noticeNo?: string;
  title?: string;
  templateLabel?: string;
  startTime?: string;
  endTime?: string;
  impactScope?: string;
  sourceUnit?: string;
}

export const KIND_TEXT: Record<CompareKind, string> = {
  both: '两库一致',
  manual: '仅人工库',
  gis: '仅GIS库'
};

export const HIGH_CONFIDENCE = 85;
export const MID_CONFIDENCE = 60;
const HISTORY_LIMIT = 10;

export const METRIC_RULES: [string, string][] = [
  ['置信度', '两库一致户数 ÷ 两库合计户数（去重）'],
  ['置信等级', `≥${HIGH_CONFIDENCE}% 为高，${MID_CONFIDENCE}%～${HIGH_CONFIDENCE}% 为中，<${MID_CONFIDENCE}% 为低`],
  ['GIS 命中率', '两库一致户数 ÷ 人工库户数'],
  ['GIS 准确率', '两库一致户数 ÷ GIS 智能停水库户数'],
  ['GIS 漏判率', '仅人工库户数 ÷ 人工库户数'],
  ['GIS 多判率', '仅 GIS 库户数 ÷ GIS 智能停水库户数'],
  ['综合匹配率', '2 × 两库一致户数 ÷（人工库户数 + GIS 库户数），即命中率与准确率的调和平均'],
  ['差异率', '（仅人工库户数 + 仅 GIS 库户数）÷ 两库合计户数（去重）'],
  ['户号匹配', '两库纯数字户号仅开头的 0 不同（如 0123 与 123）时视为同一户，保留带 0 的写法']
];

export const DETAIL_RULES: [string, string][] = [
  ['档案完整率', '同时有户名和地址的户数 ÷ 两库合计户数（去重）'],
  ['电话覆盖率', '有联系电话的户数 ÷ 两库合计户数（去重）']
];

export const SUMMARY_RULES: [string, string][] = [
  ['对比完成率', '已完成对比的通知数 ÷ 统计范围内通知数'],
  ['高置信率', '高置信通知数 ÷ 已完成对比的通知数'],
  ['中高置信率', '（高置信 + 中置信）通知数 ÷ 已完成对比的通知数'],
  ['低置信率', '低置信通知数 ÷ 已完成对比的通知数']
];

export const emptyLibs = (): AccountLibs => ({ manual: [], gis: [], legacy: false, history: [] });

export const uniqNos = (list: unknown): string[] => {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  for (const item of list) {
    const no = String(item ?? '').trim();
    if (no) seen.add(no);
  }
  return [...seen];
};

type TwoLibs = Pick<AccountLibs, 'manual' | 'gis'>;

const looseKey = (no: string) => (/^\d+$/.test(no) ? no.replace(/^0+(?=\d)/, '') : no);

/** 该库里归一后只对应一个户号的映射；同一库内有多个写法时有歧义，记为空 */
const looseIndex = (nos: string[]) => {
  const index = new Map<string, string>();
  for (const no of nos) {
    const key = looseKey(no);
    index.set(key, index.has(key) && index.get(key) !== no ? '' : no);
  }
  return index;
};

/** Excel 常把户号开头的 0 丢掉。返回 需要改写的户号 → 保留前导零的户号 */
const aliasMap = ({ manual, gis }: TwoLibs) => {
  const alias = new Map<string, string>();
  if (!manual.length || !gis.length) return alias;
  const left = looseIndex(manual);
  const right = looseIndex(gis);
  for (const [key, m] of left) {
    const g = right.get(key);
    if (!m || !g || m === g) continue;
    if (m.length > g.length) alias.set(g, m);
    else alias.set(m, g);
  }
  return alias;
};

const applyAlias = (libs: TwoLibs, alias: Map<string, string>): TwoLibs => ({
  manual: libs.manual.map((no) => alias.get(no) || no),
  gis: libs.gis.map((no) => alias.get(no) || no)
});

/** 在名单中查找同一户（容忍前导零差异） */
export const findSameNo = (nos: Iterable<string>, no: string) => {
  const key = looseKey(no);
  let hit = '';
  for (const item of nos) {
    if (item === no) return item;
    if (looseKey(item) === key) hit = item;
  }
  return hit;
};

export const DETAIL_KEYS = ['accountName', 'meterNo', 'address', 'phone', 'remark'] as const;

/** 用 from 补齐 target 的空缺信息，返回是否有改动 */
export const fillBlanks = (target: WaterOutageAccountItem, from: Partial<WaterOutageAccountItem>) => {
  let changed = false;
  for (const key of DETAIL_KEYS) {
    if (!target[key] && from[key]) {
      target[key] = from[key];
      changed = true;
    }
  }
  return changed;
};

export const alignLibs = <T extends TwoLibs>(accounts: WaterOutageAccountItem[], libs: T) => {
  const alias = aliasMap(libs);
  if (!alias.size) return { accounts, libs, aligned: 0 };
  const merged = new Map<string, WaterOutageAccountItem>();
  for (const row of accounts) {
    const raw = String(row.accountNo ?? '').trim();
    const no = alias.get(raw) || raw;
    const kept = merged.get(no);
    if (kept) fillBlanks(kept, row);
    else merged.set(no, { ...row, accountNo: no });
  }
  return { accounts: [...merged.values()], libs: { ...libs, ...applyAlias(libs, alias) } as T, aligned: alias.size };
};

type LibSource = Pick<WaterOutageNotice, 'extra' | 'geomJson' | 'accountCount' | 'accounts'>;

export const readLibs = (source: LibSource): AccountLibs => {
  const libs = readRawLibs(source);
  return { ...libs, ...applyAlias(libs, aliasMap(libs)) };
};

/** 读取两库并把对齐后的名单合并 */
export const loadLibs = (source: LibSource) => {
  const accounts = source.accounts || [];
  return alignLibs<AccountLibs>(accounts, readRawLibs({ ...source, accounts }));
};

const readRawLibs = (source: LibSource): AccountLibs => {
  const all = uniqNos((source.accounts || []).map((row) => row.accountNo));
  const extra = source.extra || {};
  const oldManual = new Set(uniqNos(extra.manualAccountNos));
  const legacyGis = !!source.geomJson || Array.isArray(extra.manualAccountNos);
  const isLegacyGis = (no: string) => legacyGis && !oldManual.has(no);

  const saved = extra.accountLibs;
  if (saved && Array.isArray(saved.manual) && Array.isArray(saved.gis)) {
    const present = new Set(all);
    const manual = uniqNos(saved.manual).filter((no) => present.has(no));
    const gis = uniqNos(saved.gis).filter((no) => present.has(no));
    const known = new Set([...manual, ...gis]);
    // 其他入口补进来的户号沿用旧规则归类
    for (const no of all) {
      if (known.has(no)) continue;
      (isLegacyGis(no) ? gis : manual).push(no);
    }
    return {
      manual,
      gis,
      legacy: !!saved.legacy && manual.length > 0 && gis.length > 0,
      history: Array.isArray(saved.history) ? saved.history : []
    };
  }
  const manual = all.filter((no) => !isLegacyGis(no));
  const gis = all.filter(isLegacyGis);
  return { manual, gis, legacy: manual.length > 0 && gis.length > 0, history: [] };
};

export const countLibs = (raw: TwoLibs): CompareCounts => {
  const libs = applyAlias(raw, aliasMap(raw));
  const gis = new Set(libs.gis);
  return {
    manual: libs.manual.length,
    gis: gis.size,
    both: libs.manual.filter((no) => gis.has(no)).length
  };
};

/** 列表接口不带户号明细，直接按扩展字段计算 */
export const countOfNotice = (source: LibSource): CompareCounts => {
  if (source.accounts?.length) return countLibs(readLibs(source));
  const total = source.accountCount || 0;
  const extra = source.extra || {};
  const saved = extra.accountLibs;
  if (saved && Array.isArray(saved.manual) && Array.isArray(saved.gis)) {
    return countLibs({ manual: uniqNos(saved.manual), gis: uniqNos(saved.gis) });
  }
  if (source.geomJson || Array.isArray(extra.manualAccountNos)) {
    const manual = Math.min(total, uniqNos(extra.manualAccountNos).length);
    return { manual, gis: total - manual, both: 0 };
  }
  return { manual: total, gis: 0, both: 0 };
};

export const writeLibs = (extra: Record<string, any> | undefined, libs: AccountLibs, at: string) => {
  const next = { ...(extra || {}) };
  delete next.manualAccountNos;
  const counts = countLibs(libs);
  const history = [...libs.history];
  if (counts.manual && counts.gis) {
    const last = history[0];
    if (!last || last.manual !== counts.manual || last.gis !== counts.gis || last.both !== counts.both) {
      history.unshift({ at, ...counts });
    }
  }
  next.accountLibs = {
    manual: libs.manual,
    gis: libs.gis,
    // 旧版推断标记保留到其中一库被整体重建
    ...(libs.legacy && counts.manual && counts.gis ? { legacy: true } : {}),
    ...(history.length ? { history: history.slice(0, HISTORY_LIMIT) } : {})
  };
  return next;
};

const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

export const metricsOf = (counts: CompareCounts): CompareMetrics => {
  const { manual, gis, both } = counts;
  const manualOnly = manual - both;
  const gisOnly = gis - both;
  const union = both + manualOnly + gisOnly;
  const comparable = manual > 0 && gis > 0;
  const base = { manual, gis, both, comparable, manualOnly, gisOnly, union };
  if (!comparable) {
    return {
      ...base,
      confidence: null,
      hitRate: null,
      precision: null,
      missRate: null,
      overRate: null,
      agreeRate: null,
      diffRate: null,
      level: 'none',
      levelText: !manual && !gis ? '暂无数据' : !gis ? '缺GIS库' : '缺人工库'
    };
  }
  const confidence = pct(both, union);
  const [level, levelText]: [CompareMetrics['level'], string] =
    confidence >= HIGH_CONFIDENCE ? ['high', '高'] : confidence >= MID_CONFIDENCE ? ['mid', '中'] : ['low', '低'];
  return {
    ...base,
    confidence,
    hitRate: pct(both, manual),
    missRate: pct(manualOnly, manual),
    precision: pct(both, gis),
    overRate: pct(gisOnly, gis),
    agreeRate: pct(2 * both, manual + gis),
    diffRate: pct(manualOnly + gisOnly, union),
    level,
    levelText
  };
};

export const sumCounts = (list: CompareCounts[]): CompareCounts =>
  list
    .filter((c) => c.manual > 0 && c.gis > 0)
    .reduce((acc, c) => ({ manual: acc.manual + c.manual, gis: acc.gis + c.gis, both: acc.both + c.both }), {
      manual: 0,
      gis: 0,
      both: 0
    });

export const compareRows = (accounts: WaterOutageAccountItem[], libs: Pick<AccountLibs, 'manual' | 'gis'>): CompareRow[] => {
  const manual = new Set(libs.manual);
  const gis = new Set(libs.gis);
  const rows: CompareRow[] = [];
  for (const row of accounts) {
    const no = String(row.accountNo);
    const m = manual.has(no);
    const g = gis.has(no);
    if (m || g) rows.push({ ...row, kind: m && g ? 'both' : m ? 'manual' : 'gis' });
  }
  const order: Record<CompareKind, number> = { manual: 0, gis: 1, both: 2 };
  return rows.sort((a, b) => order[a.kind] - order[b.kind]);
};

export const fmtPct = (value: number | null) => (value == null ? '—' : `${value.toFixed(1)}%`);

export const conclusionOf = (m: CompareMetrics): string => {
  if (!m.comparable) {
    if (!m.manual && !m.gis) return '人工库和 GIS 智能停水库均无数据，暂无法对比分析。';
    return m.gis ? '缺少人工库数据，请补充人工核实的户号后再对比分析。' : '缺少 GIS 智能停水库数据，请通过 GIS 圈选获取受影响户号后再对比分析。';
  }
  const head = `人工库 ${m.manual} 户，GIS 智能停水库 ${m.gis} 户，两库一致 ${m.both} 户，置信度 ${fmtPct(m.confidence)}（${m.levelText}）。`;
  if (!m.manualOnly && !m.gisOnly) return `${head}两库结果完全一致。`;
  const advice =
    m.level === 'high'
      ? '两库结果基本一致，建议核对少量差异户号。'
      : m.level === 'mid'
        ? '两库结果存在一定差异，建议人工复核差异户号。'
        : '两库结果差异较大，建议重新核实停水范围和关阀信息。';
  const bias =
    m.manualOnly > m.gisOnly
      ? `差异以 GIS 漏判为主（${m.manualOnly} 户），GIS 覆盖范围可能偏小。`
      : m.gisOnly > m.manualOnly
        ? `差异以 GIS 多判为主（${m.gisOnly} 户），GIS 覆盖范围可能偏大或人工库未录全。`
        : `漏判与多判各 ${m.manualOnly} 户，两库覆盖范围可能存在偏移。`;
  return head + advice + bias;
};

export interface RateItem {
  label: string;
  value: number | null;
  tip: string;
}

const rateItems = (rules: [string, string][], values: (number | null)[]): RateItem[] =>
  values.map((value, i) => ({ label: rules[i][0], tip: rules[i][1], value }));

export const metricItems = (m: CompareMetrics) =>
  rateItems(METRIC_RULES.slice(2), [m.hitRate, m.precision, m.missRate, m.overRate, m.agreeRate, m.diffRate]);

const has = (v?: string) => !!String(v ?? '').trim();
const rateOf = (part: number, total: number) => (total > 0 ? pct(part, total) : null);

/** 缺少户名或地址的名单项需要补全 */
export const needsFill = (row: WaterOutageAccountItem) => !has(row.accountName) || !has(row.address);

export const detailItems = (rows: WaterOutageAccountItem[]) =>
  rateItems(DETAIL_RULES, [
    rateOf(rows.filter((r) => !needsFill(r)).length, rows.length),
    rateOf(rows.filter((r) => has(r.phone)).length, rows.length)
  ]);

export const summaryItems = (list: CompareMetrics[]) => {
  const done = list.filter((m) => m.comparable);
  const count = (level: string) => done.filter((m) => m.level === level).length;
  return rateItems(SUMMARY_RULES, [
    rateOf(done.length, list.length),
    rateOf(count('high'), done.length),
    rateOf(count('high') + count('mid'), done.length),
    rateOf(count('low'), done.length)
  ]);
};

const GIS_FIELDS: Record<'accountNo' | 'accountName' | 'meterNo' | 'address' | 'phone', [number, string[]]> = {
  accountNo: [Infinity, ['accountNo', 'userId', 'userNo', 'userCode', 'yhh', '用户号', '户号', '用户编号']],
  accountName: [128, ['accountName', 'userName', 'customerName', 'yhmc', '用户名称', '户名']],
  meterNo: [64, ['meterNo', 'meterCode', 'meterNumber', 'bsh', '表号', '表身号', '水表编号']],
  address: [512, ['address', 'userAddress', 'addr', 'dz', '用户地址', '地址']],
  phone: [32, ['phone', 'mobile', 'mobilePhone', 'telephone', 'tel', 'sjhm', '手机号码', '联系电话']]
};

/** GIS 回传目前只有 userIds；预留接收带档案的明细（users / userList / accounts，或 userIds 里的对象） */
export const parseGisUsers = (payload: any): WaterOutageAccountItem[] => {
  const result = new Map<string, WaterOutageAccountItem>();
  const read = (item: any): WaterOutageAccountItem | null => {
    if (item == null) return null;
    if (typeof item !== 'object') {
      const no = String(item).trim();
      return no ? { accountNo: no } : null;
    }
    const row: any = {};
    for (const [key, [max, names]] of Object.entries(GIS_FIELDS)) {
      const name = names.find((n) => ['string', 'number'].includes(typeof item[n]) && String(item[n]).trim());
      if (name) row[key] = String(item[name]).trim().slice(0, max);
    }
    return row.accountNo ? row : null;
  };
  const ids: any[] = Array.isArray(payload?.userIds) ? payload.userIds : [];
  for (const id of ids) {
    const row = read(id);
    if (row && !result.has(row.accountNo)) result.set(row.accountNo, row);
  }
  const onlyListed = result.size > 0;
  for (const listKey of ['users', 'userList', 'affectedUsers', 'accounts']) {
    if (!Array.isArray(payload?.[listKey])) continue;
    for (const item of payload[listKey]) {
      const row = read(item);
      if (!row) continue;
      const kept = result.get(row.accountNo);
      if (kept) fillBlanks(kept, row);
      else if (!onlyListed) result.set(row.accountNo, row);
    }
  }
  return [...result.values()];
};

export const formatNow = (d = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const period = (n: ReportNotice) => `${n.startTime || '—'} 至 ${n.endTime || '—'}`;

const htmlTable = (head: string[] | null, rows: unknown[][]) =>
  `<table>${head ? `<tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>` : ''}${rows
    .map(
      (r) => `<tr>${r.map((c, i) => (!head && i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c === '' || c == null ? '—' : c)}</td>`)).join('')}</tr>`
    )
    .join('')}</table>`;

const metricsTable = (m: CompareMetrics, more: RateItem[] = []) =>
  htmlTable(
    ['指标', '数值', '指标', '数值'],
    [
      ['人工库户数', m.manual, 'GIS 智能停水库户数', m.gis],
      ['两库一致户数', m.both, '两库合计户数（去重）', m.union],
      ['仅人工库户数', m.manualOnly, '仅 GIS 库户数', m.gisOnly],
      ...[...metricItems(m), ...more]
        .map((i) => [i.label, fmtPct(i.value)])
        .reduce<string[][]>((acc, cur, i, arr) => (i % 2 ? acc : [...acc, [...cur, ...(arr[i + 1] || ['', ''])]]), []),
      ['置信度', fmtPct(m.confidence), '置信等级', m.levelText]
    ]
  );

const wrapReport = (title: string, body: string, at: string) =>
  `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:"Microsoft YaHei",SimSun,sans-serif;color:#1f2a37;font-size:13px;margin:24px;line-height:1.7}
h1{text-align:center;font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:20px 0 8px;border-left:4px solid #2563eb;padding-left:8px}
.sub{text-align:center;color:#6b7280;margin:0 0 16px}
table{width:100%;border-collapse:collapse;margin-bottom:8px}th,td{border:1px solid #c9d2de;padding:5px 8px;text-align:left;mso-number-format:"\\@"}th{background:#f1f5f9}
.wide table{font-size:11px}.wide th,.wide td{padding:3px 4px}
</style></head><body><h1>${esc(title)}</h1><p class="sub">生成时间：${esc(at)}</p>${body}</body></html>`;

const DETAIL_LIMIT = 500;

export const buildNoticeReport = (notice: ReportNotice, libs: AccountLibs, accounts: WaterOutageAccountItem[], at = formatNow()) => {
  const m = metricsOf(countLibs(libs));
  const rows = compareRows(accounts, libs);
  const detail = rows.slice(0, DETAIL_LIMIT);
  const sections: [string, string][] = [
    [
      '基本信息',
      htmlTable(null, [
        ['通知编号', notice.noticeNo || '未保存'],
        ['通知标题', notice.title],
        ['停水类型', notice.templateLabel],
        ['停水时段', period(notice)],
        ['影响范围', notice.impactScope],
        ['发布单位', notice.sourceUnit]
      ])
    ],
    ['对比指标', metricsTable(m, detailItems(rows))],
    [
      '分析结论',
      `<p>${esc(conclusionOf(m))}</p>${libs.legacy ? '<p>注：该通知为历史数据，当时两库名单合并保存，重合户号可能未被完整记录。</p>' : ''}`
    ],
    [
      '户号对比明细',
      detail.length
        ? htmlTable(
            ['序号', '户号', '户名', '水表编号', '联系电话', '地址', '对比结果'],
            detail.map((r, i) => [i + 1, r.accountNo, r.accountName, r.meterNo, r.phone, r.address, KIND_TEXT[r.kind]])
          ) + (rows.length > DETAIL_LIMIT ? `<p>共 ${rows.length} 户，报告仅列出前 ${DETAIL_LIMIT} 户，完整明细请导出数据表。</p>` : '')
        : '<p>暂无户号。</p>'
    ]
  ];
  if (libs.history.length) {
    sections.push([
      '历次对比记录',
      htmlTable(
        ['对比时间', '人工库', 'GIS 库', '一致', '命中率', '准确率', '差异率', '置信度', '等级'],
        libs.history.map((h) => {
          const s = metricsOf(h);
          return [h.at, s.manual, s.gis, s.both, fmtPct(s.hitRate), fmtPct(s.precision), fmtPct(s.diffRate), fmtPct(s.confidence), s.levelText];
        })
      )
    ]);
  }
  sections.push(['指标说明', htmlTable(['指标', '计算口径'], [...METRIC_RULES, ...DETAIL_RULES])]);
  return wrapReport('停水数据对比分析报告', sections.map(([t, b]) => `<h2>${esc(t)}</h2>${b}`).join(''), at);
};

export interface SummaryItem {
  notice: ReportNotice;
  metrics: CompareMetrics;
}

const SUMMARY_HEAD = [
  '编号',
  '标题',
  '类型',
  '开始时间',
  '人工库',
  'GIS库',
  '一致',
  '仅人工库',
  '仅GIS库',
  '命中率',
  '准确率',
  '漏判率',
  '多判率',
  '综合匹配率',
  '差异率',
  '置信度',
  '等级'
];
const summaryCells = ({ notice, metrics: m }: SummaryItem) => [
  notice.noticeNo,
  notice.title,
  notice.templateLabel,
  notice.startTime,
  m.manual,
  m.gis,
  m.both,
  m.manualOnly,
  m.gisOnly,
  ...metricItems(m).map((i) => fmtPct(i.value)),
  fmtPct(m.confidence),
  m.levelText
];

const forReport = <T>(cells: T[]) => cells.filter((_, i) => ![2, 7, 8].includes(i));

export const buildSummaryReport = (items: SummaryItem[], scope: string, at = formatNow()) => {
  const done = items.filter((i) => i.metrics.comparable);
  const m = metricsOf(sumCounts(done.map((i) => i.metrics)));
  const count = (level: string) => done.filter((i) => i.metrics.level === level).length;
  const body =
    `<h2>统计范围</h2><p>${esc(scope)}。共 ${items.length} 条停水通知，其中 ${done.length} 条完成对比分析，${items.length - done.length} 条因缺少一方或双方数据未纳入汇总指标。</p>` +
    `<h2>汇总指标</h2>${metricsTable(m, summaryItems(items.map((i) => i.metrics)))}` +
    `<h2>置信等级分布</h2>${htmlTable(['高', '中', '低', '未对比'], [[count('high'), count('mid'), count('low'), items.length - done.length]])}` +
    `<h2>分析结论</h2><p>${esc(conclusionOf(m))}</p>` +
    // 报告版面有限，略去类型和两列差异户数，完整字段见导出的数据表
    `<h2>分项明细</h2>${
      items.length
        ? `<div class="wide">${htmlTable(
            forReport(SUMMARY_HEAD),
            items.map((i) => forReport(summaryCells(i)))
          )}</div>`
        : '<p>暂无数据。</p>'
    }` +
    `<h2>指标说明</h2>${htmlTable(['指标', '计算口径'], [...METRIC_RULES, ...SUMMARY_RULES])}`;
  return wrapReport('停水数据对比分析汇总报告', body, at);
};

const csvCell = (value: unknown, keepText = false) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  // 防止 Excel 吃掉户号前导零或转成科学计数
  else if (keepText && /^\d+$/.test(text)) return `"=""${text}"""`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const buildRowsCsv = (rows: CompareRow[]) =>
  [
    '户号,户名,水表编号,联系电话,地址,人工库,GIS智能停水库,对比结果',
    ...rows.map((r) =>
      [
        csvCell(r.accountNo, true),
        csvCell(r.accountName),
        csvCell(r.meterNo, true),
        csvCell(r.phone, true),
        csvCell(r.address),
        r.kind === 'gis' ? '否' : '是',
        r.kind === 'manual' ? '否' : '是',
        KIND_TEXT[r.kind]
      ].join(',')
    )
  ].join('\r\n');

export const buildSummaryCsv = (items: SummaryItem[]) =>
  [
    SUMMARY_HEAD.join(','),
    ...items.map((i) =>
      summaryCells(i)
        .map((c, idx) => csvCell(c, idx === 0))
        .join(',')
    )
  ].join('\r\n');
