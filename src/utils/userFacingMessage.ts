/** Normalize display-only error text, never identifiers, configuration values or response payloads. */
export function userFacingMessage(message: string): string {
  return message
    .replace(/freeswitch/gi, '话务服务')
    .replace(
      /话务服务(?:\s*ESL)?\s*(?:命令执行失败|认证失败)[^。；;]*/gi,
      '话务服务暂时不可用，请稍后重试或联系管理员'
    )
    .replace(/连接话务服务(?:\s*ESL)?\s*失败/gi, '话务服务暂时不可用，请稍后重试或联系管理员')
    .replace(/请检查话务节点密码配置/g, '请稍后重试或联系管理员')
    .replace(/\bESL\b/g, '')
    .replace(/([\u4e00-\u9fff]) +话务服务/g, '$1话务服务')
    .replace(/话务服务 +(?=[\u4e00-\u9fff])/g, '话务服务')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
