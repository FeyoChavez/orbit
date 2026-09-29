import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md is written by the engineer. Stop `next dev` from appending its own agent rules to it.
  agentRules: false,
};

export default nextConfig;
