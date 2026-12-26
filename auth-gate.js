import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cfg = window.SUPABASE_CONFIG || {};
const gate = document.getElementById('authGate');
const app = document.getElementById('app');
const message = document.getElementById('authMessage');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const logoutButton = document.getElementById('logoutButton');
const loginTab = document.getElementById('showLogin');
const registerTab = document.getElementById('showRegister');

function showMessage(text, success=false) {
  message.textContent = text;
  message.className = success ? 'auth-message success' : 'auth-message';
}
function switchMode(mode) {
  const login = mode === 'login';
  loginForm.classList.toggle('hidden', !login);
  registerForm.classList.toggle('hidden', login);
  loginTab.classList.toggle('active', login);
  registerTab.classList.toggle('active', !login);
  showMessage('');
}
loginTab.addEventListener('click', () => switchMode('login'));
registerTab.addEventListener('click', () => switchMode('register'));

if (!cfg.url || !cfg.anonKey || cfg.url.includes('YOUR_PROJECT_ID') || cfg.anonKey.includes('YOUR_SUPABASE')) {
  showMessage('网站题库文件已加载，但授权服务尚未配置。管理员需要先完成 Supabase 初始化，详见 README。');
} else {
  const supabase = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  const DEVICE_KEY = 'sixiang_quiz_device_v3';
  let deviceId = localStorage.getItem(DEVICE_KEY);
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, deviceId);
  }

  async function enterIfAuthorized(session) {
    if (!session) return false;
    const { data, error } = await supabase.rpc('verify_my_device', { p_device_id: deviceId });
    if (error || data !== true) {
      await supabase.auth.signOut();
      gate.hidden = false;
      app.hidden = true;
      showMessage(error?.message || '此账号尚未完成设备绑定，或当前设备与已绑定设备不一致。请使用注册时的设备，或联系管理员重置绑定。');
      return false;
    }
    gate.hidden = true;
    app.hidden = false;
    logoutButton.hidden = false;
    return true;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    showMessage('正在验证账号和设备……');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return showMessage('登录失败：' + error.message);
    const code = document.getElementById('loginInviteCode').value.trim().toUpperCase().replace(/\s+/g, '');
    const { data: verified, error: verifyError } = await supabase.rpc('verify_my_device', { p_device_id: deviceId });
    if ((verifyError || verified !== true) && code) {
      const { error: claimError } = await supabase.rpc('claim_invite_and_bind_device', { p_invite_code: code, p_device_id: deviceId });
      if (claimError) { await supabase.auth.signOut(); return showMessage('首次授权失败：' + claimError.message); }
    }
    const ok = await enterIfAuthorized(data.session);
    if (ok) showMessage('登录成功', true);
  });

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const code = document.getElementById('inviteCode').value.trim().toUpperCase().replace(/\s+/g, '');
    if (password.length < 8) return showMessage('密码至少需要 8 位。');
    showMessage('正在创建账号并核销邀请码……');
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return showMessage('注册失败：' + error.message);
    if (!data.session || !data.user) {
      return showMessage('账号已创建。请先完成邮箱验证，再返回登录，并在“首次授权邀请码”栏填写管理员发放的码。');
    }
    const { error: claimError } = await supabase.rpc('claim_invite_and_bind_device', {
      p_invite_code: code,
      p_device_id: deviceId
    });
    if (claimError) {
      await supabase.auth.signOut();
      return showMessage('邀请码核销失败：' + claimError.message + '。如果刚创建的账号未获授权，请联系管理员处理。');
    }
    const ok = await enterIfAuthorized(data.session);
    if (ok) showMessage('注册成功！邀请码已核销，本设备已绑定。', true);
  });

  logoutButton.addEventListener('click', async () => {
    await supabase.auth.signOut();
    app.hidden = true;
    gate.hidden = false;
    logoutButton.hidden = true;
    switchMode('login');
    showMessage('已退出登录。');
  });

  const { data: { session } } = await supabase.auth.getSession();
  if (session) await enterIfAuthorized(session);
}
