namespace Pulse.Api;

public record LoadRequest(
    int Rps = 3200,
    int Replicas = 2,
    int HitRate = 82,
    bool Stampede = false,
    bool SlowDb = false,
    bool CircuitBreaker = false
);

public record NodeMetric(
    string Id,
    string Label,
    int Rps,
    int Capacity,
    double Utilization,
    int LatencyMs,
    string Status
);

public record SimulationResult(
    int P50Ms,
    int P99Ms,
    double ErrorRatePct,
    int EffectiveCacheHit,
    string Bottleneck,
    string Status,
    IReadOnlyList<NodeMetric> Nodes
);

public static class SimulationEngine
{
    public static SimulationResult Evaluate(LoadRequest req)
    {
        var rps = Math.Clamp(req.Rps, 100, 50_000);
        var replicas = Math.Clamp(req.Replicas, 1, 16);
        var effectiveHit = req.Stampede ? Math.Min(req.HitRate, 15) : Math.Clamp(req.HitRate, 0, 99);

        var gwRps = (int)Math.Round(rps * 0.72);
        var dbRps = (int)Math.Round(gwRps * (1.0 - effectiveHit / 100.0));
        var qRps = (int)Math.Round(gwRps * 0.28);

        var defs = new (string Id, string Label, int Load, int Cap, int BaseMs)[]
        {
            ("cdn", "Edge CDN", rps, 26000, 8),
            ("gw", "API Gateway", gwRps, 16000, 11),
            ("app", $"App Fleet ({replicas}x)", gwRps, replicas * 3400, 18),
            ("cache", "Redis Cache", gwRps, 22000, 3),
            ("db", "Postgres DB", dbRps, req.SlowDb ? 1100 : 2800, req.SlowDb ? 140 : 24),
            ("queue", "Async Queue", qRps, 9500, 9),
        };

        var nodes = new List<NodeMetric>(defs.Length);
        double maxUtil = 0;
        var worstId = "app";
        var p50 = 0;
        double errRate = 0;

        foreach (var d in defs)
        {
            var util = (double)d.Load / d.Cap;
            var lat = (int)Math.Round(d.BaseMs * (1.0 + Math.Pow(Math.Min(util, 1.8), 2.6)));
            var status = util >= 1.0 ? "degraded" : util >= 0.78 ? "elevated" : "healthy";
            nodes.Add(new NodeMetric(d.Id, d.Label, d.Load, d.Cap, Math.Round(util, 3), lat, status));
            p50 += lat;
            if (util > maxUtil)
            {
                maxUtil = util;
                worstId = d.Label;
            }
            if (util > 1.0)
            {
                errRate = Math.Max(errRate, Math.Min(95.0, (util - 0.96) * 65.0));
            }
        }

        if (req.CircuitBreaker && worstId == "Postgres DB" && maxUtil > 1.0)
        {
            errRate = Math.Min(errRate, 18.0);
            p50 = (int)Math.Round(p50 * 0.62);
        }

        var p99 = (int)Math.Round(p50 * (maxUtil > 0.9 ? 2.9 : 1.7));
        var overall = maxUtil >= 1.0 ? "degraded" : maxUtil >= 0.78 ? "elevated" : "healthy";
        return new SimulationResult(p50, p99, Math.Round(errRate, 2), effectiveHit, worstId, overall, nodes);
    }
}
