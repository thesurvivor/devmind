using System.Collections.Concurrent;

namespace Orders;

public enum OrderStatus { Preparing, Shipped, Delivered }

public record Order(int Id, string Customer, decimal Total, OrderStatus Status);

public class OrderStore
{
    private readonly ConcurrentDictionary<int, Order> _orders = new(new Order[]
    {
        new(1, "Ayşe Yılmaz", 240m, OrderStatus.Preparing),
        new(2, "Mehmet Demir", 89.90m, OrderStatus.Shipped),
        new(3, "Zeynep Kaya", 512.50m, OrderStatus.Delivered),
    }.ToDictionary(o => o.Id));

    public IEnumerable<Order> All() => _orders.Values.OrderBy(o => o.Id);

    public Order? Find(int id) => _orders.GetValueOrDefault(id);
}
