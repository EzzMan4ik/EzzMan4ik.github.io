// Ролик включается по нажатию, остальные встают на паузу. Файл скачивается только после нажатия
export function reels(box) {
  const all = [...box.querySelectorAll('.reel')];
  const show = () => { let on = false; all.forEach((r) => { const v = r.firstElementChild, p = !v.paused; r.classList.toggle('is-on', p); on ||= p; r.lastElementChild.setAttribute('aria-pressed', p); }); box.classList.toggle('is-playing', on); };
  all.forEach((r) => {
    const v = r.firstElementChild; v.addEventListener('play', show); v.addEventListener('pause', show);
    r.lastElementChild.addEventListener('click', () => { if (!v.paused) return v.pause(); all.forEach((o) => o.firstElementChild.pause()); v.play().catch((e) => console.warn('Ролик не включился:', e.message)); r.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) all.forEach((r) => r.firstElementChild.pause()); }).observe(box);
}
