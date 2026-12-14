import { MASTRA_RESOURCE_ID_KEY, RequestContext } from "@mastra/core/request-context";
import { mastra } from "../src/mastra";
import { users } from "../src/mastra/data/store";

const [token = "demo-harbor-buyer", ...words] = process.argv.slice(2);
const user = users.find((u) => u.token === token);
if (!user) throw new Error(`Unknown demo token. Use one of: ${users.map((u) => u.token).join(", ")}`);

const question = words.join(" ") || "Where is my latest shipped order?";
const requestContext = new RequestContext();
requestContext.set(MASTRA_RESOURCE_ID_KEY, user.id);

const res = await mastra.getAgent("orderDeskAgent").generate(question, { requestContext });
for (const step of res.steps ?? []) {
  for (const call of step.toolCalls ?? []) {
    const c: any = call;
    console.log(`tool -> ${c.payload?.toolName ?? c.toolName} ${JSON.stringify(c.payload?.args ?? c.args)}`);
  }
}
console.log(`\n${user.name} (${user.role}): ${question}\nagent: ${res.text}`);
