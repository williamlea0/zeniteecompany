// Perspectiva de um túnel de pontos. O avanço depende da rolagem e do tempo ativo.
function criarTunel(canvas, touch = false) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return () => {};
  const tau = Math.PI * 2;
  let width, height, cols, rows, ring;
  const arcs = new Float32Array(96 * 2);
  function resize() {
    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    // O limite afeta só o fundo de luz, nunca o calendário ou os textos.
    const dpr = Math.min(window.devicePixelRatio, touch ? Math.min(1.25,Math.sqrt(430000/(w*h))) : 1.4);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = touch ? 70 : 134;
    rows = touch ? 32 : 51;
    // Memoriza os ângulos fixos do anel e seus dois harmônicos.
    ring = Array.from({length:cols},(_,i) => {
      const a = i*tau/cols;
      return [Math.cos(a), Math.sin(a), Math.cos(a*4), Math.sin(a*4), Math.cos(a*6), Math.sin(a*6)];
    });
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // Pontos distantes ficam menores e mais próximos entre si.
  function draw(t, pct, mouse) {
    if (!width || !height) return;
    const mobile = width < 761 && height > width;
    const x = width * ((mobile ? .5 : .72) + mouse * .026);
    const y = height * (mobile ? .68 : .51) + Math.sin(t * .6) * 30;
    const speed = pct * 1.35 + t * .026;
    const size = Math.min(width, height) * (mobile ? .22 : .17);
    ctx.clearRect(0, 0, width, height);
    if (!touch) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 4.5);
      glow.addColorStop(0, '#4dbdff99');
      glow.addColorStop(.5, '#0043ff28');
      glow.addColorStop(1, '#0000');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < rows; i++) {
      const z = ((i / rows - speed) % 1 + 1) % 1;
      const r = size / (.088 + z);
      const twist = z * 1.8 + t * .16 + pct * 1.6;
      const drift = r * .18 * Math.cos(z * 8 - t);
      const dot = Math.max(touch ? 1.2 : .7, Math.min(3, r * (touch ? .006 : .004)));
      ctx.fillStyle = i % 3 === 0 ? '#7be6ff' : '#3f74ff';
      ctx.globalAlpha = Math.min(1, z * 12, (1 - z) * 7) * (.39 + .18 * Math.sin(z * 20 - t));
      const a4 = 4*twist + z*8 + t*.5, a6 = 6*twist - t;
      const c = Math.cos(twist), s = Math.sin(twist);
      const c4 = Math.cos(a4)*.11, s4 = Math.sin(a4)*.11;
      const c6 = Math.cos(a6)*.05, s6 = Math.sin(a6)*.05;
      ctx.beginPath();
      for (let j = 0; j < cols; j++) {
        const v = ring[j];
        const rr = r * (1 + v[2]*s4 + v[3]*c4 + v[4]*s6 + v[5]*c6);
        const px = x + drift + (v[0]*c - v[1]*s)*rr;
        const py = y + (v[1]*c + v[0]*s)*rr*.74;
        if (px>=-dot && py>=-dot && px<width && py<height) ctx.rect(px,py,dot,dot);
      }
      ctx.fill();
    }
    // Os nove filamentos são rotações da mesma curva.
    for (let k = 0; k < 96; k++) {
      const r = size * (1 + k * .11);
      const angle = 1.8 * size / r + .1 * Math.sin(k * .09 + t);
      arcs[2*k] = r * Math.cos(angle);
      arcs[2*k+1] = r * Math.sin(angle);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * tau / 9 + t * .11 + pct;
      ctx.strokeStyle = i % 2 ? '#296cff' : '#82dfff';
      ctx.globalAlpha = .14 + .07 * Math.sin(t + i);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const c = Math.cos(a), s = Math.sin(a);
      for (let k = 0; k < arcs.length; k+=2) {
        ctx.lineTo(x + c*arcs[k] - s*arcs[k+1], y + (s*arcs[k] + c*arcs[k+1])*.76);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  draw.dispose = () => {
    observer.disconnect();
    canvas.width = canvas.height = 0;
  };
  return draw;
}
