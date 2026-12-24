import { createRandom } from "../src/random.js";

export const catalog = [
  { id: "p1", name: "Classic burger", price: 6 },
  { id: "p2", name: "Double burger", price: 8.5 },
  { id: "p3", name: "Chicken burger", price: 7 },
  { id: "p4", name: "Fries", price: 2.5 },
  { id: "p5", name: "Onion rings", price: 3 },
  { id: "p6", name: "Soda", price: 1.5 },
  { id: "p7", name: "Milkshake", price: 4 },
];

/** Made-up orders. No customer, product or amount comes from a real restaurant. */
export function syntheticOrders({ customers = 400, days = 90, seed = 7 } = {}) {
  const random = createRandom(seed);
  const start = Date.UTC(2026, 0, 1);
  const [classic, double, chicken, fries, rings, soda, shake] = catalog;
  const orders = [];
  for (let c = 0; c < customers; c++) {
    const type = random();
    const visits = type < 0.05 ? 10 + Math.floor(random() * 8) : type < 0.3 ? 3 + Math.floor(random() * 3) : 1;
    for (let v = 0; v < visits; v++) {
      const main = [classic, double, chicken][Math.floor(random() * 3)];
      const items = [main];
      if (random() < 0.6) items.push(fries);
      else if (main === double && random() < 0.6) items.push(rings);
      if (random() < (main === classic ? 0.7 : 0.35)) items.push(soda);
      if (random() < (main === chicken ? 0.4 : 0.08)) items.push(shake);
      const hour = 18 + Math.floor((random() + random()) * 3); // evening peak, Venezuela time
      orders.push({
        id: `o${orders.length + 1}`,
        customerId: `c${c + 1}`,
        createdAt: new Date(start + Math.floor(random() * days) * 86_400_000 + (hour + 4) * 3_600_000).toISOString(),
        status: random() < 0.04 ? "cancelled" : "delivered",
        items: items.map((i) => i.name),
        total: items.reduce((sum, i) => sum + i.price, 0),
      });
    }
  }
  return orders;
}
