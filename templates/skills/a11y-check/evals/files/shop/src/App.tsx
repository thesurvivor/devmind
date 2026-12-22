import { useState } from "react";
import { ProductList } from "./ProductList";
import { products } from "./products";

export function App() {
  const [cart] = useState<string[]>([]);
  return (
    <main>
      <h1>Kırtasiye</h1>
      <p>Sepette {cart.length} ürün var.</p>
      <ProductList products={products} />
    </main>
  );
}
