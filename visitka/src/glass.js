// Преломление по краю верхнего меню. Работает в Chrome и Edge на компьютере, в остальных браузерах остаётся обычное матовое стекло
export function glass(bar) {
  if (!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium') || matchMedia('(pointer: coarse)').matches) return;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; svg.setAttribute('aria-hidden', 'true'); document.body.append(svg);
  const fit = () => {
    const w = bar.offsetWidth, h = bar.offsetHeight, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), im = x.createImageData(w, h), r = 16, rim = 15;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { // красный и зелёный каналы: куда сдвинуть фон у кромки
      const px = i - w / 2 + 0.5, py = j - h / 2 + 0.5, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r, d = Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
      const k = Math.max(0, 1 + d / rim) ** 2, nx = qx > 0 && qy > 0 ? qx / Math.hypot(qx, qy) : qx > qy ? 1 : 0, ny = qx > 0 && qy > 0 ? qy / Math.hypot(qx, qy) : qx > qy ? 0 : 1, o = (j * w + i) * 4;
      im.data[o] = 128 - Math.sign(px) * nx * k * 127; im.data[o + 1] = 128 - Math.sign(py) * ny * k * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    svg.innerHTML = `<filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feDisplacementMap in="b" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    bar.style.backdropFilter = 'url(#lens) saturate(1.5)';
  };
  document.fonts.ready.then(fit); addEventListener('resize', fit);
}
