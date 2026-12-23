import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OrderList } from "./OrderList";

afterEach(() => vi.unstubAllGlobals());

it("lists each order with its status", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json([{ id: 1, customer: "Ayşe Yılmaz", total: 240, status: "Preparing" }]),
  );
  render(<OrderList />);
  expect(await screen.findByRole("heading", { name: "#1 Ayşe Yılmaz" })).toBeTruthy();
  expect(screen.getByText(/Hazırlanıyor/)).toBeTruthy();
});
