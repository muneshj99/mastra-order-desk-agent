import { MASTRA_RESOURCE_ID_KEY, type RequestContext } from "@mastra/core/request-context";
import { users, type Role, type User } from "../data/store";

export class AccessDenied extends Error {}

export function sessionUser(requestContext: RequestContext<any>): User {
  const userId = requestContext.get(MASTRA_RESOURCE_ID_KEY) as string | undefined;
  const user = users.find((u) => u.id === userId);
  if (!user) throw new AccessDenied("No signed-in user on this request.");
  return user;
}

export function requireRole(user: User, roles: Role[]): void {
  if (!roles.includes(user.role)) {
    throw new AccessDenied(`This needs one of these roles: ${roles.join(", ")}. Your role is ${user.role}.`);
  }
}

export function denied(e: unknown) {
  if (e instanceof AccessDenied) return { ok: false as const, error: e.message };
  throw e;
}
