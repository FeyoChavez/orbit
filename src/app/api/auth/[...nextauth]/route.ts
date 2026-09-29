// Auth.js OAuth callback and session endpoints (required by Auth.js; not an app mutation API).
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
