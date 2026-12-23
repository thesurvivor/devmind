namespace Shop;

public static class Cart
{
    public static decimal Total(IEnumerable<(decimal Price, int Quantity)> lines) =>
        lines.Sum(line => line.Price * line.Quantity);
}
