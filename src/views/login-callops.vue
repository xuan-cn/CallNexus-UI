<template>
  <div class="login-page" :inert="workspacePhase !== 'idle'">
    <header>
      <div class="brand">
        <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
          <rect width="40" height="40" rx="12" fill="#2764ed" />
          <path d="M8 18v5m6-11v16m6-21v26m6-19v12m6-9v6" stroke="white" stroke-width="3" stroke-linecap="round" />
        </svg>
        CallNexus
      </div>
      <lang-select />
    </header>
    <main>
      <section class="intro">
        <div ref="orbAnchor" class="orb-stage" aria-hidden="true"></div>
        <h2>{{ t('login.brandHeadline') }}</h2>
        <p>{{ t('login.brandSubtitle') }}</p>
      </section>
      <section class="login-card">
        <h1>{{ t('login.welcome') }}</h1>
        <p class="hint">{{ t('login.accountHint') }}</p>
        <el-form ref="loginRef" :model="loginForm" :rules="loginRules" class="login-form">
          <el-form-item v-if="tenantEnabled" prop="tenantId">
            <div class="field">
              <label class="field-label" for="login-tenantId">{{ t('login.tenant') }}</label>
              <el-select
                id="login-tenantId"
                v-model="loginForm.tenantId"
                filterable
                size="large"
                :placeholder="proxy.$t('login.selectPlaceholder')"
                class="field-input"
              >
                <template #prefix
                  ><el-icon><OfficeBuilding /></el-icon
                ></template>
                <el-option v-for="item in tenantList" :key="item.tenantId" :label="item.companyName" :value="item.tenantId" />
              </el-select>
            </div>
          </el-form-item>

          <el-form-item prop="username">
            <div class="field">
              <label class="field-label" for="login-username">{{ proxy.$t('login.username') }}</label>
              <div class="input-wrap">
                <el-icon class="input-icon"><User /></el-icon>
                <el-input
                  id="login-username"
                  v-model="loginForm.username"
                  type="text"
                  size="large"
                  auto-complete="off"
                  :placeholder="proxy.$t('login.username')"
                  class="field-input has-prefix"
                />
              </div>
            </div>
          </el-form-item>

          <el-form-item prop="password">
            <div class="field">
              <div class="field-label-row">
                <label class="field-label" for="login-password">{{ proxy.$t('login.password') }}</label>
              </div>
              <div class="input-wrap">
                <el-icon class="input-icon"><Lock /></el-icon>
                <el-input
                  id="login-password"
                  v-model="loginForm.password"
                  type="password"
                  size="large"
                  show-password
                  auto-complete="off"
                  :placeholder="proxy.$t('login.password')"
                  class="field-input has-prefix"
                  @keyup.enter="handleLogin"
                />
              </div>
            </div>
          </el-form-item>

          <el-form-item v-if="captchaEnabled" prop="code">
            <div class="field">
              <label class="field-label" for="login-code">{{ proxy.$t('login.code') }}</label>
              <div class="captcha-row">
                <div class="input-wrap captcha-input">
                  <el-icon class="input-icon"><Key /></el-icon>
                  <el-input
                    id="login-code"
                    v-model="loginForm.code"
                    size="large"
                    auto-complete="off"
                    :placeholder="proxy.$t('login.code')"
                    class="field-input has-prefix"
                    @keyup.enter="handleLogin"
                  />
                </div>
                <button
                  type="button"
                  class="captcha-img-box"
                  :title="t('login.refreshCode')"
                  :aria-label="t('login.refreshCode')"
                  :aria-busy="codeLoading"
                  :aria-disabled="codeLoading"
                  @click="getCode"
                >
                  <img v-if="codeUrl" :key="codeUrl" :src="codeUrl" class="captcha-img" :alt="t('login.code')" @error="resetCode" />
                  <span v-else role="status">{{ t(codeLoading ? 'login.codeLoading' : 'login.codeRetry') }}</span>
                  <el-icon aria-hidden="true"><Refresh /></el-icon>
                </button>
              </div>
            </div>
          </el-form-item>

          <div class="remember-row">
            <el-checkbox v-model="loginForm.rememberMe">{{ proxy.$t('login.rememberPassword') }}</el-checkbox>
            <button type="button" class="forgot" @click="ElMessage.info(t('login.passwordHelp'))">{{ t('login.forgotPassword') }}</button>
          </div>

          <el-button :loading="loading" size="large" type="primary" class="submit-btn" @click.prevent="handleLogin">
            <span v-if="!loading">{{ proxy.$t('login.login') }}</span>
            <span v-else>{{ proxy.$t('login.logging') }}</span>
          </el-button>
        </el-form>
      </section>
    </main>
    <footer>
      <span>© 2018–{{ currentYear }} CallNexus. All Rights Reserved.</span>
    </footer>
  </div>
</template>
<script setup lang="ts">
import { beginWorkspace, failWorkspace, orbAnchor, workspacePhase } from '@/workspaceTransition';
import { User, Lock, Key, Refresh, OfficeBuilding } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { getCodeImg, getTenantList } from '@/api/login';
import { useUserStore } from '@/store/modules/user';
import { LoginData, TenantVO } from '@/api/types';
import { to } from 'await-to-js';
import { useI18n } from 'vue-i18n';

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
const codeLoading = ref(false);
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
  if (loading.value) return;
  loginRef.value?.validate(async (valid: boolean, fields: any) => {
    if (valid) {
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
        const redirectUrl = redirect.value || '/';
        beginWorkspace();
        try {
          await router.push(redirectUrl);
        } catch {
          failWorkspace();
        } finally {
          loading.value = false;
        }
      } else {
        loading.value = false;
        if (captchaEnabled.value) {
          await getCode();
        }
      }
    } else {
      console.log('error submit!', fields);
    }
  });
};

const resetCode = () => {
  codeUrl.value = '';
  loginForm.value.code = '';
  loginForm.value.uuid = '';
};

const getCode = async () => {
  if (codeLoading.value) return;
  codeLoading.value = true;
  resetCode();
  try {
    const { data } = await getCodeImg();
    captchaEnabled.value = data.captchaEnabled ?? true;
    const image = data.img?.trim();
    if (!captchaEnabled.value || !image) return;
    // Accept both raw Base64 and an already prefixed image.
    const type = image.startsWith('R0lGOD') ? 'gif' : image.startsWith('/9j/') ? 'jpeg' : 'png';
    codeUrl.value = image.startsWith('data:image/') ? image : `data:image/${type};base64,${image}`;
    loginForm.value.uuid = data.uuid;
  } catch {
    // The request interceptor reports the error. Keep the retry button available.
    resetCode();
  } finally {
    codeLoading.value = false;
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
    if (tenantList.value != null && tenantList.value.length !== 0) {
      loginForm.value.tenantId = tenantList.value[0].tenantId;
    }
  }
};

onMounted(() => {
  getCode();
  initTenantList();
  getLoginData();
});
</script>

<style scoped lang="scss">
.login-page {
  --el-color-primary: #2563eb;
  --el-fill-color-blank: #fff;
  --el-text-color-regular: #344054;
  --el-text-color-primary: #101828;
  --el-text-color-placeholder: #98a2b3;
  --el-border-color: #dce3ed;
  --el-border-radius-base: 9px;
  --control: 44px;
  --left: calc(50% + min(5vw, 96px));
  --space: 16px;
  --start-gutter: clamp(0px, 25vw - 360px, 120px);
  --end-gutter: calc(var(--start-gutter) * 4 / 3);
  color-scheme: light;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-rows: minmax(88px, 1fr) auto minmax(88px, 1fr);
  color: #344054;
  font:
    14px/1.45 Inter,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
  background: radial-gradient(ellipse 44% 75% at 18% 100%, #efeaff85, transparent), linear-gradient(108deg, #eaf4ff, #f5f9ff 41%, #fff 68%);
}
header,
.brand,
.remember-row {
  display: flex;
  align-items: center;
}
header {
  align-self: start;
  justify-content: space-between;
  padding: 36px 48px 0 56px;
}
.brand {
  gap: 11px;
  font-size: 21.6px;
  font-weight: 700;
  color: #142849;
  letter-spacing: -0.8px;
}
header :deep(.lang-select--style) {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: #f5f8fc;
  color: #475467;
  cursor: pointer;
  line-height: 1;
  &:hover {
    background: #eaf2ff;
    color: var(--el-color-primary);
  }
}
main,
footer {
  width: 100%;
  max-width: 1640px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: var(--start-gutter) calc(var(--left) - var(--start-gutter)) minmax(0, 1fr) var(--end-gutter);
  place-items: center;
}
.intro {
  grid-column: 2;
  text-align: center;
  padding: 0 16px;
}
.orb-stage {
  aspect-ratio: 1;
  width: clamp(308px, 26.4vw, 440px);
  margin: 0 auto 36px;
}
h2 {
  margin: 0 0 10px;
  font-family: 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-synthesis: none;
  font-size: 26px;
  letter-spacing: 1px;
  line-height: 1.4;
  font-weight: 500;
  color: #203454;
}
.intro p {
  margin: 0;
  font-size: 14px;
  font-weight: 400;
  color: #7c8da6;
}
.login-card {
  grid-column: 3;
  width: min(376px, calc(100% - 64px));
}
h1 {
  font-size: 28px;
  line-height: 32px;
  font-weight: 600;
  color: #172b4d;
  margin: 0;
}
.hint {
  margin: 6px 0 24px;
  line-height: 18px;
  color: #667085;
}
.field,
.field-input {
  width: 100%;
}
.field-label {
  display: block;
  font-size: 14px;
  font-weight: 400;
  line-height: 18px;
  margin-bottom: 6px;
}
.login-form :deep(.el-form-item) {
  margin-bottom: var(--space);
}
.login-form :deep(.el-form-item__error) {
  padding-top: 2px;
  line-height: 14px;
}
.input-wrap {
  position: relative;
  min-width: 0;
  flex: 1;
}
.input-icon,
.login-form :deep(.el-select__prefix .el-icon) {
  color: var(--el-text-color-placeholder);
  font-size: 18px;
}
.input-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 1;
  pointer-events: none;
}
.login-form :deep(.el-input__wrapper),
.login-form :deep(.el-select__wrapper),
.captcha-img-box {
  height: var(--control);
  padding: 0 14px;
  font-size: 14px;
  border-radius: var(--el-border-radius-base);
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--el-border-color);
  transition:
    box-shadow 0.2s ease,
    background-color 0.2s ease;
  &:hover {
    box-shadow: inset 0 0 0 1px #93baff;
  }
  &.is-focus,
  &.is-focused,
  &:focus-visible {
    outline: none;
    box-shadow:
      inset 0 0 0 1px var(--el-color-primary),
      0 0 0 3px #2563eb1a;
  }
}
.login-form :deep(.is-error .el-input__wrapper),
.login-form :deep(.is-error .el-select__wrapper) {
  box-shadow: inset 0 0 0 1px var(--el-color-danger);
}
.login-form :deep(.el-select__wrapper) {
  gap: 10px;
}
.login-form :deep(.el-input__wrapper) {
  padding-left: 42px;
}
.captcha-row {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: center;
  gap: 12px;
}
.captcha-img-box {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32px;
  align-items: center;
  justify-items: center;
  width: 100%;
  padding: 1px;
  border: 0;
  cursor: pointer;
  overflow: hidden;
  background: #f8faff;
  color: #667085;
  font-size: 13px;
  line-height: 1.3;
  .el-icon {
    font-size: 17px;
    color: var(--el-text-color-placeholder);
  }
  &:hover .el-icon,
  &:focus-visible .el-icon {
    color: var(--el-color-primary);
  }
}
.captcha-img {
  width: 100%;
  height: calc(var(--control) - 2px);
  object-fit: contain;
  border-radius: 8px;
}
.remember-row {
  justify-content: space-between;
  margin: 0 0 20px;
  :deep(.el-checkbox) {
    height: 20px;
    color: #344054;
    font-weight: 400;
  }
}
.forgot {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--el-color-primary);
  cursor: pointer;
  &:hover {
    color: #1d4ed8;
  }
}
.submit-btn {
  width: 100%;
  height: 46px;
  font-size: 16px;
  font-weight: 600;
  border-radius: 9px;
  --el-button-bg-color: #2563eb;
  --el-button-border-color: #2563eb;
  --el-button-hover-bg-color: #1d4ed8;
  --el-button-hover-border-color: #1d4ed8;
  box-shadow: 0 2px 6px #2563eb12;
}
footer {
  span {
    grid-column: 3;
  }
  align-self: end;
  padding: 12px 0 24px;
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}
@media (max-width: 1023px) {
  .login-page {
    --left: 48%;
  }
  .orb-stage {
    width: clamp(246px, 30.8vw, 308px);
  }
  .login-card {
    width: min(376px, calc(100% - 40px));
  }
  h2 {
    font-size: 24px;
  }
  header {
    padding-inline: 32px;
  }
}
@media (max-height: 800px) {
  .hint {
    margin-bottom: 20px;
  }
  .orb-stage {
    max-width: 39.6vh;
  }
}
@media (max-width: 767px) {
  .login-page {
    --left: 0%;
    grid-template-rows: minmax(96px, 1fr) auto minmax(72px, 1fr);
    background: linear-gradient(#f1f7ff, #fff 30%);
  }
  header {
    padding: 20px 6% 0;
  }
  .intro {
    display: none;
  }
  .brand {
    font-size: 21px;
  }
}
</style>
