using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Orders.Tests;

public class OrdersApiTests
{
    private readonly HttpClient _client = new WebApplicationFactory<Program>().CreateClient();

    [Fact]
    public async Task GetOrder_ReturnsTheOrder()
    {
        var json = await _client.GetStringAsync("/api/orders/1");
        Assert.Contains("\"status\":\"Preparing\"", json);
    }

    [Fact]
    public async Task GetOrder_ReturnsNotFoundForAnUnknownId() =>
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/orders/99")).StatusCode);
}
