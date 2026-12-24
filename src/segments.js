import { createRandom } from "./random.js";

const DAY = 86_400_000;
const LABELS = ["VIP", "Frequent", "Occasional", "Low value"];
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const distance = (a, b) => a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0);

/** Recency, frequency and monetary value of each customer. */
export function rfm(orders, now = new Date(Math.max(...orders.map((o) => Date.parse(o.createdAt))))) {
  const customers = new Map();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const time = Date.parse(order.createdAt);
    const c = customers.get(order.customerId) ?? { customerId: order.customerId, last: 0, frequency: 0, monetary: 0 };
    c.last = Math.max(c.last, time);
    c.frequency += 1;
    c.monetary += order.total;
    customers.set(order.customerId, c);
  }
  return [...customers.values()].map(({ last, ...c }) => ({ ...c, recency: Math.floor((now - last) / DAY) }));
}

/** z-score, so that money does not weigh more than days or number of orders. */
function normalize(rows) {
  const columns = rows[0].map((_, i) => rows.map((r) => r[i]));
  const stats = columns.map((values) => {
    const m = mean(values);
    return { m, sd: Math.sqrt(mean(values.map((v) => (v - m) ** 2))) || 1 };
  });
  return rows.map((r) => r.map((v, i) => (v - stats[i].m) / stats[i].sd));
}

/** K-Means with k-means++ start. The same seed gives the same clusters. */
export function kMeans(points, k, { seed = 1, maxIterations = 100 } = {}) {
  const random = createRandom(seed);
  const centroids = [points[Math.floor(random() * points.length)]];
  while (centroids.length < k) {
    const weights = points.map((p) => Math.min(...centroids.map((c) => distance(p, c))));
    let target = random() * weights.reduce((a, b) => a + b, 0);
    let index = weights.findIndex((w) => (target -= w) <= 0);
    if (index < 0) index = points.length - 1;
    centroids.push(points[index]);
  }

  let labels = new Array(points.length).fill(-1);
  for (let i = 0; i < maxIterations; i++) {
    const next = points.map((p) => {
      const d = centroids.map((c) => distance(p, c));
      return d.indexOf(Math.min(...d));
    });
    const changed = next.some((label, j) => label !== labels[j]);
    labels = next;
    if (!changed) break;
    for (let c = 0; c < k; c++) {
      const members = points.filter((_, j) => labels[j] === c);
      if (members.length) centroids[c] = members[0].map((_, d) => mean(members.map((m) => m[d])));
    }
  }
  return labels;
}

/** Groups customers by behaviour. Names follow average spend, highest first. */
export function segmentCustomers(orders, { k = 4, seed = 1, now } = {}) {
  const customers = rfm(orders, now);
  if (customers.length < k) return [];
  const labels = kMeans(normalize(customers.map((c) => [c.recency, c.frequency, c.monetary])), k, { seed });

  return Array.from({ length: k }, (_, c) => customers.filter((_, i) => labels[i] === c))
    .filter((members) => members.length)
    .map((members) => ({
      customers: members.length,
      avgRecencyDays: Number(mean(members.map((m) => m.recency)).toFixed(1)),
      avgOrders: Number(mean(members.map((m) => m.frequency)).toFixed(2)),
      avgSpent: Number(mean(members.map((m) => m.monetary)).toFixed(2)),
    }))
    .sort((a, b) => b.avgSpent - a.avgSpent)
    .map((segment, i) => ({ name: LABELS[i] ?? `Segment ${i + 1}`, ...segment }));
}
