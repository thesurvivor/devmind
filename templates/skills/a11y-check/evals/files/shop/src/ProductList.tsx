import type { Product } from "./products";

const price = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export function ProductList({ products }: { products: Product[] }) {
  return (
    <ul className="products">
      {products.map((p) => (
        <li key={p.id} className="card">
          <img src={p.image} alt="" />
          <h2>{p.name}</h2>
          <p>{price.format(p.price)}</p>
        </li>
      ))}
    </ul>
  );
}
