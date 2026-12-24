// Общие части всех страниц. В HTML они стоят как <!--head-->, <!--top-->, <!--badge-->, <!--walk-->
import { readFileSync } from 'node:fs';

export const PAGES = [['index.html', 'Главная'], ['raboty.html', 'Работы'], ['cursedvisuals.html', 'CursedVisuals'], ['lawlearner.html', 'LawLearner'], ['montazh.html', 'Монтаж'], ['uslugi.html', 'Услуги']];
const TG = 'https://t.me/DaMaS0N';
const qr = readFileSync(new URL('./public/img/qr.svg', import.meta.url), 'utf8').match(/d="([^"]+)"/)[1];

const head = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090d1c">
<link rel="preload" href="/fonts/unbounded-300-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/onest-400-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/img/icon.png">
<link rel="stylesheet" href="/src/style.css">
<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"./*.html"},"eagerness":"moderate"}]}</script>`;

const links = (cur) => PAGES.slice(1).map(([f, n]) => `<a href="${f}"${f === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('');
const top = (cur) => `<a class="skip" href="#main">К содержанию</a>
<canvas id="bg" aria-hidden="true"></canvas>
<header class="bar">
  <a class="mark" href="index.html"${cur === 'index.html' ? ' aria-current="page"' : ''}>_Damason_</a>
  <nav aria-label="Страницы">${links(cur)}</nav>
  <a class="ask" href="${TG}">Написать</a>
  <button class="more" popovertarget="menu">Меню</button>
</header>
<div id="menu" popover><nav aria-label="Меню"><a href="index.html"${cur === 'index.html' ? ' aria-current="page"' : ''}>Главная</a>${links(cur)}</nav><a class="btn" href="${TG}">Написать в Telegram</a><button popovertarget="menu" popovertargetaction="hide">Закрыть</button></div>`;

const badge = `<div class="zone">
  <svg class="strap" aria-hidden="true"><path class="s1"/><path class="s2" id="sp"/><text dy="4"><textPath href="#sp" startOffset="6%">_Damason_ &#160; _Damason_ &#160; _Damason_ &#160; _Damason_</textPath></text></svg>
  <div class="pass"><div class="pass-in">
    <div class="face front"><i class="slot"></i><div class="photo"></div><div class="who"><b>_Damason_</b><span>Разработка и визуалы</span></div><button data-flip>Контакты</button></div>
    <div class="face back"><i class="slot"></i><h2>Контакты</h2>
      <a href="${TG}"><small>Telegram</small>@DaMaS0N</a><a href="https://t.me/CursedVisualsBot"><small>Бот с модом</small>@CursedVisualsBot</a>
      <div class="qr"><svg viewBox="0 0 25 25" role="img" aria-label="QR-код: Telegram @DaMaS0N"><path stroke="currentColor" d="${qr}"/></svg><span>Наведи камеру, откроется Telegram</span></div>
      <button data-flip>Назад</button></div>
  </div></div>
  <p class="hint">Потяни пропуск или нажми, чтобы перевернуть</p>
</div>`;

const walk = `<div class="walk"><div class="track"><i></i></div><button class="hero-chibi" aria-label="Чиби: нажми, чтобы подпрыгнул"><span class="say" aria-hidden="true"></span></button></div>
<script type="module" src="/src/main.js"></script>`;

export const shell = (html, file) => html.replace('<!--head-->', () => head).replace('<!--top-->', () => top(file)).replace('<!--badge-->', () => badge).replace('<!--walk-->', () => walk);
