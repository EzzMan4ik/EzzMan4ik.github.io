// Пропуск на ленте: точка на верёвке, угол и переворот на пружинах. В покое расчёт засыпает.
export class Badge {
  constructor(zone, still) {
    this.z = zone; this.still = still; this.card = zone.querySelector('.pass'); this.inner = zone.querySelector('.pass-in');
    this.paths = zone.querySelectorAll('.strap path'); this.faces = [zone.querySelector('.front'), zone.querySelector('.back')]; this.sheens = this.faces.map((f) => f.appendChild(Object.assign(document.createElement('i'), { className: 'sheen' }))); this.btns = zone.querySelectorAll('[data-flip]');
    this.flip = 0; this.fv = 0; this.side = 0; this.a = 0; this.av = 0; this.awake = true;
    this.measure(); this.x = this.ax + (still ? 0 : Math.min(150, this.z.clientWidth * 0.16)); this.y = this.ay + (still ? this.L : this.L * 0.45); this.vx = this.vy = 0;
    addEventListener('resize', () => { this.measure(); this.awake = true; });
    this.btns.forEach((b) => b.addEventListener('click', () => { this.turn(); this.btns[this.side].focus({ preventScroll: true }); }));
    this.card.addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; this.d = { id: e.pointerId, px: e.clientX, py: e.clientY, ox: this.x - e.clientX, oy: this.y - e.clientY, moved: 0 }; this.card.setPointerCapture(e.pointerId); this.awake = true; });
    this.card.addEventListener('pointermove', (e) => { const d = this.d; if (!d) return; d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.px, e.clientY - d.py)); d.tx = e.clientX + d.ox; d.ty = e.clientY + d.oy; });
    const up = () => { this.dragged = (this.d?.moved ?? 0) >= 7; this.d = null; };
    // Переворот по click, а не по pointerup: иначе то же касание нажмёт ссылку на открывшейся стороне
    this.card.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; if (this.dragged) { this.dragged = false; return; } this.turn(); this.vx += 160 * (this.side ? 1 : -1); });
    this.card.addEventListener('pointerup', up); this.card.addEventListener('pointercancel', up);
    this.sync(); if (still) { this.a = 0; this.draw(); }
  }
  measure() { this.ax = this.z.clientWidth / 2; this.ay = -30; this.L = parseFloat(getComputedStyle(this.z).getPropertyValue('--rope')) + 30; if (this.still) { this.x = this.ax; this.y = this.ay + this.L; } }
  turn() { this.side ^= 1; this.awake = true; this.sync(); if (this.still) { this.flip = this.side * 180; this.draw(); } }
  sync() { this.faces.forEach((f, i) => { f.inert = i !== this.side; }); this.z.classList.toggle('is-back', !!this.side); }
  tick(dt) {
    if (!this.awake || this.still || !(dt > 0)) return;
    for (let left = Math.min(dt, 0.05); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), d = this.d;
      if (d && d.tx !== undefined && d.moved > 6) {
        let dx = d.tx - this.ax, dy = Math.max(40, d.ty - this.ay); const r = Math.hypot(dx, dy), m = this.L * 1.28; if (r > m) { dx *= m / r; dy *= m / r; }
        this.vx = (this.ax + dx - this.x) * 22; this.vy = (this.ay + dy - this.y) * 22;
      } else {
        const dx = this.x - this.ax, dy = this.y - this.ay, r = Math.hypot(dx, dy) || 1, s = r - this.L; let fx = -this.vx * 1.7, fy = 2400 - this.vy * 1.7;
        if (s > 0) { const vr = (this.vx * dx + this.vy * dy) / r, f = -s * 420 - vr * 22; fx += (f * dx) / r; fy += (f * dy) / r; }
        this.vx += fx * h; this.vy += fy * h;
      }
      this.x += this.vx * h; this.y += this.vy * h;
      const at = Math.max(-50, Math.min(50, (-Math.atan2(this.x - this.ax, Math.max(60, this.y - this.ay)) * 180) / Math.PI + this.vx * 0.012));
      this.av += ((at - this.a) * 95 - this.av * 9) * h; this.a += this.av * h;
      this.fv += ((this.side * 180 - this.flip) * 75 - this.fv * 11.5) * h; this.flip += this.fv * h;
    }
    this.draw();
    if (!this.d && Math.abs(this.vx) + Math.abs(this.vy) < 3 && Math.abs(this.av) < 0.4 && Math.abs(this.fv) < 0.6 && Math.abs(this.a) < 0.3) this.awake = false;
  }
  draw() {
    const { x, y, ax, ay } = this, r = Math.hypot(x - ax, y - ay), slack = Math.max(0, this.L - r) * 0.8;
    this.card.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translateX(-50%) rotate(${this.a.toFixed(2)}deg)`;
    this.inner.style.transform = `rotateY(${this.flip.toFixed(1)}deg)`;
    const sheen = `translateX(${(this.a * 3.4 + Math.sin((this.flip * Math.PI) / 180) * 80 - 45).toFixed(0)}%)`; this.sheens.forEach((e) => { e.style.transform = sheen; });
    const p = `M${ax} ${ay} Q${((ax + x) / 2 - slack * 0.7).toFixed(1)} ${((ay + y) / 2 + slack * 0.6).toFixed(1)} ${x.toFixed(1)} ${(y + 6).toFixed(1)}`;
    if (p !== this.d0) { this.d0 = p; this.paths.forEach((e) => e.setAttribute('d', p)); } // лента перерисовывается дорого, даже если линия та же
  }
}
