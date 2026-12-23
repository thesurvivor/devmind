using System.Text.Json.Serialization;
using Orders;

var builder = WebApplication.CreateBuilder(args);
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddSingleton<OrderStore>();

var app = builder.Build();

app.MapGet("/api/orders", (OrderStore store) => store.All());
app.MapGet("/api/orders/{id}", (int id, OrderStore store) =>
    store.Find(id) is { } order ? Results.Ok(order) : Results.NotFound());

app.Run();

public partial class Program;
