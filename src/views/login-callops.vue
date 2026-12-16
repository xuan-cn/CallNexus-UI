<template>
  <div class="login">
    <div class="tech-grid" aria-hidden="true"></div>
    <div class="scan-line" aria-hidden="true"></div>
    <div class="login-shell">
      <aside class="login-hero">
        <div class="visual-brand">
          <p class="brand-mark">
            <span class="mark-dot" aria-hidden="true"></span>
            {{ proxy.$t('login.heroMark') }}
          </p>
          <h1 class="brand-title">
            <span>{{ proxy.$t('login.heroTitleLine1') }}</span>
            <span>{{ proxy.$t('login.heroTitleLine2') }}</span>
          </h1>
          <p class="brand-sub">
            {{ proxy.$t('login.heroPart1') }} · {{ proxy.$t('login.heroPart2') }} · {{ proxy.$t('login.heroPart3') }}
          </p>
          <ul class="tech-tags" aria-hidden="true">
            <li>{{ proxy.$t('login.heroPart1') }}</li>
            <li>{{ proxy.$t('login.heroPart2') }}</li>
            <li>{{ proxy.$t('login.heroPart3') }}</li>
          </ul>
        </div>
      </aside>

      <section class="login-side">
        <div class="side-glow g1" aria-hidden="true"></div>
        <div class="side-glow g2" aria-hidden="true"></div>
        <div class="panel-card">
          <span class="panel-rim" aria-hidden="true"></span>
          <span class="panel-sheen" aria-hidden="true"></span>
          <i class="corner c-tl" aria-hidden="true"></i>
          <i class="corner c-tr" aria-hidden="true"></i>
          <i class="corner c-bl" aria-hidden="true"></i>
          <i class="corner c-br" aria-hidden="true"></i>
          <header class="card-head">
            <div class="card-head-row">
              <h2 class="card-title">{{ proxy.$t('login.welcome') }}</h2>
              <span class="hud-chip">SECURE</span>
            </div>
            <p class="card-desc">{{ proxy.$t('login.formHint') }}</p>
            <div class="wave" aria-hidden="true"><i></i></div>
          </header>

          <el-form ref="loginRef" :model="loginForm" :rules="loginRules" class="login-form">
            <el-form-item v-if="tenantEnabled" prop="tenantId">
              <el-select
                v-model="loginForm.tenantId"
                filterable
                size="large"
                style="width: 100%"
                :placeholder="proxy.$t('login.selectPlaceholder')"
                popper-class="login-select-dropdown"
              >
                <template #prefix>
                  <span class="material-symbols-outlined input-icon">apartment</span>
                </template>
                <el-option
                  v-for="item in tenantList"
                  :key="item.tenantId"
                  :label="item.companyName"
                  :value="item.tenantId"
                />
              </el-select>
            </el-form-item>

            <el-form-item prop="username">
              <el-input
                v-model="loginForm.username"
                type="text"
                size="large"
                auto-complete="off"
                :placeholder="proxy.$t('login.account')"
              >
                <template #prefix>
                  <span class="material-symbols-outlined input-icon">person</span>
                </template>
              </el-input>
            </el-form-item>

            <el-form-item prop="password">
              <el-input
                v-model="loginForm.password"
                type="password"
                size="large"
                show-password
                auto-complete="off"
                :placeholder="proxy.$t('login.password')"
                @keyup.enter="handleLogin"
              >
                <template #prefix>
                  <span class="material-symbols-outlined input-icon">lock</span>
                </template>
              </el-input>
            </el-form-item>

            <el-form-item v-if="captchaEnabled" prop="code" class="captcha-item">
              <el-input
                v-model="loginForm.code"
                size="large"
                auto-complete="off"
                :placeholder="proxy.$t('login.code')"
                class="captcha-input"
                @keyup.enter="handleLogin"
              >
                <template #prefix>
                  <span class="material-symbols-outlined input-icon">verified_user</span>
                </template>
              </el-input>
              <button class="login-code" type="button" :title="proxy.$t('login.refreshCode')" @click="getCode">
                <img :src="codeUrl" class="login-code-img" alt="captcha" />
              </button>
            </el-form-item>

            <div class="form-meta">
              <el-checkbox v-model="loginForm.rememberMe">{{ proxy.$t('login.rememberAccount') }}</el-checkbox>
            </div>

            <el-form-item class="login-btn-item">
              <el-button :loading="loading" size="large" class="login-btn" @click.prevent="handleLogin">
                <span>{{ loading ? proxy.$t('login.logging') : proxy.$t('login.login') }}</span>
              </el-button>
            </el-form-item>
          </el-form>

          <p class="login-footer">© {{ currentYear }} 智能客服</p>
        </div>
      </section>
    </div>

    <header class="top-bar">
      <div class="brand">
        <span class="logo"><img :src="brandLogo" alt="" /></span>
        <div>
          <strong>{{ proxy.$t('login.brandName') }}</strong>
          <span class="online"><i></i>{{ proxy.$t('login.onlineStatus') }}</span>
        </div>
      </div>
      <div class="lang"><lang-select /></div>
    </header>
  </div>
</template>

<script setup lang="ts">
import { getCodeImg, getTenantList } from '@/api/login';
import { useUserStore } from '@/store/modules/user';
import { LoginData, TenantVO } from '@/api/types';
import { to } from 'await-to-js';
import { useI18n } from 'vue-i18n';
import brandLogo from '@/assets/logo/logo-water.png';
import loginBg from '@/assets/images/login-candidates/water-cs-bg-06-grid.jpg';

const loginBgCss = `url(${loginBg})`;

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const userStore = useUserStore();
const router = useRouter();
const { t } = useI18n();

const loginForm = ref<LoginData>({
  tenantId: '',
  username: '',
  password: '',
  rememberMe: false,
  code: '',
  uuid: ''
} as LoginData);

const loginRules: ElFormRules = {
  tenantId: [{ required: true, trigger: 'blur', message: t('login.rule.tenantId.required') }],
  username: [{ required: true, trigger: 'blur', message: t('login.rule.username.required') }],
  password: [{ required: true, trigger: 'blur', message: t('login.rule.password.required') }],
  code: [{ required: true, trigger: 'change', message: t('login.rule.code.required') }]
};

const codeUrl = ref('');
const loading = ref(false);
const captchaEnabled = ref(true);
const tenantEnabled = ref(true);
const redirect = ref('/');
const loginRef = ref<ElFormInstance>();
const tenantList = ref<TenantVO[]>([]);
const currentYear = new Date().getFullYear();

watch(
  () => router.currentRoute.value,
  (newRoute: any) => {
    redirect.value = newRoute.query && newRoute.query.redirect && decodeURIComponent(newRoute.query.redirect);
  },
  { immediate: true }
);

const handleLogin = () => {
  loginRef.value?.validate(async (valid: boolean) => {
    if (!valid) return;
    loading.value = true;
    if (loginForm.value.rememberMe) {
      localStorage.setItem('tenantId', String(loginForm.value.tenantId));
      localStorage.setItem('username', String(loginForm.value.username));
      localStorage.setItem('password', String(loginForm.value.password));
      localStorage.setItem('rememberMe', String(loginForm.value.rememberMe));
    } else {
      localStorage.removeItem('tenantId');
      localStorage.removeItem('username');
      localStorage.removeItem('password');
      localStorage.removeItem('rememberMe');
    }
    const [err] = await to(userStore.login(loginForm.value));
    if (!err) {
      await router.push(redirect.value || '/');
    } else if (captchaEnabled.value) {
      await getCode();
    }
    loading.value = false;
  });
};

const getCode = async () => {
  const res = await getCodeImg();
  const { data } = res;
  captchaEnabled.value = data.captchaEnabled === undefined ? true : data.captchaEnabled;
  if (captchaEnabled.value) {
    loginForm.value.code = '';
    codeUrl.value = 'data:image/gif;base64,' + data.img;
    loginForm.value.uuid = data.uuid;
  }
};

const getLoginData = () => {
  const tenantId = localStorage.getItem('tenantId');
  const username = localStorage.getItem('username');
  const password = localStorage.getItem('password');
  const rememberMe = localStorage.getItem('rememberMe');
  loginForm.value = {
    tenantId: tenantId === null ? String(loginForm.value.tenantId) : tenantId,
    username: username === null ? String(loginForm.value.username) : username,
    password: password === null ? String(loginForm.value.password) : String(password),
    rememberMe: rememberMe === null ? false : Boolean(rememberMe)
  } as LoginData;
};

const initTenantList = async () => {
  const { data } = await getTenantList(false);
  tenantEnabled.value = data.tenantEnabled === undefined ? true : data.tenantEnabled;
  if (tenantEnabled.value) {
    tenantList.value = data.voList;
    if (tenantList.value?.length) {
      loginForm.value.tenantId = tenantList.value[0].tenantId;
    }
  }
};

onMounted(() => {
  document.documentElement.classList.add('login-lock');
  document.body.classList.add('login-lock');
  getCode();
  initTenantList();
  getLoginData();
});

onUnmounted(() => {
  document.documentElement.classList.remove('login-lock');
  document.body.classList.remove('login-lock');
});
</script>

<style lang="scss" scoped>
@import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap');

@keyframes pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.45);
  }
  70% {
    box-shadow: 0 0 0 6px rgba(34, 197, 94, 0);
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes glow-breathe {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(1);
  }
  50% {
    opacity: 0.7;
    transform: scale(1.08);
  }
}

@keyframes sheen {
  0% {
    transform: translateX(-130%) skewX(-16deg);
  }
  100% {
    transform: translateX(230%) skewX(-16deg);
  }
}

@keyframes bar-flow {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 1;
  }
}

.login {
  --accent: #22d3ee;
  --accent-soft: #0ea5e9;
  --text: #1e3a5f;
  --muted: #5b7a99;

  position: relative;
  height: 100%;
  overflow: hidden;
  color: var(--text);
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Segoe UI', sans-serif;
  background-color: #021528;
  background-image: v-bind(loginBgCss);
  background-repeat: no-repeat;
  background-size: cover;
  background-position: center center;
}

.login::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 70% 55% at 72% 48%, rgba(2, 18, 40, 0.12) 0%, rgba(2, 12, 28, 0.55) 100%),
    linear-gradient(180deg, rgba(2, 12, 28, 0.45) 0%, rgba(2, 12, 28, 0.12) 36%, rgba(2, 12, 28, 0.38) 100%),
    linear-gradient(90deg, rgba(2, 16, 36, 0.35) 0%, transparent 40%, rgba(2, 20, 44, 0.28) 70%, rgba(2, 18, 40, 0.52) 100%);
}

.tech-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  opacity: 0.18;
  background-image:
    linear-gradient(rgba(103, 232, 249, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(103, 232, 249, 0.12) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, #000 20%, transparent 75%);
}

.scan-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 18%;
  z-index: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(103, 232, 249, 0.045) 45%,
    rgba(56, 189, 248, 0.08) 50%,
    rgba(103, 232, 249, 0.045) 55%,
    transparent 100%
  );
  animation: scan-sweep 7.5s ease-in-out infinite;
}

@keyframes scan-sweep {
  0% {
    top: -18%;
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  88% {
    opacity: 1;
  }
  100% {
    top: 100%;
    opacity: 0;
  }
}

.login-shell {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(380px, 440px);
  align-items: stretch;
  height: 100%;
  width: 100%;
  padding: 0 clamp(24px, 4vw, 56px);
  box-sizing: border-box;
  background: transparent;
}

.login-hero {
  display: flex;
  align-items: flex-end;
  /* 再贴底一点，落在水纹空档，避开耳机/浮窗/电路 */
  padding: 36px 28px 7vh 0;
  background: transparent;
}

.visual-brand {
  max-width: 460px;
  margin-left: 0;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.18em;
  color: #9ad7f5;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
  animation: rise-in 0.65s ease both;
}

.mark-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #67e8f9;
  box-shadow: 0 0 0 3px rgba(103, 232, 249, 0.22), 0 0 12px rgba(34, 211, 238, 0.85);
  animation: pulse 1.8s ease-out infinite;
}

.brand-title {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 0 12px;
  font-size: clamp(30px, 3.4vw, 42px);
  font-weight: 800;
  letter-spacing: 0.18em;
  line-height: 1.2;
  color: #fff;
  text-shadow:
    0 0 24px rgba(56, 189, 248, 0.28),
    0 4px 20px rgba(0, 0, 0, 0.55);
  animation: rise-in 0.7s 0.08s ease both;

  span {
    display: block;
    white-space: nowrap;
  }
}

.brand-sub {
  margin: 0;
  font-size: 14px;
  letter-spacing: 0.12em;
  color: rgba(210, 235, 255, 0.92);
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
  animation: rise-in 0.7s 0.16s ease both;
}

.tech-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
  animation: rise-in 0.7s 0.24s ease both;

  li {
    padding: 5px 10px;
    border: 1px solid rgba(103, 232, 249, 0.28);
    border-radius: 6px;
    background: rgba(8, 30, 56, 0.45);
    color: #b8e8ff;
    font-size: 12px;
    letter-spacing: 0.08em;
    backdrop-filter: blur(8px);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.04);
  }
}

.login-side {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 顶部给语言切换留空，避免压住卡片 */
  padding: 72px 0 40px;
  background: transparent;
  animation: fade-in 0.75s 0.1s ease both;
}

.side-glow {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  filter: blur(42px);
  animation: glow-breathe 5.5s ease-in-out infinite;
  z-index: 0;
}
.g1 {
  width: 220px;
  height: 220px;
  right: 8%;
  top: 18%;
  background: rgba(56, 189, 248, 0.4);
}
.g2 {
  width: 180px;
  height: 180px;
  right: 18%;
  bottom: 22%;
  background: rgba(34, 211, 238, 0.28);
  animation-delay: 1.4s;
}

.panel-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 400px;
  padding: 36px 32px 28px;
  border-radius: 18px;
  border: 1px solid rgba(103, 232, 249, 0.28);
  background: linear-gradient(160deg, rgba(10, 32, 58, 0.72) 0%, rgba(6, 22, 44, 0.78) 100%);
  box-shadow:
    0 24px 56px rgba(0, 10, 28, 0.45),
    0 0 0 1px rgba(56, 189, 248, 0.08),
    inset 0 1px 0 rgba(186, 230, 253, 0.18);
  backdrop-filter: blur(18px) saturate(1.25);
  -webkit-backdrop-filter: blur(18px) saturate(1.25);
  overflow: hidden;
}

.panel-rim {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.5px;
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.85) 0%,
    rgba(103, 232, 249, 0.55) 28%,
    rgba(255, 255, 255, 0.12) 55%,
    rgba(56, 189, 248, 0.55) 78%,
    rgba(255, 255, 255, 0.7) 100%
  );
  -webkit-mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  mask-composite: exclude;
  pointer-events: none;
  animation: bar-flow 4s ease-in-out infinite;
}

.panel-sheen {
  position: absolute;
  top: 0;
  left: 0;
  width: 38%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.16), transparent);
  animation: sheen 6s ease-in-out 1.2s infinite;
  pointer-events: none;
}

.corner {
  position: absolute;
  width: 18px;
  height: 18px;
  pointer-events: none;
  z-index: 2;
}
.corner::before,
.corner::after {
  content: '';
  position: absolute;
  background: linear-gradient(90deg, #67e8f9, transparent);
  box-shadow: 0 0 8px rgba(34, 211, 238, 0.55);
}
.c-tl {
  top: 14px;
  left: 14px;
}
.c-tl::before {
  top: 0;
  left: 0;
  width: 18px;
  height: 2px;
}
.c-tl::after {
  top: 0;
  left: 0;
  width: 2px;
  height: 18px;
  background: linear-gradient(180deg, #67e8f9, transparent);
}
.c-tr {
  top: 14px;
  right: 14px;
}
.c-tr::before {
  top: 0;
  right: 0;
  width: 18px;
  height: 2px;
  background: linear-gradient(270deg, #67e8f9, transparent);
}
.c-tr::after {
  top: 0;
  right: 0;
  width: 2px;
  height: 18px;
  background: linear-gradient(180deg, #67e8f9, transparent);
}
.c-bl {
  left: 14px;
  bottom: 14px;
}
.c-bl::before {
  left: 0;
  bottom: 0;
  width: 18px;
  height: 2px;
  background: linear-gradient(90deg, #38bdf8, transparent);
}
.c-bl::after {
  left: 0;
  bottom: 0;
  width: 2px;
  height: 18px;
  background: linear-gradient(0deg, #38bdf8, transparent);
}
.c-br {
  right: 14px;
  bottom: 14px;
}
.c-br::before {
  right: 0;
  bottom: 0;
  width: 18px;
  height: 2px;
  background: linear-gradient(270deg, #38bdf8, transparent);
}
.c-br::after {
  right: 0;
  bottom: 0;
  width: 2px;
  height: 18px;
  background: linear-gradient(0deg, #38bdf8, transparent);
}

.card-head {
  position: relative;
  margin-bottom: 22px;
}

.card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hud-chip {
  flex: 0 0 auto;
  padding: 3px 8px;
  border: 1px solid rgba(103, 232, 249, 0.4);
  border-radius: 4px;
  color: #67e8f9;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  background: rgba(14, 165, 233, 0.12);
  box-shadow: 0 0 12px rgba(34, 211, 238, 0.18);
}

.wave {
  position: relative;
  height: 1px;
  margin-top: 18px;
  background: linear-gradient(90deg, rgba(103, 232, 249, 0.05), rgba(125, 211, 252, 0.55), rgba(103, 232, 249, 0.05));
  i {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #67e8f9;
    box-shadow: 0 0 12px rgba(34, 211, 238, 0.9);
    transform: translate(-50%, -50%);
    animation: bar-flow 2.6s ease-in-out infinite;
  }
}

.card-title {
  margin: 0 0 6px;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: #fff;
  text-shadow: 0 2px 12px rgba(0, 20, 50, 0.45);
}

.card-desc {
  margin: 0;
  font-size: 13px;
  color: rgba(226, 240, 255, 0.88);
  letter-spacing: 0.04em;
  text-shadow: 0 1px 8px rgba(0, 20, 50, 0.35);
}

.login-form {
  :deep(.el-form-item) {
    margin-bottom: 18px;
  }
  :deep(.el-form-item__error) {
    color: #ffb4b4;
    text-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }
  :deep(.el-input__wrapper),
  :deep(.el-select__wrapper) {
    height: 46px !important;
    min-height: 46px !important;
    border-radius: 14px 8px 14px 8px;
    background: #fff !important;
    box-shadow:
      0 0 0 1px rgba(160, 190, 220, 0.35),
      0 4px 12px rgba(8, 40, 80, 0.06) !important;
    /* 输入框不要 backdrop-filter，会把字糊掉 */
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    transition: box-shadow 0.25s ease, background 0.25s ease;
  }
  :deep(.el-input__inner),
  :deep(.el-select__selected-item),
  :deep(.el-select__placeholder) {
    color: #0b2d4d !important;
    font-size: 15px;
    font-weight: 400;
    -webkit-font-smoothing: antialiased;
    text-shadow: none !important;
    opacity: 1 !important;
  }
  :deep(.el-input__inner::placeholder),
  :deep(.el-select__placeholder) {
    color: #6b849c !important;
    font-weight: 400;
    opacity: 1 !important;
  }
  :deep(.el-input__suffix),
  :deep(.el-select__suffix) {
    color: #4a6f8f;
  }
  :deep(.el-input__wrapper:hover),
  :deep(.el-select__wrapper:hover) {
    background: #fff !important;
    box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.5) !important;
  }
  :deep(.el-input__wrapper.is-focus),
  :deep(.el-select__wrapper.is-focused) {
    background: #fff !important;
    box-shadow:
      0 0 0 1px rgba(14, 165, 233, 0.7),
      0 0 0 3px rgba(14, 165, 233, 0.14) !important;
  }
  :deep(.el-select) {
    width: 100%;
  }
  :deep(input:-webkit-autofill) {
    -webkit-text-fill-color: #0b2d4d;
    box-shadow: 0 0 0 1000px #fff inset;
    transition: background-color 99999s ease-out;
  }
}

.input-icon {
  font-family: 'Material Symbols Outlined';
  font-weight: normal;
  font-style: normal;
  font-size: 18px;
  line-height: 1;
  color: #0369a1;
  opacity: 1;
}

.captcha-item {
  :deep(.el-form-item__content) {
    display: flex;
    gap: 12px;
    align-items: stretch;
  }
}

.captcha-input {
  flex: 1;
}

.login-code {
  flex-shrink: 0;
  width: 118px;
  height: 46px;
  padding: 0;
  border: 0;
  border-radius: 14px 8px 14px 8px;
  overflow: hidden;
  cursor: pointer;
  background: #fff;
  box-shadow: 0 0 0 1px rgba(160, 190, 220, 0.35);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.45) inset;
  }
}

.login-code-img {
  display: block;
  width: 118px;
  height: 46px;
  object-fit: cover;
}

.form-meta {
  display: flex;
  align-items: center;
  margin: 2px 0 18px;
  :deep(.el-checkbox__label) {
    color: #eef7ff;
    font-size: 13px;
    font-weight: 500;
    text-shadow: 0 1px 8px rgba(0, 20, 50, 0.45);
  }
  :deep(.el-checkbox__inner) {
    background: rgba(255, 255, 255, 0.55);
    border-color: rgba(200, 230, 255, 0.65);
  }
  :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
    background: var(--accent);
    border-color: var(--accent);
  }
}

.login-btn-item {
  margin-bottom: 0;
  :deep(.el-form-item__content) {
    width: 100%;
  }
}

.login-btn {
  position: relative;
  overflow: hidden;
  width: 100% !important;
  height: 48px;
  margin: 0 !important;
  border: none !important;
  border-radius: 14px 8px 14px 8px !important;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: #fff !important;
  background: linear-gradient(90deg, #67e8f9, #22d3ee 40%, #0ea5e9 75%, #2563eb) !important;
  box-shadow: 0 12px 28px rgba(14, 165, 233, 0.32);
  transition:
    transform 0.22s ease,
    filter 0.22s ease,
    box-shadow 0.22s ease;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(105deg, transparent 28%, rgba(255, 255, 255, 0.35) 48%, transparent 68%);
    transform: translateX(-120%);
    animation: sheen 4.8s ease-in-out 2s infinite;
    pointer-events: none;
  }
  &:hover {
    filter: brightness(1.05);
    transform: translateY(-1px);
    box-shadow: 0 16px 32px rgba(14, 165, 233, 0.4);
  }
}

.login-footer {
  margin: 24px 0 0;
  text-align: center;
  font-size: 12px;
  color: rgba(230, 242, 255, 0.82);
  letter-spacing: 0.03em;
  text-shadow: 0 1px 8px rgba(0, 20, 50, 0.4);
}

.top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px clamp(24px, 4vw, 56px) 0;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  strong {
    display: block;
    font-size: 17px;
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: 0.04em;
    color: #fff;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
  }
}

.logo {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(103, 232, 249, 0.35);
  display: grid;
  place-items: center;
  box-shadow:
    0 8px 18px rgba(0, 0, 0, 0.28),
    0 0 16px rgba(34, 211, 238, 0.18);
  overflow: hidden;
  img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
}

.online {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 3px;
  font-size: 12px;
  color: #9ae6b4;
  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #22c55e;
    animation: pulse 1.6s ease-out infinite;
  }
}

.lang {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(8, 24, 48, 0.35);
  display: grid;
  place-items: center;
  backdrop-filter: blur(10px);
  :deep(.lang-select--style),
  :deep(.svg-icon) {
    color: #fff;
    fill: currentColor;
    cursor: pointer;
  }
}

@media (max-width: 960px) {
  .login-shell {
    grid-template-columns: 1fr;
    padding: 88px 18px 28px;
    align-content: center;
  }
  .login-hero {
    display: none;
  }
  .login-side {
    padding: 80px 0 24px;
  }
  .panel-card {
    max-width: 420px;
    margin: 0 auto;
  }
  .tech-tags {
    display: none;
  }
  .login {
    background-position: center center;
  }
  .top-bar {
    padding: 16px 18px 0;
  }
}
</style>

<style lang="scss">
.login-select-dropdown {
  background: rgba(255, 255, 255, 0.96) !important;
  border: 1px solid rgba(140, 180, 220, 0.35) !important;
  box-shadow: 0 12px 28px rgba(8, 40, 80, 0.12) !important;
  backdrop-filter: blur(12px);
  .el-select-dropdown__item {
    color: #1e3a5f;
  }
  .el-select-dropdown__item.is-hovering {
    background: rgba(14, 165, 233, 0.1);
    color: #0c4a6e;
  }
  .el-select-dropdown__item.is-selected {
    background: rgba(14, 165, 233, 0.16);
    color: #0284c7;
    font-weight: 600;
  }
}

html.login-lock,
html.login-lock body,
body.login-lock,
html.login-lock #app {
  height: 100% !important;
  max-height: 100% !important;
  margin: 0 !important;
  overflow: hidden !important;
  overscroll-behavior: none;
  background: transparent !important;
}
</style>
