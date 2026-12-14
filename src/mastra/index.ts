import { Mastra } from "@mastra/core/mastra";
import { MASTRA_RESOURCE_ID_KEY } from "@mastra/core/request-context";
import { orderDeskAgent } from "./agents/order-desk";
import { users } from "./data/store";

export const mastra = new Mastra({
  agents: { orderDeskAgent },
  server: {
    middleware: [
      async (c, next) => {
        if (!/^\/api\/(agents|tools)(\/|$)/.test(c.req.path)) return next();
        const token = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
        const user = users.find((u) => u.token === token);
        if (!user) return c.json({ error: "Sign in required: send Authorization: Bearer <demo token>" }, 401);
        c.get("requestContext").set(MASTRA_RESOURCE_ID_KEY, user.id);
        await next();
      },
    ],
  },
});
