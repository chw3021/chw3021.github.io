// d20 + total modifier >= difficulty. Percentage-only choices use a different rule.
(() => {
  const panel = document.getElementById('odds-inputs');
  const target = document.getElementById('target');
  const modifier = document.getElementById('modifier');
  const output = document.getElementById('odds-result');
  const en = document.documentElement.lang === 'en';
  const line = panel.querySelector('.rolls');
  const faces = Array.from({ length: 20 }, (_, index) => {
    const face = document.createElement('span');
    face.textContent = String(index + 1);
    line.append(face);
    return face;
  });

  function calculate() {
    if (!target.validity.valid || !modifier.validity.valid) {
      output.textContent = en
        ? 'Enter whole numbers: difficulty 1–999, modifier −999 to 999.'
        : '난이도는 1~999, 보정치 합은 −999~999 사이의 정수로 입력하세요.';
      line.hidden = true;
      return;
    }
    const need = target.valueAsNumber - modifier.valueAsNumber;
    const count = Math.min(20, Math.max(0, 21 - need));
    const range = count === 0 ? (en ? 'No roll succeeds' : '성공하는 눈 없음')
      : count === 20 ? (en ? 'All rolls succeed' : '모든 눈 성공')
      : (en ? 'Minimum roll: ' : '최소 눈: ') + need;
    output.textContent = (count * 5) + '% (' + count + '/20) · ' + range;
    faces.forEach((face, index) => face.classList.toggle('success', index + 1 >= need));
    line.hidden = false;
  }
  panel.addEventListener('input', calculate);
  window.addEventListener('pageshow', calculate);
  calculate();
  panel.hidden = false;
})();
