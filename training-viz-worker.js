/* This worker draws only. It never trains, edits, or reads model weights. */
let ctx, width, height, maxIterations, started, timer, doneAt, reducedMotion;
let latest = { iterations: 0, error: null };
const points = [];
function label(text, x, y, color = '#83b39a', size = 17) {
  ctx.fillStyle = color; ctx.font = `${size}px monospace`; ctx.fillText(text, x, y);
}
function draw() {
  const elapsed = ((doneAt || performance.now()) - started) / 1000;
  const t = reducedMotion ? 0 : elapsed;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#030c08'; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#203b2c'; ctx.lineWidth = 1;
  for (let x = 30; x < width; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height - 90); ctx.stroke(); }
  for (let y = 30; y < height - 90; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  const nodes = Array.from({ length: 42 }, (_, i) => ({
    x: 65 + (i % 7) * 157 + Math.sin(t * .35 + i * 1.7) * 24,
    y: 80 + Math.floor(i / 7) * 51 + Math.cos(t * .45 + i * 2.4) * 20
  }));
  nodes.forEach((a, i) => {
    nodes.slice(i + 1).forEach(b => {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 200) { ctx.strokeStyle = `rgba(94,235,174,${(1 - d / 200) * .28})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    });
    ctx.shadowColor = '#7bffb5'; ctx.shadowBlur = 12;
    ctx.fillStyle = `rgba(163,255,209,${.35 + (Math.sin(t * 1.6 + i) + 1) * .28})`;
    ctx.beginPath(); ctx.arc(a.x, a.y, 2 + (Math.sin(t + i) + 1), 0, Math.PI * 2); ctx.fill();
  });
  ctx.shadowBlur = 0;
  label('NEURAL MOTION / ERROR TRACE', 28, 38, '#7ea995', 15);
  const seconds = Math.floor(elapsed);
  label(`ELAPSED ${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`, width - 260, 38, '#c2ffdb', 18);
  // Plot genuine callback measurements; no simulated training progress.
  if (points.length) {
    const minLog = Math.min(...points.map(p => Math.log10(Math.max(p.error, 1e-10))));
    const maxLog = Math.max(minLog + .5, ...points.map(p => Math.log10(Math.max(p.error, 1e-10))));
    ctx.strokeStyle = '#73ff9e'; ctx.lineWidth = 3; ctx.shadowColor = '#55ff99'; ctx.shadowBlur = 13; ctx.beginPath();
    points.forEach((p, i) => {
      const x = 30 + (p.iterations / Math.max(latest.iterations, 1)) * (width - 60);
      const y = 90 + (1 - (Math.log10(Math.max(p.error, 1e-10)) - minLog) / (maxLog - minLog)) * 260;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke(); ctx.shadowBlur = 0;
  } else label('Waiting for first training measurement…', 30, 390, '#5c846d', 16);
  ctx.fillStyle = '#06150d'; ctx.fillRect(0, height - 87, width, 87);
  label('ITERATIONS', 28, height - 54, '#7ea995', 14);
  label(`${latest.iterations.toLocaleString()} / ${maxIterations.toLocaleString()}`, 28, height - 22, '#d7ffe6', 24);
  label('CURRENT ERROR', width - 300, height - 54, '#7ea995', 14);
  label(latest.error === null ? '—' : latest.error.toFixed(8), width - 300, height - 22, '#8dffbb', 26);
}
self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    ctx = data.canvas.getContext('2d'); width = data.canvas.width; height = data.canvas.height;
    maxIterations = data.iterations; reducedMotion = data.reducedMotion; started = performance.now();
    draw(); timer = setInterval(draw, reducedMotion ? 250 : 40);
  } else if (data.type === 'stats') {
    if (Number.isFinite(data.error) && Number.isFinite(data.iterations)) {
      latest = { iterations: data.iterations, error: data.error }; points.push(latest);
      if (points.length > 600) points.splice(1, 1);
    }
    if (ctx) draw();
  } else if (data.type === 'done') {
    doneAt = performance.now(); clearInterval(timer); if (ctx) draw();
  }
};
