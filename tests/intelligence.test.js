import assert from "node:assert/strict";
import { test } from "node:test";
import { associationRules, demandSummary, kMeans, recommend, rfm, segmentCustomers } from "../src/index.js";
import { syntheticOrders } from "../scripts/synthetic-orders.js";

test("computes support, confidence and lift", () => {
  const rules = associationRules([["A", "B"], ["A", "B"], ["A"], ["C"]], { minSupport: 0, minConfidence: 0 });
  assert.deepEqual(rules.find((r) => r.ifOrdered === "A"), {
    ifOrdered: "A", recommend: "B", support: 0.5, confidence: 0.6667, lift: 1.333,
  });
  assert.equal(rules.find((r) => r.ifOrdered === "B").confidence, 1);
});

test("a repeated product counts once per order", () => {
  const [rule] = associationRules([["A", "A", "B"]], { minConfidence: 0 });
  assert.equal(rule.support, 1);
});

test("does not recommend what is in the cart or what sells less together", () => {
  const rules = [
    { ifOrdered: "A", recommend: "B", confidence: 0.9, lift: 1.5 },
    { ifOrdered: "A", recommend: "C", confidence: 0.8, lift: 0.9 },
    { ifOrdered: "A", recommend: "D", confidence: 0.5, lift: 1.2 },
  ];
  assert.deepEqual(recommend(rules, ["A", "B"]), ["D"]);
});

test("recency is days since the last order, and cancelled orders do not count", () => {
  const order = (createdAt, total, status = "delivered") => ({ customerId: "x", createdAt, total, status });
  const [customer] = rfm(
    [order("2026-01-01T00:00:00Z", 10), order("2026-01-11T00:00:00Z", 5), order("2026-01-20T00:00:00Z", 99, "cancelled")],
    new Date("2026-01-21T00:00:00Z"),
  );
  assert.deepEqual(customer, { customerId: "x", frequency: 2, monetary: 15, recency: 10 });
});

test("k-means separates clear groups and is reproducible", () => {
  const points = [[0, 0], [0, 1], [1, 0], [50, 50], [50, 51], [51, 50]];
  const labels = kMeans(points, 2, { seed: 3 });
  assert.equal(new Set(labels.slice(0, 3)).size, 1);
  assert.equal(new Set(labels.slice(3)).size, 1);
  assert.notEqual(labels[0], labels[3]);
  assert.deepEqual(kMeans(points, 2, { seed: 3 }), labels);
});

test("every active customer lands in one segment", () => {
  const orders = syntheticOrders();
  const active = new Set(orders.filter((o) => o.status !== "cancelled").map((o) => o.customerId)).size;
  const segments = segmentCustomers(orders);
  assert.equal(segments.reduce((sum, s) => sum + s.customers, 0), active);
  assert.ok(segments[0].avgSpent > segments.at(-1).avgSpent);
  assert.deepEqual(segmentCustomers(orders), segments);
});

test("demand uses the restaurant's local time", () => {
  const summary = demandSummary([{ createdAt: "2026-01-03T01:30:00Z", total: 10, status: "delivered" }]);
  assert.equal(summary.peakHours[0], 21);
  assert.equal(summary.peakDays[0], "Friday");
});

test("empty input does not break", () => {
  assert.deepEqual(associationRules([]), []);
  assert.equal(demandSummary([]).averageTicket, 0);
});
