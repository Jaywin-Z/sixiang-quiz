import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cfg = window.SUPABASE_CONFIG || {};
const $ = id => document.getElementById(id);
const setMsg = (id, text) => { $(id).textContent = text || ''; };
let sb = null;
let lastCodes = [];

function showAdmin() { $('adminLogin').hidden = true; $('adminPanel').hidden = false; }
function showLogin(message = '') { $('adminLogin').hidden = false; $('adminPanel').hidden = true; setMsg('loginMsg', message); }

async function checkAdmin(session) {
  if (!session) return false;
  const { data, error } = await sb.rpc('is_quiz_admin');
  if (error || data !== true) {
    await sb.auth.signOut();
    showLogin('此账号没有管理员权限，请检查 admin_users 表登记。');
    return false;
  }
  showAdmin();
  await Promise.all([loadStats(), loadStudents()]);
  return true;
}

async function loadStats() {
  setMsg('statsMsg', '正在读取统计…');
  const { data, error } = await sb.rpc('admin_invite_stats');
  if (error) return setMsg('statsMsg', '统计读取失败：' + error.message);
  $('totalStat').textContent = data.total ?? 100;
  $('claimedStat').textContent = data.claimed ?? 0;
  $('availableStat').textContent = data.available ?? 0;
  $('revokedStat').textContent = data.revoked ?? 0;
  setMsg('statsMsg', '统计已更新。');
}

async function loadStudents() {
  setMsg('studentsMsg', '正在读取学生名单…');
  const { data, error } = await sb.rpc('admin_list_students');
  const body = $('studentRows');
  body.replaceChildren();
  if (error) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.colSpan = 5; td.textContent = '读取失败：' + error.message; tr.append(td); body.append(tr);
    return setMsg('studentsMsg', '请确认已执行 V3.1 数据库升级 SQL。');
  }
  if (!data?.length) {
    const tr = document.createElement('tr'); const td = document.createElement('td');
    td.colSpan = 5; td.textContent = '目前还没有已绑定的学生。'; tr.append(td); body.append(tr);
  } else {
    for (const student of data) {
      const tr = document.createElement('tr');
      const email = document.createElement('td'); email.textContent = student.email || '（无邮箱）';
      const uid = document.createElement('td'); uid.textContent = student.user_id;
      const date = document.createElement('td'); date.textContent = student.bound_at ? new Date(student.bound_at).toLocaleString() : '—';
      const status = document.createElement('td'); const badge = document.createElement('span'); badge.className = 'status'; badge.textContent = '已绑定'; status.append(badge);
      const action = document.createElement('td'); const button = document.createElement('button'); button.className = 'btn danger'; button.type = 'button'; button.textContent = '解除绑定';
      button.addEventListener('click', async () => {
        if (!confirm(`确定解除 ${student.email || student.user_id} 的设备绑定吗？原邀请码将被撤销。`)) return;
        button.disabled = true; button.textContent = '处理中…';
        const { error: unbindError } = await sb.rpc('admin_unbind_student', { p_student_user_id: student.user_id });
        if (unbindError) { button.disabled = false; button.textContent = '解除绑定'; return setMsg('studentsMsg', '操作失败：' + unbindError.message); }
        setMsg('studentsMsg', '已解除该学生的设备绑定并撤销旧邀请码。请按需生成新邀请码。');
        await Promise.all([loadStudents(), loadStats()]);
      });
      action.append(button); tr.append(email, uid, date, status, action); body.append(tr);
    }
  }
  setMsg('studentsMsg', `当前已绑定学生：${data?.length || 0} 人。`);
}

if (!cfg.url || !cfg.anonKey || cfg.url.includes('YOUR_PROJECT_ID') || cfg.anonKey.includes('YOUR_SUPABASE')) {
  showLogin('请先在 supabase-config.js 中填写 Supabase Project URL 和 anon/public key。');
} else {
  sb = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  $('adminLoginForm').addEventListener('submit', async event => {
    event.preventDefault(); setMsg('loginMsg', '正在登录…');
    const { data, error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) return setMsg('loginMsg', '登录失败：' + error.message);
    await checkAdmin(data.session);
  });
  $('generate').addEventListener('click', async () => {
    const count = Math.max(1, Math.min(100, Number($('count').value) || 1));
    $('generate').disabled = true; setMsg('adminMsg', '正在生成…');
    const { data, error } = await sb.rpc('admin_generate_invites', { p_count: count });
    $('generate').disabled = false;
    if (error) return setMsg('adminMsg', '生成失败：' + error.message);
    lastCodes = (data || []).map(row => row.invite_code);
    $('codes').textContent = lastCodes.join('\n') || '没有生成邀请码';
    setMsg('adminMsg', `本次生成 ${lastCodes.length} 个。请立即复制并安全发放。`);
    await loadStats();
  });
  $('copy').addEventListener('click', async () => {
    if (!lastCodes.length) return setMsg('adminMsg', '当前没有可复制的邀请码。');
    try { await navigator.clipboard.writeText(lastCodes.join('\n')); setMsg('adminMsg', '邀请码已复制。'); }
    catch { setMsg('adminMsg', '浏览器未允许自动复制，请长按邀请码文本手动复制。'); }
  });
  $('refreshStudents').addEventListener('click', loadStudents);
  $('logout').addEventListener('click', async () => { await sb.auth.signOut(); lastCodes = []; $('codes').textContent = '尚未生成'; showLogin('已退出管理员账号。'); });
  const { data: { session } } = await sb.auth.getSession();
  if (session) await checkAdmin(session);
}
