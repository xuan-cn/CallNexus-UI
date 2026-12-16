export default {
  // 路由国际化
  route: {
    dashboard: '首页',
    document: '项目文档'
  },
  // 登录页面国际化
  login: {
    title: '智能客服',
    subtitle: '为多租户企业提供坐席管理、SIP 调度、客户与工单全流程服务',
    feature1: '多租户隔离与统一管控',
    feature2: '全渠道呼叫与坐席协同',
    feature3: '客户工单一体化运营',
    welcome: '智能客服',
    brandName: '西宁供水·智能客服',
    onlineStatus: '智能客服在线',
    heroMark: '西宁供水智能客服',
    heroTitle: '真情服务，水润万家',
    heroTitleLine1: '真情服务',
    heroTitleLine2: '水润万家',
    heroPart1: '坐席协同',
    heroPart2: '智能话务',
    heroPart3: '客户运营',
    chip1: '7×24 在线服务',
    chip2: 'SIP 语音通话',
    chip3: '智能体辅助坐席',
    dispatchFeature1: '实时来电接听',
    dispatchFeature2: '全渠道坐席协同',
    dispatchFeature3: '客户工单闭环',
    formHint: '请使用坐席账号进入系统',
    account: '账号',
    rememberAccount: '记住密码',
    refreshCode: '刷新验证码',
    forgotPassword: '忘记密码？',
    noAccount: '还没有账号？',
    otherLogin: '其他登录方式',
    selectPlaceholder: '请选择/输入公司名称',
    username: '用户名',
    password: '密码',
    login: '登 录',
    logging: '登 录 中...',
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
