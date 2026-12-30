const input = document.getElementById('server-version');
const statusText = document.getElementById('match');
const versions = Array.from(document.querySelectorAll('tr[data-mc]'));
const hint = statusText.textContent;

const english = document.documentElement.lang === 'en';

function matchVersion() {
  const line = input.value.trim();
  // Prefer the explicit Minecraft field over a Paper build or Bukkit API version.
  const version = line.match(/\b(?:MC|Minecraft)\s*:?\s*(\d+\.\d+(?:\.\d+)?)(?![\d.\w-])/i)?.[1]
    ?? line.match(/^(?:(?:Paper|Spigot)\s+)?(\d+\.\d+(?:\.\d+)?)$/i)?.[1];
  const selected = versions.find((row) => row.dataset.mc === version);
  for (const row of versions) row.classList.toggle('matched', row === selected);
  if (!line) statusText.textContent = hint;
  else if (!version) statusText.textContent = english ? "Enter a Minecraft version such as 26.1.2." : '서버의 Minecraft 버전 숫자만 입력하세요. 예를 들어 26.1.2처럼 입력합니다.';
  else if (!selected) statusText.textContent = english ? "No matching release. Do not install a JAR for another version." : '이 버전에 맞는 배포 파일이 없습니다. 버전이 다른 JAR은 설치하지 마세요.';
  else if (english) statusText.textContent = 'Server JAR: ' + selected.cells[1].textContent + ' · Optional resource pack: RPGskills-ResourcePack-' + version + '.zip';
  else statusText.textContent = '서버용 ' + selected.cells[1].textContent + ' · 선택 사항인 리소스팩은 RPGskills-ResourcePack-' + version + '.zip입니다.';
}

document.getElementById('version-tool').hidden = false;
input.addEventListener('input', matchVersion);
matchVersion();
