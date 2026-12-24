import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPrompt, complete, parseReply } from "../src/index.js";
import { catalog } from "../scripts/synthetic-orders.js";

const wrap = (data) => `<recommendation>${JSON.stringify(data)}</recommendation>`;

test("drops invented products and keeps the catalog price", () => {
  const { text, products } = parseReply(
    wrap({ message: "Try these", products: [{ id: "p2", price: 0.01, reason: "Filling" }, { id: "fake" }, { id: "p2" }] }),
    catalog,
  );
  assert.equal(text, "Try these");
  assert.deepEqual(products, [{ id: "p2", name: "Double burger", price: 8.5, reason: "Filling" }]);
});

test("plain text and broken JSON never throw", () => {
  assert.deepEqual(parseReply("We open at noon.", catalog), { text: "We open at noon.", products: [] });
  assert.deepEqual(parseReply("Hi <recommendation>{oops</recommendation>", catalog), { text: "Hi", products: [] });
  assert.deepEqual(parseReply('Hi <recommendation>{"products": [', catalog), { text: "Hi", products: [] });
  assert.deepEqual(parseReply("Hi " + wrap({ products: "p1" }), catalog), { text: "Hi", products: [] });
});

test("the prompt carries the catalog, the cart and the related products", () => {
  const prompt = buildPrompt({
    restaurant: "Demo Grill",
    catalog,
    cart: [{ id: "p1" }],
    rules: [{ ifOrdered: "Classic burger", recommend: "Soda", confidence: 0.7, lift: 1.3 }],
  });
  assert.match(prompt, /Demo Grill/);
  assert.match(prompt, /CART: Classic burger/);
  assert.match(prompt, /OFTEN ORDERED TOGETHER: Soda/);
});

test("falls back to the next provider", async () => {
  const fetchImpl = async (url) =>
    url === "https://a.test"
      ? new Response("", { status: 429 })
      : Response.json({ choices: [{ message: { content: " Hello " } }] });
  const providers = ["a", "b"].map((name) => ({ name, url: `https://${name}.test`, model: "m", apiKey: "k" }));
  assert.deepEqual(await complete(providers, [], { fetchImpl }), { content: "Hello", provider: "b" });
  await assert.rejects(complete(providers.slice(0, 1), [], { fetchImpl }), /a: HTTP 429/);
  await assert.rejects(complete([], []), /none configured/);
});
