import { client, describe, element, get, renderThread, state, t } from './desk.js?v=mail1';

const workspace = get('workspace');
const status = get('admin-state');
const feedback = get('save-state');
const response = get('response');
const queue = get('queue');
const unavailable = t('연결이나 권한을 확인하고 다시 시도해 주세요.', 'Check your connection and access, then retry.');
const drafts = new Map();
let api;
let items = [];
let selected;
let session = 0;
let busy = false;

function setBusy(value) {
  busy = value;
  for (const control of workspace.querySelectorAll('button,select,textarea')) control.disabled = value;
}
function remember() {
  if (selected) drafts.set(selected.id, response.value);
}
function closeEditor() {
  selected = undefined;
  get('thread').replaceChildren();
  feedback.textContent = response.value = '';
  get('selected').hidden = true;
  get('choose').hidden = false;
}
function select(item) {
  remember();
  selected = item;
  renderThread(get('thread'), item);
  get('choose').hidden = true;
  get('selected').hidden = false;
  response.value = drafts.get(item.id) ?? item.reply?.text ?? '';
  feedback.textContent = '';
  draw();
  if (matchMedia('(max-width: 780px)').matches) get('selected').scrollIntoView({ block: 'start' });
}
function draw() {
  const filter = get('filter').value;
  const visible = items.filter(entry => filter === 'all' || (filter === 'answered') === Boolean(entry.reply));
  get('count').textContent = t('표시 ' + visible.length + '건 · 불러온 문의 ' + items.length + '건',
    'Showing ' + visible.length + ' of ' + items.length + ' loaded');
  queue.replaceChildren();
  for (const entry of visible) {
    const button = element('button', '', 'ticket-row');
    button.type = 'button';
    button.disabled = busy;
    button.setAttribute('aria-pressed', String(entry === selected));
    button.append(element('strong', state(entry), entry.reply ? 'answered' : 'waiting'),
      element('small', describe(entry) + ' · ' + entry.language.toUpperCase()),
      element('span', entry.message.slice(0, 90)));
    button.onclick = () => select(entry);
    queue.append(button);
  }
  if (!visible.length) queue.append(element('p', t('해당하는 문의가 없어요.', 'No matching requests.')));
}
async function load(older = false) {
  const active = session;
  setBusy(true);
  status.textContent = t('문의 불러오는 중…', 'Loading requests…');
  try {
    const batch = await api.inbox(older ? items.at(-1) : undefined);
    if (active !== session) return;
    if (!older) {
      remember();
      closeEditor();
      items = [];
    }
    items.push(...batch);
    get('more').hidden = batch.length < 40;
    status.textContent = '';
    draw();
  } catch {
    if (active === session) status.textContent = unavailable;
  } finally {
    if (active === session) setBusy(false);
  }
}
function lock() {
  session++;
  items = [];
  drafts.clear();
  queue.replaceChildren();
  closeEditor();
  workspace.hidden = get('logout').hidden = true;
  get('login').hidden = false;
  status.textContent = get('count').textContent = '';
  setBusy(false);
}
get('login').onclick = async () => {
  const active = session;
  get('login').disabled = true;
  status.textContent = t('Google 로그인 창에서 계정을 선택하세요.', 'Choose an account in the Google popup.');
  try {
    await api.login();
    if (active !== session) { await api.logout(); return; }
    workspace.hidden = get('logout').hidden = false;
    get('login').hidden = true;
    await load();
  } catch (error) {
    if (active === session) status.textContent = error.message === 'NOT_ADMIN'
      ? t('관리자로 지정된 계정이 아니에요.', 'This account has no administrator access.')
      : t('로그인을 완료하지 못했어요. 팝업 설정과 계정을 확인하세요.', 'Sign-in did not finish. Check the account and popup settings.');
  } finally { get('login').disabled = false; }
};
get('logout').onclick = async () => {
  lock();
  try { await api.logout(); } catch { location.reload(); }
};
get('filter').onchange = draw;
get('refresh').onclick = () => load();
get('more').onclick = () => load(true);

async function save(deleting) {
  if (!selected || busy) return;
  const active = session;
  const entry = selected;
  const text = response.value.trim();
  if (!deleting && !text) {
    feedback.textContent = t('답변을 입력하세요.', 'Enter a reply.');
    response.focus();
    return;
  }
  if (deleting && !confirm(t('이 문의와 답변을 영구 삭제할까요?', 'Permanently delete the request and reply?'))) return;
  setBusy(true);
  feedback.textContent = t('처리 중…', 'Saving…');
  try {
    if (deleting) {
      await api.erase(entry.id);
      if (active !== session) return;
      items = items.filter(item => item !== entry);
      drafts.delete(entry.id);
      closeEditor();
      status.textContent = t('삭제했어요.', 'Request deleted.');
    } else {
      const latest = await api.lookup(entry.id);
      if (active !== session) return;
      if (latest.reply?.at !== entry.reply?.at) {
        feedback.textContent = t('답변이 변경됐어요. 새로고침 후 확인하세요.', 'The reply changed. Refresh before editing.');
        return;
      }
      await api.answer(entry.id, text);
      const updated = await api.lookup(entry.id);
      if (active !== session) return;
      Object.assign(entry, updated);
      drafts.delete(entry.id);
      renderThread(get('thread'), entry);
      feedback.textContent = t('답변을 저장했어요.', 'Reply saved.');
    }
    draw();
  } catch {
    if (active === session) feedback.textContent = unavailable;
  } finally {
    if (active === session) setBusy(false);
  }
}
get('answer').onclick = () => save(false);
get('erase').onclick = () => save(true);
window.addEventListener('pagehide', () => {
  lock();
  api?.logout().catch(() => {});
});
try {
  api = await client();
  get('login').disabled = false;
  status.textContent = '';
} catch {
  status.textContent = t('인증을 준비하지 못했어요. 페이지를 새로고침하세요.', 'Could not load sign-in. Refresh this page.');
}
