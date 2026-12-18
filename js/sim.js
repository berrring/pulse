export const TOPO_EDGES = [
  ['client','cdn'], ['cdn','gw'], ['gw','app'], ['app','cache'], ['app','db'], ['app','queue'],
];

export function computeSystem(state) {
  const effectiveHit = state.stampede ? Math.min(state.hitRate, 15) : state.hitRate;
  const cdnRps = state.rps;
  const gwRps = Math.round(cdnRps * 0.72);
  const appRps = gwRps;
  const cacheRps = appRps;
  const dbRps = Math.round(appRps * (1 - effectiveHit / 100));
  const qRps = Math.round(appRps * 0.28);

  const nodes = [
    { id: 'client', label: 'Clients', x: 78, y: 180, rps: cdnRps, cap: 50000, baseMs: 2 },
    { id: 'cdn', label: 'Edge CDN', x: 215, y: 180, rps: cdnRps, cap: 26000, baseMs: 8 },
    { id: 'gw', label: 'API Gateway', x: 365, y: 180, rps: gwRps, cap: 16000, baseMs: 11 },
    { id: 'app', label: `App Fleet (${state.replicas}×)`, x: 525, y: 180, rps: appRps, cap: state.replicas * 3400, baseMs: 18 },
    { id: 'cache', label: 'Redis Cache', x: 710, y: 78, rps: cacheRps, cap: 22000, baseMs: 3 },
    { id: 'db', label: 'Postgres DB', x: 710, y: 180, rps: dbRps, cap: state.slowDb ? 1100 : 2800, baseMs: state.slowDb ? 140 : 24 },
    { id: 'queue', label: 'Async Queue', x: 710, y: 282, rps: qRps, cap: 9500, baseMs: 9 },
  ];

  let worst = nodes[0];
  let totalP50 = 0;
  let errorRate = 0;

  nodes.forEach((n) => {
    n.util = n.rps / n.cap;
    n.queue = n.util > 0.75 ? Math.round((n.util - 0.75) * 400) : 0;
    n.latMs = Math.round(n.baseMs * (1 + Math.pow(Math.min(n.util, 1.8), 2.6)));
    n.status = n.util >= 1.0 ? 'err' : n.util >= 0.78 ? 'warn' : 'ok';
    if (n.util > worst.util) worst = n;
    if (n.id !== 'client') totalP50 += n.latMs;
    if (n.util > 1.0) errorRate = Math.max(errorRate, Math.min(95, (n.util - 0.96) * 65));
  });

  if (state.circuitBreaker && worst.id === 'db' && worst.util > 1.0) {
    errorRate = Math.min(errorRate, 18);
    totalP50 = Math.round(totalP50 * 0.62);
  }

  const p99 = Math.round(totalP50 * (worst.util > 0.9 ? 2.9 : 1.7));
  return { nodes, p50: totalP50, p99, errorRate, worst, effectiveHit };
}
