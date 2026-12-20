import { drawLatency, drawTopology } from './render.js';
import { computeSystem } from './sim.js';

const state = { rps: 3200, replicas: 2, hitRate: 82, stampede: false, slowDb: false, circuitBreaker: false };
const history = [];

const bindRange = (id, key, fmt) => {
  const inp = document.getElementById(id);
  const lbl = document.getElementById(key === 'rps' ? 'rpsVal' : key === 'replicas' ? 'repVal' : 'hitVal');
  inp.oninput = () => { state[key] = Number(inp.value); lbl.textContent = fmt(state[key]); };
};
bindRange('rps', 'rps', (v) => `${v.toLocaleString()} RPS`);
bindRange('replicas', 'replicas', (v) => `${v}×`);
bindRange('hitRate', 'hitRate', (v) => `${v}%`);

const toggleFault = (id, key, cls = 'active') => {
  const b = document.getElementById(id);
  b.onclick = () => { state[key] = !state[key]; b.classList.toggle(cls, state[key]); };
};
toggleFault('faultStampede', 'stampede');
toggleFault('faultDb', 'slowDb');
toggleFault('faultCb', 'circuitBreaker', 'ok-active');

document.getElementById('spikeBtn').onclick = () => {
  state.rps = 14000;
  document.getElementById('rps').value = '14000';
  document.getElementById('rpsVal').textContent = '14,000 RPS';
};

function updateMetrics(sim) {
  document.getElementById('kpiBar').innerHTML = [
    ['P50 LATENCY', `${sim.p50} ms`, sim.p50 > 180 ? '#EF4444' : '#38BDF8'],
    ['P99 LATENCY', `${sim.p99} ms`, sim.p99 > 400 ? '#EF4444' : '#EAB308'],
    ['ERROR RATE', `${sim.errorRate.toFixed(1)}%`, sim.errorRate > 2 ? '#EF4444' : '#22C55E'],
    ['EFFECTIVE CACHE HIT', `${sim.effectiveHit}%`, sim.effectiveHit < 40 ? '#EF4444' : '#22C55E'],
  ].map(([l, v, c]) => `<div class="kpi"><div class="kpi-l">${l}</div><div class="kpi-v" style="color:${c}">${v}</div></div>`).join('');

  const pill = document.getElementById('diagPill');
  const diag = document.getElementById('diagText');
  if (sim.worst.util >= 1.0) {
    pill.textContent = 'DEGRADED'; pill.style.color = '#EF4444';
    diag.textContent = `Bottleneck detected at ${sim.worst.label} (${Math.round(sim.worst.util * 100)}% saturation). Requests are queueing and dropping. Increase replicas, improve cache hit rate, or enable Circuit Breaker.`;
  } else if (sim.worst.util >= 0.78) {
    pill.textContent = 'ELEVATED'; pill.style.color = '#EAB308';
    diag.textContent = `${sim.worst.label} is approaching saturation (${Math.round(sim.worst.util * 100)}%). Tail latency (P99) is rising.`;
  } else {
    pill.textContent = 'HEALTHY'; pill.style.color = '#22C55E';
    diag.textContent = `All services healthy. Highest utilization is ${sim.worst.label} at ${Math.round(sim.worst.util * 100)}%.`;
  }
}

let lastSample = 0;
function loop(ts) {
  const sim = computeSystem(state);
  drawTopology(document.getElementById('topoCanvas'), sim, ts / 1000);
  if (ts - lastSample > 350) {
    lastSample = ts;
    history.push({ p50: sim.p50, p99: sim.p99 });
    if (history.length > 44) history.shift();
    drawLatency(document.getElementById('latCanvas'), history);
    updateMetrics(sim);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
