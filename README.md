# Restaurant Order Intelligence

Turns a restaurant's order history into three things it can use: what to suggest with each product, who its customers are, and when demand peaks. It also includes the building blocks of an ordering assistant that can only offer what is on the menu. Plain JavaScript, no dependencies.

**En español:** recomendaciones, segmentos de clientes, resumen de demanda y un asistente con IA que solo ofrece lo que está en la carta. Es la parte de inteligencia artificial de mi TFM del máster en Inteligencia Artificial de UNIR, reescrita como módulo independiente y con datos sintéticos.

## Try it

You need Node.js 22. There is nothing to install.

```bash
npm run demo
npm test
```

The demo runs on made-up orders:

```
With a chicken burger in the cart, suggest: Milkshake

name         customers  avgRecencyDays  avgOrders  avgSpent
VIP          26         4.7             12.54      128.31
Frequent     88         16.4            3.93       40.86
Occasional   135        65.9            1.05       10.88
Low value    144        21.8            1.01       10.61
```

## How it works

```mermaid
flowchart LR
    O[Orders] --> R[Association rules]
    O --> S[RFM + K-Means]
    O --> D[Demand summary]
    R --> P[Prompt]
    M[Menu] --> P
    P --> L[LLM providers, in order]
    L --> V[Check against the menu]
    M --> V
    V --> C[Reply and products]
```

| File | What it does |
|---|---|
| [`association-rules.js`](src/association-rules.js) | Support, confidence and lift for pairs of products (Apriori with itemsets of size two) |
| [`segments.js`](src/segments.js) | Recency, frequency and monetary value, normalized and grouped with K-Means |
| [`demand.js`](src/demand.js) | Orders by hour and day in local time, average ticket, cancellations |
| [`assistant.js`](src/assistant.js) | Prompt, reply check and fallback between OpenAI-compatible providers |

## Decisions worth a look

- **The model does not set prices.** It answers with product ids. The code looks them up in the menu, drops the ones that do not exist, and shows the real price.
- **Weak rules are not recommended.** Fries are in most orders, so high confidence alone says little. A rule also needs lift above 1.
- **Same seed, same segments.** K-Means starts from a seeded generator, so a result can be reproduced and tested.
- **Keys stay on the server.** `complete()` is meant for a backend, never for the browser.

## Limits

- Rules cover pairs only, not larger combinations.
- The number of segments is fixed by the caller. It is not chosen from the data.
- The demand summary describes the past. It does not forecast.
- The assistant puts the whole menu in the prompt, which suits a restaurant's menu but not a catalog of thousands of products.

## Where it comes from

I built the first version inside a web ordering system for my master's thesis in Artificial Intelligence (UNIR, 2026). This repository is a rewrite of that part. It fixes how recency is calculated, adds tests, and replaces the restaurant's order history with a generator, because that history belongs to the restaurant and its customers.
