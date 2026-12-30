export const get = id => document.getElementById(id);
export const lang = document.documentElement.lang;
export const t = (ko, en) => lang === 'ko' ? ko : en;
export const client = () => import('/rpgskills-site/support-client-v1.js?v=mail1');
const projects = {
  site: t('홈페이지', 'Website'),
  rpgskills: 'RPGSkills',
  'sprunki-jump': t('스프런키 점프맵', 'SprunkiJumpMap'),
  'survivor-arena': 'Survivor Arena',
  'company-defense': t('컴퍼니 디펜스', 'Company Defense'),
  'choice-game': t('거암세의 음모', 'The Geoamse Conspiracy'),
};
const kinds = {
  bug: t('오류 제보', 'Bug report'),
  question: t('사용 방법', 'Question'),
  idea: t('기능 제안', 'Suggestion'),
};
const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
export const describe = item => [projects[item.project], kinds[item.kind], date.format(item.createdAt)].join(' · ');
export const state = item => item.reply ? t('답변 완료', 'Answered') : t('답변 대기', 'Awaiting reply');
export function element(tag, text, name = '') {
  const node = document.createElement(tag);
  node.className = name;
  node.textContent = text;
  return node;
}
export function renderThread(container, item) {
  container.replaceChildren(
    element('strong', state(item), item.reply ? 'answered' : 'waiting'),
    element('small', describe(item)),
  );
  if (item.system) container.append(element('small', item.system));
  container.append(element('p', item.message, 'ticket-text'));
  if (item.reply) {
    const reply = element('div', '', 'operator-note');
    reply.append(
      element('strong', t('관리자 답변', 'Support reply')),
      element('small', date.format(item.reply.at)),
      element('p', item.reply.text, 'ticket-text'),
    );
    container.append(reply);
  }
}
