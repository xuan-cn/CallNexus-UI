export default {
  workspace: {
    preparing: 'Preparing your workspace…',
    failed: 'Could not initialize your workspace. Please reload.',
    reload: 'Reload'
  },
  // 路由国际化
  route: {
    dashboard: 'Dashboard',
    document: 'Document'
  },
  // 登录页面国际化
  login: {
    title: 'Intelligent Cloud Call Center + CRM Platform',
    subtitle: 'Multi-tenant agent management, SIP scheduling, customer & ticket workflow',
    feature1: 'Multi-tenant isolation & unified control',
    feature2: 'Omnichannel calling & agent collaboration',
    feature3: 'Customer & ticket integrated operations',
    welcome: 'Welcome Back',
    onlineStatus: 'Call center online',
    heroTitle: 'Call Center Management System',
    heroPart1: 'Agent Collaboration',
    heroPart2: 'Intelligent Voice',
    heroPart3: 'Customer Operations',
    chip1: '24/7 Live Service',
    chip2: 'SIP Voice Calling',
    chip3: 'AI Agent Assist',
    dispatchFeature1: 'Live inbound answering',
    dispatchFeature2: 'Omnichannel agent workspace',
    dispatchFeature3: 'Customer & ticket follow-up',
    formHint: 'Sign in with your agent account',
    account: 'Account',
    rememberAccount: 'Remember password',
    brandHeadline: 'Smarter conversations, every time',
    brandSubtitle: 'AI-powered enterprise communications',
    accountHint: 'Sign in with your CallNexus account',
    tenant: 'Tenant',
    refreshCode: 'Refresh code',
    codeLoading: 'Loading…',
    codeRetry: 'Retry',
    passwordHelp: 'Contact your system administrator to reset your password.',
    forgotPassword: 'Forgot password?',
    noAccount: "Don't have an account?",
    otherLogin: 'Other login methods',
    selectPlaceholder: 'Please select/enter a company name',
    username: 'Username',
    password: 'Password',
    login: 'Login',
    logging: 'Logging...',
    code: 'Verification Code',
    rememberPassword: 'Remember me',
    switchRegisterPage: 'Sign up now',
    rule: {
      tenantId: {
        required: 'Please enter your tenant id'
      },
      username: {
        required: 'Please enter your account'
      },
      password: {
        required: 'Please enter your password'
      },
      code: {
        required: 'Please enter a verification code'
      }
    },
    social: {
      wechat: 'Wechat Login',
      maxkey: 'MaxKey Login',
      topiam: 'TopIam Login',
      gitee: 'Gitee Login',
      github: 'Github Login'
    }
  },
  // 注册页面国际化
  register: {
    selectPlaceholder: 'Please select/enter a company name',
    username: 'Username',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    register: 'Register',
    registering: 'Registering...',
    registerSuccess: 'Congratulations, your {username} account has been registered!',
    code: 'Verification Code',
    switchLoginPage: 'Log in with an existing account',
    rule: {
      tenantId: {
        required: 'Please enter your tenant id'
      },
      username: {
        required: 'Please enter your account',
        length: 'The length of the user account must be between {min} and {max}'
      },
      password: {
        required: 'Please enter your password',
        length: 'The user password must be between {min} and {max} in length',
        pattern: "Can't contain illegal characters: {strings}"
      },
      code: {
        required: 'Please enter a verification code'
      },
      confirmPassword: {
        required: 'Please enter your password again',
        equalToPassword: 'The password entered twice is inconsistent'
      }
    }
  },
  // 导航栏国际化
  navbar: {
    sidebarToggle: 'Toggle sidebar',
    assistant: 'AI assistant',
    tools: 'More tools',
    agentPhone: 'Agent phone',
    closeTab: 'Close tab',
    signIn: 'Sign in',
    signOut: 'Sign out',
    offline: 'Not signed in',
    signedOut: 'Signed out',
    idle: 'Available',
    notReady: 'Busy',
    busy: 'On call',
    ringing: 'Ringing',
    afterCall: 'After call',
    abnormal: 'Extension issue',
    dialHint: 'Enter a phone number',
    phoneSettings: 'Dial pad and device settings',
    agentCode: 'Agent ID',
    setIdle: 'Set available',
    full: 'Full Screen',
    language: 'Language',
    dashboard: 'Dashboard',
    document: 'Document',
    message: 'Message',
    layoutSize: 'Layout Size',
    selectTenant: 'Select Tenant',
    layoutSetting: 'Layout Setting',
    personalCenter: 'Personal Center',
    logout: 'Logout'
  }
};
