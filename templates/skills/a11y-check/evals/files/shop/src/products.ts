export type Product = { id: string; name: string; price: number; image: string; description: string };

const image = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180"><rect width="240" height="180" fill="${color}"/></svg>`)}`;

export const products: Product[] = [
  { id: "defter", name: "Çizgili defter", price: 89.9, image: image("#7aa7c7"), description: "A5, 96 yaprak, dikişli." },
  { id: "kalem", name: "Dolma kalem", price: 449, image: image("#c79a7a"), description: "İnce uç, çelik gövde." },
  { id: "silgi", name: "Beyaz silgi", price: 19.5, image: image("#a3b899"), description: "Kâğıdı yıpratmaz." },
];
