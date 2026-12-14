import { test } from "node:test";
import assert from "node:assert/strict";
import { Agent } from "@mastra/core/agent";
import { MASTRA_RESOURCE_ID_KEY, RequestContext } from "@mastra/core/request-context";
import { MockLanguageModelV3 } from "ai/test";
import { creditStatus, getOrder, orderDeskTools, pendingApprovals, productAvailability, searchOrders } from "../src/mastra/tools";

const as = (userId?: string) => {
  const rc = new RequestContext();
  if (userId) rc.set(MASTRA_RESOURCE_ID_KEY, userId);
  return { requestContext: rc } as any;
};

test("no signed-in user: every tool refuses", async () => {
  for (const t of Object.values(orderDeskTools)) {
    const input = t.id === "get-order" || t.id === "track-shipments" ? { orderNumber: "SO-10421" } : t.id === "product-availability" ? { query: "case" } : {};
    const r: any = await (t as any).execute(input, as());
    assert.equal(r.ok, false, t.id);
  }
});

test("a buyer only sees their own company's orders", async () => {
  const r: any = await searchOrders.execute!({}, as("u-1"));
  assert.equal(r.ok, true);
  assert.deepEqual(r.orders.map((o: any) => o.number).sort(), ["SO-10421", "SO-10437", "SO-10440"]);
});

test("another company's order number looks like it does not exist", async () => {
  const r: any = await getOrder.execute!({ orderNumber: "SO-20077" }, as("u-1"));
  assert.equal(r.ok, false);
  assert.match(r.error, /No order SO-20077 on your account/);
});

test("credit is hidden from buyers and shown to approvers", async () => {
  const buyer: any = await creditStatus.execute!({}, as("u-1"));
  assert.equal(buyer.ok, false);
  const approver: any = await creditStatus.execute!({}, as("u-2"));
  assert.equal(approver.ok, true);
  assert.equal(approver.available, 8749.5);
});

test("approval queue checks credit per order, and a held account covers nothing", async () => {
  const harbor: any = await pendingApprovals.execute!({}, as("u-2"));
  assert.deepEqual(harbor.orders.map((o: any) => [o.number, o.total, o.creditCovers]), [["SO-10437", 5850, true]]);
  const summit: any = await pendingApprovals.execute!({}, as("u-3"));
  assert.equal(summit.onHold, true);
});

test("prices are the caller's own contract price", async () => {
  const harbor: any = await productAvailability.execute!({ query: "CASE-IP16-CLR" }, as("u-1"));
  const summit: any = await productAvailability.execute!({ query: "CASE-IP16-CLR" }, as("u-3"));
  assert.equal(harbor.products[0].yourPrice, 6.4);
  assert.equal(summit.products[0].yourPrice, 6.9);
});

async function runAgent(orderNumber: string, userId: string) {
  let call = 0;
  const usage = {
    inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 5, text: 5, reasoning: 0 },
  };
  const model = new MockLanguageModelV3({
    doGenerate: async () => {
      call += 1;
      const content: any[] =
        call === 1
          ? [{ type: "tool-call", toolCallId: "c1", toolName: "getOrder", input: JSON.stringify({ orderNumber }) }]
          : [{ type: "text", text: "done" }];
      return {
        content,
        finishReason: call === 1 ? { unified: "tool-calls", raw: "tool_calls" } : { unified: "stop", raw: "stop" },
        usage,
        warnings: [],
      } as any;
    },
  });
  const agent = new Agent({ id: "t", name: "t", instructions: "test", model: model as any, tools: orderDeskTools });
  const res: any = await agent.generate(`Show me order ${orderNumber}`, { requestContext: as(userId).requestContext, maxSteps: 3 });
  return (res.toolResults ?? []).map((r: any) => r.payload?.result ?? r.result);
}

test("inside a real agent run, the signed-in identity reaches the tools", async () => {
  const own = await runAgent("SO-10421", "u-1");
  assert.equal(own.length, 1);
  assert.equal(own[0].ok, true);
  assert.equal(own[0].order.shipments.length, 2);
});

test("inside a real agent run, a model that asks for another company's order still gets nothing", async () => {
  const other = await runAgent("SO-20077", "u-1");
  assert.equal(other.length, 1);
  assert.equal(other[0].ok, false);
});
