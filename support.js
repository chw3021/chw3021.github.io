(() => {
  const get = id => document.getElementById(id);
  const t = (ko, en) => document.documentElement.lang === 'ko' ? ko : en;
  const project = get('project');
  const kind = get('kind');
  const input = get('lookup');
  const message = get('message');
  const system = get('system');
  const email = get('notify-email');
  const feedback = get('feedback');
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
    const scope = project.value === 'sprunki-jump' ? ' in:title SprunkiJumpMap' : '';
    get('existing').href = issues + '?q=' + encodeURIComponent('is:issue' + scope);
    get('mine').href = issues + '?q=' + encodeURIComponent('is:issue author:@me');
  }

  function choose(value, syncURL = true) {
    if (active) drafts.set(active, { text: message.value, setup: system.value, email: email.value, topic: kind.value });
    project.value = filters.some(button => button.dataset.filter === value) ? value : '';
    active = project.value;
    const draft = drafts.get(active);
    message.value = draft?.text || '';
    system.value = draft?.setup || '';
    email.value = draft?.email || '';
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
  message.oninput = system.oninput = email.oninput = clearFeedback;
  document.addEventListener('support-submitted', event => {
    const sent = event.detail;
    if (active === sent.project) {
      email.value = '';
      if (message.value.trim() === sent.message) message.value = '';
      if (system.value.trim() === (sent.system || '')) system.value = '';
    } else if (drafts.get(sent.project)?.text.trim() === sent.message) {
      drafts.delete(sent.project);
    }
  });

  window.addEventListener('pagehide', () => {
    drafts.clear();
    email.value = '';
  });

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
