(() => {
  const root = document.documentElement;
  function read(key) {
    try { return localStorage.getItem('hub-' + key); } catch { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem('hub-' + key, value); } catch { /* Private browsing */ }
  }
  const url = new URL(location.href);
  if (root.hasAttribute('data-entry')) {
    const saved = read('locale');
    const korean = /^ko(-|$)/i.test(navigator.language)
      || Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Seoul';
    const lang = [url.searchParams.get('lang'), saved].find(v => ['ko','en'].includes(v))
      || (korean ? 'ko' : 'en');
    url.pathname = '/' + lang + url.pathname.replace(/index\.html$/, '');
    url.searchParams.delete('lang');
    location.replace(url);
    return;
  }

  const system = matchMedia('(prefers-color-scheme: light)');
  const apply = () => {
    const value = read('theme');
    root.dataset.theme = ['dark','light'].includes(value) ? value : system.matches ? 'light' : 'dark';
  };
  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const theme = document.querySelector('#theme');
    const update = () => {
      const dark = root.dataset.theme === 'dark';
      theme.title = root.lang === 'ko' ? (dark ? '라이트 테마로 변경' : '다크 테마로 변경')
        : (dark ? 'Switch to light theme' : 'Switch to dark theme');
      theme.setAttribute('aria-label', theme.title);
      theme.hidden = false;
    };
    update();
    system.addEventListener('change', update);
    theme.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      save('theme', root.dataset.theme);
      update();
    };
    for (const link of document.querySelectorAll('a[hreflang]')) {
      link.onclick = () => save('locale', link.hreflang);
      const sync = () => {
        const dest = new URL(link.href);
        dest.search = location.search;
        dest.hash = location.hash;
        link.href = dest;
      };
      sync();
      window.addEventListener('hashchange', sync);
    }
    if (root.lang === 'en') {
      for (const a of document.querySelectorAll('a[href^="/rpgskills-site/"]')) {
        const target = new URL(a.href);
        target.searchParams.set('lang', 'en');
        a.href = target;
      }
    }
  });
})();
