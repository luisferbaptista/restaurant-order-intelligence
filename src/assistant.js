import { recommend } from "./association-rules.js";

/**
 * System prompt with the whole catalog in it. The catalog is the only source of products and prices.
 */
export function buildPrompt({ restaurant, catalog, cart = [], rules = [] }) {
  const names = new Map(catalog.map((p) => [p.id, p.name]));
  const cartNames = cart.map((item) => names.get(item.id)).filter(Boolean);
  const often = recommend(rules, cartNames);
  return [
    `You are the ordering assistant of ${restaurant}. Answer in the customer's language, in at most three sentences.`,
    "Only talk about the menu and the order. Never invent products, prices, ingredients or discounts.",
    "If something is not in CATALOG, say it is not on the menu and suggest something that is.",
    'To suggest products, answer with <recommendation>{"message": "...", "products": [{"id": "...", "reason": "..."}]}</recommendation> and use only ids from CATALOG.',
    `CATALOG: ${JSON.stringify(catalog)}`,
    cartNames.length ? `CART: ${cartNames.join(", ")}` : "",
    often.length ? `OFTEN ORDERED TOGETHER: ${often.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Reads the model's answer. Products are looked up in the catalog, so an invented id is dropped
 * and the price shown is always the real one, whatever the model wrote.
 */
export function parseReply(raw, catalog, { maxProducts = 3 } = {}) {
  const block = raw.match(/<recommendation>([\s\S]*?)<\/recommendation>/i);
  const text = raw.replace(/<recommendation>[\s\S]*?(<\/recommendation>|$)/gi, "").trim();
  if (!block) return { text, products: [] };

  let data;
  try {
    data = JSON.parse(block[1].slice(block[1].indexOf("{"), block[1].lastIndexOf("}") + 1));
  } catch {
    return { text, products: [] };
  }

  const byId = new Map(catalog.map((p) => [p.id, p]));
  const seen = new Set();
  const products = [];
  for (const item of Array.isArray(data?.products) ? data.products : []) {
    const product = byId.get(item?.id);
    if (!product || seen.has(product.id) || products.length === maxProducts) continue;
    seen.add(product.id);
    products.push({ ...product, reason: typeof item.reason === "string" ? item.reason : "" });
  }
  return { text: text || (typeof data?.message === "string" ? data.message : ""), products };
}

/**
 * Calls OpenAI-compatible providers in order until one answers.
 * Run it on a server: the keys must never reach the browser.
 *
 * @param providers [{ name, url, model, apiKey }]
 */
export async function complete(providers, messages, { fetchImpl = fetch, timeoutMs = 20_000 } = {}) {
  const failures = [];
  for (const { name, url, model, apiKey } of providers) {
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 700 }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const content = (await response.json())?.choices?.[0]?.message?.content?.trim();
      if (content) return { content, provider: name };
      throw new Error("empty answer");
    } catch (error) {
      failures.push(`${name}: ${error.message}`);
    }
  }
  throw new Error(`No provider answered (${failures.join("; ") || "none configured"})`);
}
