// The only module that reads process.env in application code. Server-only by design:
// importing it from a client component fails the build instead of leaking secrets.
import "server-only";

import { parseEnv } from "./env-schema";

export const env = parseEnv(process.env);
