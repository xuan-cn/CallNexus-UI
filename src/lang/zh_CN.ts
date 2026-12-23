export default {
  workspace: {
    preparing: '正在准备工作空间…',
    failed: '工作空间初始化失败，请重新加载。',
    reload: '重新加载'
  },
  // 路由国际化
  route: {
    dashboard: '首页',
    document: '项目文档'
  },
  // 登录页面国际化
  login: {
    title: '智能云呼叫中心 + CRM 一体化平台',
    subtitle: '为多租户企业提供坐席管理、SIP 调度、客户与工单全流程服务',
    feature1: '多租户隔离与统一管控',
    feature2: '全渠道呼叫与坐席协同',
    feature3: '客户工单一体化运营',
    welcome: '欢迎登录',
    onlineStatus: '呼叫中心在线',
    heroTitle: '呼叫中心管理系统',
    heroPart1: '坐席协同',
    heroPart2: '智能话务',
    heroPart3: '客户运营',
    chip1: '7×24 在线服务',
    chip2: 'SIP 语音通话',
    chip3: 'AI 辅助坐席',
    dispatchFeature1: '实时来电接听',
    dispatchFeature2: '全渠道坐席协同',
    dispatchFeature3: '客户工单闭环',
    formHint: '请使用坐席账号进入系统',
    account: '账号',
    rememberAccount: '记住密码',
    brandHeadline: '让每一次沟通更智能',
    brandSubtitle: 'AI 驱动的企业级智能通信平台',
    accountHint: '使用你的 CallNexus 账号登录',
    tenant: '租户',
    refreshCode: '刷新验证码',
    codeLoading: '加载中…',
    codeRetry: '点击重试',
    passwordHelp: '请联系系统管理员重置密码',
    forgotPassword: '忘记密码？',
    noAccount: '还没有账号？',
    otherLogin: '其他登录方式',
    selectPlaceholder: '请选择/输入公司名称',
    username: '用户名',
    password: '密码',
    login: '登录',
    logging: '登录中...',
    code: '验证码',
    rememberPassword: '记住我',
    switchRegisterPage: '立即注册',
    rule: {
      tenantId: {
        required: '请输入您的租户编号'
      },
      username: {
        required: '请输入您的账号'
      },
      password: {
        required: '请输入您的密码'
      },
      code: {
        required: '请输入验证码'
      }
    },
    social: {
      wechat: '微信登录',
      maxkey: 'MaxKey登录',
      topiam: 'TopIam登录',
      gitee: 'Gitee登录',
      github: 'Github登录'
    }
  },
  // 注册页面国际化
  register: {
    selectPlaceholder: '请选择/输入公司名称',
    username: '用户名',
    password: '密码',
    confirmPassword: '确认密码',
    register: '注 册',
    registering: '注 册 中...',
    registerSuccess: '恭喜你，您的账号 {username} 注册成功！',
    code: '验证码',
    switchLoginPage: '使用已有账户登录',
    rule: {
      tenantId: {
        required: '请输入您的租户编号'
      },
      username: {
        required: '请输入您的账号',
        length: '用户账号长度必须介于 {min} 和 {max} 之间'
      },
      password: {
        required: '请输入您的密码',
        length: '用户密码长度必须介于 {min} 和 {max} 之间',
        pattern: '不能包含非法字符：{strings}'
      },
      code: {
        required: '请输入验证码'
      },
      confirmPassword: {
        required: '请再次输入您的密码',
        equalToPassword: '两次输入的密码不一致'
      }
    }
  },
  // 导航栏国际化
  navbar: {
    sidebarToggle: '切换侧边栏',
    assistant: 'AI 助手',
    tools: '更多功能',
    agentPhone: '坐席电话',
    closeTab: '关闭标签',
    signIn: '签入坐席',
    signOut: '签出坐席',
    offline: '未签入',
    signedOut: '已签出',
    idle: '空闲',
    notReady: '示忙',
    busy: '通话中',
    ringing: '振铃中',
    afterCall: '话后处理',
    abnormal: '分机异常',
    dialHint: '请输入外呼号码',
    phoneSettings: '拨号盘与设备设置',
    agentCode: '坐席工号',
    setIdle: '示闲',
    full: '全屏',
    language: '语言',
    dashboard: '首页',
    document: '项目文档',
    message: '消息',
    layoutSize: '布局大小',
    selectTenant: '选择租户',
    layoutSetting: '布局设置',
    personalCenter: '个人中心',
    logout: '退出登录'
  }
};
