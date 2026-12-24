const round = (n, digits) => Number(n.toFixed(digits));

/**
 * Pairwise association rules (Apriori limited to itemsets of size two).
 *
 * @param {string[][]} baskets products of each order
 * @returns rules sorted by confidence, then by lift
 */
export function associationRules(baskets, { minSupport = 0.01, minConfidence = 0.3, limit = 50 } = {}) {
  const total = baskets.length;
  if (total === 0) return [];

  const single = new Map();
  const pairs = new Map(); // first item -> Map(second item -> count)

  for (const basket of baskets) {
    const items = [...new Set(basket)].sort();
    for (const item of items) single.set(item, (single.get(item) ?? 0) + 1);
    for (let i = 0; i < items.length; i++) {
      if (!pairs.has(items[i])) pairs.set(items[i], new Map());
      const row = pairs.get(items[i]);
      for (let j = i + 1; j < items.length; j++) row.set(items[j], (row.get(items[j]) ?? 0) + 1);
    }
  }

  const rules = [];
  const add = (from, to, together) => {
    const confidence = together / single.get(from);
    if (confidence < minConfidence) return;
    rules.push({
      ifOrdered: from,
      recommend: to,
      support: round(together / total, 4),
      confidence: round(confidence, 4),
      lift: round(confidence / (single.get(to) / total), 3),
    });
  };

  for (const [a, row] of pairs) {
    for (const [b, together] of row) {
      if (together / total < minSupport) continue;
      add(a, b, together);
      add(b, a, together);
    }
  }
  return rules.sort((x, y) => y.confidence - x.confidence || y.lift - x.lift).slice(0, limit);
}

/** Products to suggest for a cart, best rule first, without what is already in it. */
export function recommend(rules, cart, { limit = 3, minLift = 1 } = {}) {
  const inCart = new Set(cart);
  const found = new Set();
  for (const rule of rules) {
    if (found.size === limit) break;
    if (inCart.has(rule.ifOrdered) && !inCart.has(rule.recommend) && rule.lift > minLift) found.add(rule.recommend);
  }
  return [...found];
}
