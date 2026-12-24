import { associationRules, demandSummary, recommend, segmentCustomers } from "../src/index.js";
import { syntheticOrders } from "./synthetic-orders.js";

const orders = syntheticOrders();
const rules = associationRules(orders.filter((o) => o.status !== "cancelled").map((o) => o.items));
const { byHour, ...demand } = demandSummary(orders);

console.log("Synthetic data, for demonstration only\n");
console.log("Association rules");
console.table(rules.slice(0, 5));
console.log("With a chicken burger in the cart, suggest:", recommend(rules, ["Chicken burger"]).join(", ") || "nothing");
console.log("\nCustomer segments");
console.table(segmentCustomers(orders));
console.log("\nDemand");
console.log(demand);
