import { client, get, lang, renderThread, t } from './desk.js?v=mail1';

const code = get('code');
const feedback = get('feedback');
const status = get('check-state');
const issued = get('issued');
const form = get('composer');
const check = get('check');
const contact = get('contact');
const receipt = get('receipt');
const unavailable = t('연결을 확인하고 다시 시도해 주세요.', 'Check your connection and try again.');
let current = '';
let revision = 0;

function showCheck(visible, scroll = true) {
  form.hidden = visible;
  check.hidden = !visible;
  get('new-tab').setAttribute('aria-pressed', String(!visible));
  get('check-tab').setAttribute('aria-pressed', String(visible));
  if (scroll) contact.scrollIntoView({ block: 'start' });
}
function followHash() {
  if (location.hash === '#check' || location.hash === '#contact') showCheck(location.hash === '#check');
}
function switchTo(visible) {
  const hash = visible ? '#check' : '#contact';
  if (location.hash !== hash) location.hash = hash;
  showCheck(visible);
}
get('new-tab').onclick = () => switchTo(false);
get('check-tab').onclick = () => switchTo(true);
window.addEventListener('hashchange', followHash);
followHash();

function resetResult() {
  revision++;
  current = '';
  get('thread').replaceChildren();
  get('result').hidden = receipt.hidden = true;
  issued.value = status.textContent = get('copied').textContent = '';
}
code.oninput = resetResult;
get('clear').onclick = () => {
  resetResult();
  code.value = '';
  code.focus();
};
function displayCode(key) {
  code.value = key;
  issued.value = key.match(/.{8}/g).join('-');
  receipt.hidden = false;
}
function display(key, item) {
  current = key;
  renderThread(get('thread'), item);
  get('result').hidden = false;
}

get('send').onclick = async () => {
  const message = get('message').value.trim();
  if (!message) {
    feedback.textContent = t('문의 내용을 입력해 주세요.', 'Enter your message.');
    get('message').focus();
    return;
  }
  const emailField = get('notify-email');
  const address = emailField.value.trim();
  const emailPattern = /^[a-zA-Z0-9_+%-]+([.][a-zA-Z0-9_+%-]+)*@[a-zA-Z0-9-]+([.][a-zA-Z0-9-]+)*[.][a-zA-Z]{2,63}$/;
  if (address && (!emailField.validity.valid || !emailPattern.test(address))) {
    feedback.textContent = t('본인 이메일 주소를 확인하거나 비워 두세요.', 'Check your email address or leave it blank.');
    emailField.focus();
    return;
  }
  if (!navigator.onLine) {
    feedback.textContent = unavailable;
    return;
  }
  if (!receipt.hidden && !confirm(t('이전 문의 코드를 저장하셨나요? 새 문의를 등록하면 이전 코드가 화면에서 사라져요.', 'Have you saved the previous code? Sending a new request will replace it on screen.'))) return;
  const fields = { project: get('project').value, kind: get('kind').value, message, language: lang };
  const setup = get('system').value.trim();
  if (setup) fields.system = setup;

  const controls = [...document.querySelectorAll('#filters button,#composer input,#composer textarea,#composer select,#send,#check-tab')];
  for (const field of controls) field.disabled = true;
  feedback.textContent = t('등록 중…', 'Sending…');
  let timer;
  try {
    const api = await client();
    const key = api.newCode();
    timer = setTimeout(() => {
      resetResult();
      displayCode(key);
      switchTo(true);
      status.textContent = t('접수 확인이 지연되고 있어요. 코드를 보관하고 연결이 복구되면 조회하세요.', 'Confirmation is delayed. Save this code and check when you reconnect.');
    }, 10000);
    await api.submit(key, fields, address);
    clearTimeout(timer);
    resetResult();
    displayCode(key);
    document.dispatchEvent(new CustomEvent('support-submitted', { detail: fields }));
    feedback.textContent = '';
    switchTo(true);
    status.textContent = address
      ? t('문의가 접수됐어요. 첫 답변이 등록되면 이메일로 알려드려요.', 'Request received. We will email you when support first replies.')
      : t('문의가 접수됐어요.', 'Your request was received.');
    const seen = revision;
    try {
      const item = await api.lookup(key);
      if (seen === revision) display(key, item);
    } catch {
      if (seen === revision) status.textContent += t(' 코드를 보관한 뒤 다시 조회하세요.', ' Save the code and check again later.');
    }
  } catch (error) {
    clearTimeout(timer);
    feedback.textContent = error.message === 'BUSY'
      ? t('현재 접수가 많아요. 1분 뒤에 다시 시도해 주세요.', 'The queue is busy. Please try again in a minute.')
      : unavailable;
    if (!check.hidden) status.textContent = feedback.textContent;
  } finally {
    for (const field of controls) field.disabled = false;
  }
};

get('copy-code').onclick = async () => {
  try {
    await navigator.clipboard.writeText(issued.value);
    get('copied').textContent = t('코드를 복사했어요.', 'Code copied.');
  } catch {
    issued.focus();
    issued.select();
    get('copied').textContent = t('선택된 코드를 직접 복사하세요.', 'Copy the selected code manually.');
  }
};
get('download-code').onclick = () => {
  const text = [t('비밀 조회 코드 · 타인과 공유하지 마세요.', 'Private support code · Keep this secret.'),
    issued.value, location.origin + '/' + lang + '/support/#check'].join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.download = 'chw3021-support-' + Date.now() + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};

get('fetch').onclick = async () => {
  const key = code.value.replace(/[-\s]/g, '').toLowerCase();
  if (!/^[0-9a-f]{48}$/.test(key)) {
    status.textContent = t('발급된 코드 전체를 입력하세요.', 'Enter the complete code.');
    code.focus();
    return;
  }
  const seen = ++revision;
  status.textContent = t('조회 중…', 'Checking…');
  get('fetch').disabled = true;
  try {
    const item = await (await client()).lookup(key);
    if (seen !== revision) return;
    display(key, item);
    status.textContent = '';
  } catch (error) {
    if (seen !== revision) return;
    current = '';
    get('thread').replaceChildren();
    get('result').hidden = true;
    status.textContent = /denied|permission|not_found/i.test(error.message)
      ? t('코드가 맞지 않거나 삭제된 문의예요.', 'The code is incorrect or the request was deleted.') : unavailable;
  } finally {
    get('fetch').disabled = false;
  }
};
code.onkeydown = event => { if (event.key === 'Enter') get('fetch').click(); };
get('delete').onclick = async () => {
  if (!current || !confirm(t('문의와 답변을 영구 삭제할까요? 복구할 수 없어요.', 'Permanently delete the request and reply? This cannot be undone.'))) return;
  const seen = ++revision;
  get('delete').disabled = get('fetch').disabled = true;
  status.textContent = t('삭제 중…', 'Deleting…');
  try {
    const key = current;
    await (await client()).erase(key);
    if (seen !== revision) return;
    resetResult();
    code.value = '';
    status.textContent = t('문의와 답변을 삭제했어요.', 'Request and reply deleted.');
  } catch {
    if (seen === revision) status.textContent = unavailable;
  } finally {
    get('delete').disabled = get('fetch').disabled = false;
  }
};
window.addEventListener('pagehide', () => {
  resetResult();
  code.value = '';
});
