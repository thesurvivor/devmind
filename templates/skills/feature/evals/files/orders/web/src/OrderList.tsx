import { useEffect, useState } from "react";

export type Order = {
  id: number;
  customer: string;
  total: number;
  status: "Preparing" | "Shipped" | "Delivered";
};

const statusText: Record<Order["status"], string> = {
  Preparing: "Hazırlanıyor",
  Shipped: "Kargoda",
  Delivered: "Teslim edildi",
};
const price = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export function OrderList() {
  const [orders, setOrders] = useState<Order[]>();

  useEffect(() => {
    fetch("/api/orders")
      .then((response) => response.json())
      .then(setOrders);
  }, []);

  if (!orders) return <p>Yükleniyor…</p>;
  return (
    <ul className="orders">
      {orders.map((order) => (
        <li key={order.id}>
          <h2>
            #{order.id} {order.customer}
          </h2>
          <p>
            {price.format(order.total)} · {statusText[order.status]}
          </p>
        </li>
      ))}
    </ul>
  );
}
