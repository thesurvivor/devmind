using Shop;

namespace Shop.Tests;

public class CartTests
{
    [Fact]
    public void Total_AddsUpTheLines() =>
        Assert.Equal(25m, Cart.Total([(10m, 2), (5m, 1)]));
}
