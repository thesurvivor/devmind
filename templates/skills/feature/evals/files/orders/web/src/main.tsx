import { createRoot } from "react-dom/client";
import { OrderList } from "./OrderList";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <main>
    <h1>Siparişler</h1>
    <OrderList />
  </main>,
);
