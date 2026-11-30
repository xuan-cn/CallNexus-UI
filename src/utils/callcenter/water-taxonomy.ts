/** 西宁供水：一级/二级业务分类（对齐客户工作节点口径） */

export type WaterBizCategory = '业务咨询' | '信息反馈' | '业务报修' | '业务投诉';

export type WaterTicketKind = 'formal' | 'simple' | 'feedback';

export const WATER_BIZ_CATEGORY_TOPIC_MAP: Record<WaterBizCategory, string[]> = {
  业务咨询: ['窗口业务咨询', '供水政策法规咨询', '停水信息查询', '号码查询', '缴费信息查询', '水质咨询', '其他咨询'],
  信息反馈: ['进场反馈', '工作内容反馈', '欠费停水', '停水信息', '其他反馈'],
  业务报修: [
    '表井故障',
    '水表计量',
    '其他报修',
    '给水井故障',
    '管道故障',
    '协助停水',
    '井盖井室问题',
    '非给水井故障',
    '抄表收费',
    '户表问题',
    '管线指位'
  ],
  业务投诉: ['服务态度', '工程质量', '无水、水压小', '路面恢复', '水质问题', '其他投诉']
};

export const WATER_BIZ_CATEGORY_OPTIONS = Object.keys(WATER_BIZ_CATEGORY_TOPIC_MAP) as WaterBizCategory[];

/** 一级默认办结路径；投诉里可自办的仍允许坐席改选 */
export const defaultTicketKindByCategory = (category?: string): WaterTicketKind => {
  if (category === '业务咨询') return 'simple';
  if (category === '信息反馈') return 'feedback';
  return 'formal';
};

export const specialRuleTip = (input: {
  category?: string;
  topic?: string;
  hasOutage?: boolean;
}): string => {
  const topic = input.topic || '';
  const category = input.category || '';
  if (topic === '无水、水压小' || topic.includes('无水') || topic.includes('水压')) {
    if (input.hasOutage) {
      return '当前片区/户号已有停水通知：优先向用户解释停水安排，一般不建正式工单；解答完成后可走简易办结。';
    }
    return '未查到停水通知：需派人核实，建议创建正式工单并转办生产管理部（二次加压场景转二次供水管理部）。';
  }
  if (topic === '停水信息查询' || topic.includes('停水信息')) {
    return '先判断是整体停水、内部问题还是仅个别用户；若仅个别用户，可先引导联系物业。';
  }
  if (topic === '水质咨询' || topic === '水质问题' || (category === '业务咨询' && topic.includes('水质'))) {
    return '若用户反映发蓝/杂质，先建议排水冲管；仍无法解决（尤其泥沙类）再创建正式工单派水质检测中心。';
  }
  return '';
};
