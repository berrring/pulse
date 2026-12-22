# PULSE — Live Architecture Visualizer

Interactive **backend topology & load simulator** with real-time packet flow, queue saturation, chaos fault injection (*Cache Stampede*, *Slow DB*, *Circuit Breaker*), and live P50/P99 latency sparklines.

**Live Demo:** https://berrring.github.io/pulse/

## Backend (`backend/`) — C# / ASP.NET Core 10 Minimal API
- `GET /api/health`
- `POST /api/simulate` — queueing utilization, P50/P99 latency & bottleneck diagnostics
- `GET /api/stream?rps=3200&replicas=2` — real-time Server-Sent Events (SSE) metrics stream

```bash
cd backend && dotnet run
```
