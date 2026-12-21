using System.Text.Json;
using Pulse.Api;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();

app.MapGet("/api/health", () => Results.Ok(new { service = "pulse-csharp-aspnet", status = "ok" }));

app.MapPost("/api/simulate", (LoadRequest req) => Results.Ok(SimulationEngine.Evaluate(req)));

app.MapGet("/api/stream", async (HttpContext ctx, int rps = 3200, int replicas = 2) =>
{
    ctx.Response.Headers.ContentType = "text/event-stream";
    for (var i = 0; i < 10 && !ctx.RequestAborted.IsCancellationRequested; i++)
    {
        var jitter = Random.Shared.Next(-250, 250);
        var result = SimulationEngine.Evaluate(new LoadRequest(Math.Max(200, rps + jitter), replicas));
        await ctx.Response.WriteAsync($"data: {JsonSerializer.Serialize(result)}\n\n", ctx.RequestAborted);
        await ctx.Response.Body.FlushAsync(ctx.RequestAborted);
        await Task.Delay(500, ctx.RequestAborted);
    }
});

app.Run("http://0.0.0.0:8085");
