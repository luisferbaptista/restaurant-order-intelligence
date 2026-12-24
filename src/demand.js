const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const top = (counts, n) =>
  counts
    .map((count, i) => [i, count])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([i]) => i);

/**
 * When orders arrive and how much they are worth. It describes the past; it is not a forecast.
 * `utcOffset` is the restaurant's offset in hours (Venezuela is -4).
 */
export function demandSummary(orders, { utcOffset = -4 } = {}) {
  const byHour = new Array(24).fill(0);
  const byDay = new Array(7).fill(0);
  let revenue = 0;
  let valid = 0;
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const local = new Date(Date.parse(order.createdAt) + utcOffset * 3_600_000);
    byHour[local.getUTCHours()]++;
    byDay[local.getUTCDay()]++;
    revenue += order.total;
    valid++;
  }
  return {
    orders: valid,
    cancellationRate: orders.length ? Number(((orders.length - valid) / orders.length).toFixed(4)) : 0,
    revenue: Number(revenue.toFixed(2)),
    averageTicket: valid ? Number((revenue / valid).toFixed(2)) : 0,
    peakHours: top(byHour, 3),
    peakDays: top(byDay, 2).map((i) => DAYS[i]),
    byHour,
  };
}
