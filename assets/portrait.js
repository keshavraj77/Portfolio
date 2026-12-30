// The three renderers sample the same portrait. Cache the full field and only
// animate the small patch under the pointer, leaving the page idle at rest.
(() => {
  const figure = document.querySelector('.portrait');
  const image = figure.querySelector('img');
  const canvas = figure.querySelector('canvas');
  const controls = figure.querySelector('.render-modes');
  const W = 760,
    H = 654;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('canvas');
  const art = layer.getContext('2d');
  // Use the same composition and the photo's own alpha channel in all three modes.
  const drawPortrait = () => art.drawImage(image, 0, 23, 710, 710);
  const scale = 2;
  layer.width = canvas.width = W * scale;
  layer.height = canvas.height = H * scale;
  ctx.scale(scale, scale);
  art.scale(scale, scale);
  let pixels,
    mode = 'dots';
  const clamp = (n) => Math.max(0, Math.min(1, n));
  function sample() {
    art.save();
    art.setTransform(1, 0, 0, 1, 0, 0);
    drawPortrait();
    art.restore();
    try {
      pixels = art.getImageData(0, 0, W, H).data;
    } catch {
      // Browsers may disallow reading even a sibling photo on a file: URL.
      mode = 'photo';
      controls.querySelectorAll('button').forEach((b) => (b.disabled = true));
    }
    paint();
    if (pixels) controls.hidden = false;
    figure.classList.add('ready');
  }

  function paint() {
    const light = document.documentElement.dataset.theme === 'light';
    art.clearRect(0, 0, W, H);
    art.save();
    if (mode === 'photo') {
      drawPortrait();
    } else {
      let seed = 24;
      const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      const ascii = mode === 'ascii';
      const step = ascii ? 5 : 2.45;
      // Keep the eyes and expression legible, even at small screen sizes.
      if (!ascii) {
        art.save();
        art.filter = 'grayscale(1) contrast(1.12)';
        drawPortrait();
        art.filter = 'none';
        art.globalCompositeOperation = 'destination-in';
        const mask = art.createRadialGradient(300, 275, 90, 300, 275, 225);
        mask.addColorStop(0, 'rgba(0,0,0,.9)');
        mask.addColorStop(0.58, 'rgba(0,0,0,.55)');
        mask.addColorStop(1, 'transparent');
        art.fillStyle = mask;
        art.fillRect(0, 0, W, H);
        art.restore();
      }
      const chars = '.,:~=+*|/x%#8@';
      art.font = 'bold 8px monospace';
      art.textAlign = 'center';
      art.textBaseline = 'middle';

      // Luminance controls the area of each dot. Warm highlights break into
      // individual sparks towards the trailing edge of the silhouette.
      for (let y = 0; y < H; y += ascii ? 6.7 : step) {
        for (let x = ascii ? 0 : ((Math.round(y / step) % 2) * step) / 2; x < W; x += step) {
          const i = (Math.floor(y) * W + Math.floor(x)) * 4;
          if (!pixels[i + 3]) continue;
          const lum = (pixels[i] * 0.4 + pixels[i + 1] * 0.5 + pixels[i + 2] * 0.1) / 255;
          const edge = clamp((x - 372 - Math.max(y - 390, 0) * 0.28) / 155);
          const scatter = edge ** 2 * rand() ** 4;
          const u = x + scatter * (50 + 245 * rand()) + (rand() - 0.5) * (0.85 + edge);
          const v = y + scatter * (rand() - 0.55) * 235 + (rand() - 0.5) * (0.85 + edge);
          const hair =
            clamp((0.37 - lum) * 4) *
            (1 - clamp((y - 375) / 40)) *
            Math.max(clamp((220 - y) / 65), clamp((x - 360) / 60));
          const glow = Math.max(0, 1 - lum * 3);
          const fabric = clamp((y - 375) / 90) * clamp((0.35 - lum) * 4);
          const intensity = clamp(
            light ? (1 - lum) * 0.9 + 0.14 : lum * 1.25 - 0.12 + rand() * 0.12 + hair * 0.38 + fabric * 0.39,
          );
          const heat = clamp((x - 311) / 220 + (y - 280) / 620 + rand() * 0.37);
          const orange = heat > 0.65 || scatter > 0.04 || rand() < 0.012;
          art.globalAlpha = (pixels[i + 3] / 255) * clamp(intensity * 1.3 - 0.04) * (1 - scatter * 0.75);
          if (orange) art.fillStyle = rand() < 0.25 ? '#ffad62' : light ? '#ba4006' : '#ff6925';
          else art.fillStyle = light ? '#161310' : glow > 0.45 ? '#ffa476' : '#fff4df';
          if (ascii) {
            art.fillText(chars[Math.floor(intensity * (chars.length - 1))], u, v);
          } else {
            const radius = (0.46 + 0.77 * intensity) * (0.89 + 0.22 * rand());
            art.beginPath();
            art.arc(u, v, radius, 0, Math.PI * 2);
            art.fill();
          }
        }
      }
      for (let k = 0; k < 5700; k++) {
        const a = rand() * Math.PI * 2;
        const r = 0.55 + rand() * 0.65;
        const x = 379 + Math.sin(a) * 315 * r;
        const y = 325 + Math.cos(a) * 283 * r;
        if (x < 380 && rand() < 0.9) continue;
        const s = 0.5 + 2.6 * rand() ** 5;
        art.fillStyle = rand() > 0.15 ? '#ff752f' : '#ffd8a6';
        art.globalAlpha = rand() ** 2 * 0.88;
        art.fillRect(x, y, s, s);
      }
    }
    art.restore();
    art.globalCompositeOperation = 'destination-in';
    const fade = art.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(0.1, 'black');
    fade.addColorStop(0.65, 'black');
    fade.addColorStop(0.79, 'rgba(0,0,0,.46)');
    fade.addColorStop(0.96, 'transparent');
    art.fillStyle = fade;
    art.fillRect(0, 0, W, H);
    const edges = art.createLinearGradient(0, 0, W, 0);
    edges.addColorStop(0.08, 'transparent');
    edges.addColorStop(0.25, 'black');
    edges.addColorStop(0.78, 'black');
    edges.addColorStop(1, 'transparent');
    art.fillStyle = edges;
    art.fillRect(0, 0, W, H);
    art.globalCompositeOperation = 'source-over';
    redraw();
  }

  function redraw() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(layer, 0, 0, W, H);
  }
  controls.addEventListener('click', (e) => {
    const next = e.target.closest('button');
    if (!next) return;
    mode = next.dataset.view;
    controls.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === next));
    paint();
  });

  let frame,
    x = 0,
    y = 0,
    power = 0;
  function ripple() {
    redraw();
    const radius = 70;
    for (let row = -radius; row < radius; row += 4) {
      const half = Math.sqrt(radius * radius - row * row);
      const shift = Math.sin(row * 0.19 + power * 6) * power * half * 0.22;
      ctx.clearRect(x - half, y + row, half * 2, 4);
      ctx.drawImage(
        layer,
        (x - half) * scale,
        (y + row) * scale,
        half * 2 * scale,
        4 * scale,
        x - half + shift,
        y + row,
        half * 2,
        4,
      );
    }
    power *= 0.9;
    if (power > 0.02) frame = requestAnimationFrame(ripple);
    else {
      frame = null;
      redraw();
    }
  }
  canvas.addEventListener('pointermove', (event) => {
    if (mode === 'photo' || reduced.matches) return;
    const rect = canvas.getBoundingClientRect();
    const fit = Math.min(rect.width / W, rect.height / H);
    x = W / 2 + (event.clientX - rect.left - rect.width / 2) / fit;
    y = H / 2 + (event.clientY - rect.top - rect.height / 2) / fit;
    power = 1;
    if (!frame) frame = requestAnimationFrame(ripple);
  });
  new MutationObserver(() => {
    if (pixels) paint();
  }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  if (image.complete && image.naturalWidth) sample();
  else image.addEventListener('load', sample, { once: true });
})();
