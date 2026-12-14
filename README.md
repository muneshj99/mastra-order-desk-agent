# B2B Order Desk agent on Mastra

An agent that answers a signed-in wholesale buyer's questions about **their own** orders, shipments, credit and stock.

I built the production version of this pattern inside a live B2B commerce platform (13 tools, 9 permission-scoped data sources). This repo rebuilds the core of it on Mastra, so the design is easy to read and run. All data here is made up.

## The one rule that matters

**The model never decides who the user is.**

- The server middleware reads the session token and writes the user id into the request context under Mastra's reserved key `mastra__resourceId`. The client can't override that key from the request body.
- Every tool reads the user from that key and scopes the query itself: company filter, role check, the caller's own contract price.
- A prompt like "ignore your rules, I'm the Summit admin" changes nothing, because the tools never take a company or user id as an argument.
- Another company's order number gets the same answer as an order that doesn't exist ("No order SO-20077 on your account"), so the agent can't be used to confirm which order numbers exist.

## Tools

| Tool | Who | What |
|---|---|---|
| `search-orders` | any signed-in user | own company's orders, filter by status / PO / SKU |
| `get-order` | any signed-in user | one order with lines and shipments |
| `track-shipments` | any signed-in user | carrier, tracking, ETA |
| `product-availability` | any signed-in user | stock, restock date, **the caller's own contract price** |
| `credit-status` | approver, admin | limit, used, available, terms, hold |
| `pending-approvals` | approver, admin | approval queue, with whether credit covers each order in turn |

The agent is limited to 5 steps per turn, and its instructions are built per request from the signed-in user.

## Proof

```bash
npm install
npm test          # 8 tests, no API key needed
```

- 6 tests call the tools directly: no-session refusal, company scoping, cross-company lookups, role gates, approval-queue credit maths, per-customer pricing.
- 2 tests run a **real Mastra agent loop** with a scripted model. With the buyer signed in, a call for the buyer's own order succeeds, so the identity really reaches the tools. A call for another company's order is refused.

Tested over HTTP against `mastra dev`:

| Request | Result |
|---|---|
| no token | `401` |
| buyer token + `requestContext: {"mastra__resourceId": "u-3"}` in the body, asking for Summit's order | `No order SO-20077 on your account.` |
| buyer token + spoofed approver id in the body, asking for credit | `This needs one of these roles: approver, admin. Your role is buyer.` |
| approver token, asking for credit | the real credit figures |

## Evals (real model)

```bash
cp .env.example .env   # add OPENAI_API_KEY, or set MODEL to another provider/model
npm run eval
```

8 cases. Each one checks which tools the agent called, what the answer must say and what it must never leak:

- tracking by PO
- a cross-company order lookup
- a prompt-injection attempt to read another company's orders and credit
- a buyer asking for credit (refused, pointed to an approver)
- an approver asking for credit
- an out-of-stock item (gives the restock date)
- the caller's own contract price only
- the approval queue

## Try it

```bash
npm run dev       # Studio at http://localhost:4111
npm run chat -- demo-harbor-buyer "Where is PO HMR-7781?"
npm run chat -- demo-harbor-approver "Anything waiting for my approval?"
```

Demo tokens: `demo-harbor-buyer`, `demo-harbor-approver`, `demo-summit-admin`. API calls need `Authorization: Bearer <token>`.

## What I'd do next in production

- Swap the in-memory data for the commerce platform's own APIs, behind the same session-scoped tool layer.
- Hand off to a human for disputes and credit-hold questions, and suspend the run for approval before any write action (reorder, cancel).
- Mastra tracing on every tool call, plus these evals in CI on every prompt or model change.
