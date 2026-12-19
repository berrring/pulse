import { TOPO_EDGES } from './sim.js';

const COLOR = { ok: '#22C55E', warn: '#EAB308', err: '#EF4444' };

export function drawTopology(canvas, sim, t) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const byId = new Map(sim.nodes.map((n) => [n.id, n]));

  // Subtle dot grid
  ctx.fillStyle = '#1E222B';
  for (let gx = 20; gx < w; gx += 28) for (let gy = 20; gy < h; gy += 28) ctx.fillRect(gx, gy, 1.5, 1.5);

  // Edges & animated packets
  for (const [u, v] of TOPO_EDGES) {
    const a = byId.get(u), b = byId.get(v);
    if (!a || !b) continue;
    const edgeColor = COLOR[b.status];
    ctx.strokeStyle = '#2B313E'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();

    const speed = Math.max(0.25, Math.min(1.4, b.rps / 5000));
    for (let k = 0; k < 3; k++) {
      const p = (t * speed * 0.45 + k / 3) % 1;
      const px = a.x + (b.x - a.x) * p;
      const py = a.y + (b.y - a.y) * p;
      ctx.fillStyle = edgeColor;
      ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Nodes
  for (const n of sim.nodes) {
    const nw = 116, nh = 62;
    const x = n.x - nw / 2, y = n.y - nh / 2;
    ctx.fillStyle = '#171A21';
    ctx.strokeStyle = COLOR[n.status];
    ctx.lineWidth = n.status === 'err' ? 2.2 : 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, nw, nh, 8); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#E5E7EB'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(n.label, n.x, n.y - 11);

    ctx.fillStyle = '#8B93A3'; ctx.font = '10px monospace';
    ctx.fillText(`${n.rps.toLocaleString()} rps`, n.x, n.y + 4);

    // Utilization bar
    const bw = nw - 18;
    ctx.fillStyle = '#0F1115'; ctx.fillRect(n.x - bw / 2, n.y + 13, bw, 6);
    ctx.fillStyle = COLOR[n.status];
    ctx.fillRect(n.x - bw / 2, n.y + 13, bw * Math.min(1, n.util), 6);
  }
}

export function drawLatency(canvas, history) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (history.length < 2) return;

  const maxV = Math.max(120, ...history.map((x) => x.p99)) * 1.15;
  const line = (key, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
    history.forEach((pt, i) => {
      const x = (i / (history.length - 1)) * (w - 16) + 8;
      const y = h - 14 - (pt[key] / maxV) * (h - 26);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  line('p99', '#EF4444');
  line('p50', '#38BDF8');

  ctx.fillStyle = '#8B93A3'; ctx.font = '10px monospace';
  ctx.fillText(`MAX ${Math.round(maxV)}ms`, 8, 13);
}
