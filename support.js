(() => {
  const get = id => document.getElementById(id);
  const t = (ko, en) => document.documentElement.lang === 'ko' ? ko : en;
  const project = get('project');
  const kind = get('kind');
  const input = get('lookup');
  const message = get('message');
  const system = get('system');
  const feedback = get('feedback');
  const manual = get('manual');
  const filters = [...get('filters').querySelectorAll('button')];
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s._-]/g, '');
  const related = document.querySelectorAll('[data-links]');
  const drafts = new Map();
  let active = '';
  const answers = [...document.querySelectorAll('#answers details')].map(item => ({
    item,
    text: normalize([item.textContent, item.dataset.project, item.dataset.terms].join(' '))
  }));

  function search() {
    const words = input.value.trim().split(/\s+/).map(normalize);
    let count = 0;
    for (const { item, text } of answers) {
      item.hidden = (project.value && project.value !== item.dataset.project)
        || !words.every(word => text.includes(word));
      if (!item.hidden) count++;
    }
    get('count').textContent = t(count + '개', count === 1 ? '1 answer' : count + ' answers');
    get('empty').hidden = count !== 0;
  }

  function clearFeedback() {
    feedback.textContent = '';
    manual.hidden = true;
    manual.value = '';
  }

  function reportOptions() {
    clearFeedback();
    get('report').hidden = !project.value;
    if (!project.value) return;
    const option = project.selectedOptions[0];
    const repo = option.dataset.repo;
    const issues = 'https://github.com/chw3021/' + repo + '/issues';
    get('billing').hidden = project.value !== 'sprunki-jump';
    system.placeholder = project.value === 'rpgskills'
      ? 'Paper 26.2 · Java 25 · RPGSkills v1.0.25'
      : project.value === 'sprunki-jump' ? 'Android · Roblox' : 'Windows 11 · Chrome';
    message.placeholder = {
      bug: t('어떤 순서로 진행했고, 예상과 달리 어떤 일이 생겼나요?', 'What did you do? What did you expect and what happened instead?'),
      question: t('어디에서 막혔고 무엇을 시도했나요?', 'Where did you get stuck? What have you tried?'),
      idea: t('어떤 점이 불편하고 어떻게 바뀌면 좋을까요?', 'What would you change, and how would it help?')
    }[kind.value];

    // Keep free text out of URLs and browser history, including on external links.
    const prefix = '[' + (project.value === 'sprunki-jump' ? 'SprunkiJumpMap' : option.textContent) + ']';
    const scope = project.value === 'sprunki-jump' ? ' in:title SprunkiJumpMap' : '';
    get('existing').href = issues + '?q=' + encodeURIComponent('is:issue' + scope);
    get('mine').href = issues + '?q=' + encodeURIComponent('is:issue author:@me');
    get('open').href = issues + '/new?title=' + encodeURIComponent(prefix + ' ' + kind.selectedOptions[0].textContent + ' ');
    get('destination').textContent = 'chw3021/' + repo;
  }

  function choose(value, syncURL = true) {
    if (active) drafts.set(active, { text: message.value, setup: system.value, topic: kind.value });
    project.value = filters.some(button => button.dataset.filter === value) ? value : '';
    active = project.value;
    const draft = drafts.get(active);
    message.value = draft?.text || '';
    system.value = draft?.setup || '';
    kind.value = draft?.topic || 'bug';
    for (const panel of related) panel.hidden = panel.dataset.links !== active;
    for (const button of filters) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === project.value));
    }
    if (syncURL) {
      const url = new URL(location.href);
      if (project.value) url.searchParams.set('project', project.value);
      else url.searchParams.delete('project');
      if (answers.some(({ item }) => '#' + item.id === url.hash)) url.hash = '';
      history.replaceState(null, '', url);
      for (const link of document.querySelectorAll('.settings a[hreflang]')) {
        const dest = new URL(link.href);
        dest.search = url.search;
        dest.hash = url.hash;
        link.href = dest;
      }
    }
    search();
    reportOptions();
  }

  for (const button of filters) button.onclick = () => choose(button.dataset.filter);
  get('reset').onclick = () => {
    input.value = '';
    choose('');
    input.focus();
  };
  project.onchange = () => choose(project.value);
  kind.onchange = reportOptions;
  input.oninput = search;
  message.oninput = system.oninput = clearFeedback;
  get('copy').onclick = async () => {
    clearFeedback();
    if (!message.value.trim()) {
      feedback.textContent = t('문의 내용을 먼저 입력해 주세요.', 'Add a description first.');
      message.focus();
      return;
    }
    const draft = [
      project.selectedOptions[0].textContent + ' · ' + kind.selectedOptions[0].textContent,
      system.value.trim() && t('사용 환경 — ', 'Setup — ') + system.value.trim(),
      message.value.trim()
    ].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(draft);
      feedback.textContent = t('복사했어요. GitHub에 붙여넣고 등록해 주세요.', 'Copied. Paste and submit on GitHub.');
    } catch {
      manual.value = draft;
      manual.hidden = false;
      manual.focus();
      manual.select();
      feedback.textContent = t('선택된 내용을 직접 복사해 주세요.', 'Copy the selected text manually.');
    }
  };

  function revealAnswer() {
    const target = answers.find(({ item }) => '#' + item.id === location.hash);
    if (!target) return;
    input.value = '';
    choose(target.item.dataset.project, false);
    target.item.open = true;
    target.item.scrollIntoView();
  }
  input.closest('.lookup').hidden = get('filters').hidden = get('composer').hidden = false;
  choose(new URL(location.href).searchParams.get('project') || '', false);
  window.addEventListener('hashchange', revealAnswer);
  revealAnswer();
})();
