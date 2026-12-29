import type { NextConfig } from "next";

const config: NextConfig = {
  // The sample campaign is read from disk at request time, so Vercel must ship the file.
  outputFileTracingIncludes: {
    "/": ["./public/sample.csv"],
    "/api/report": ["./public/sample.csv"],
  },
};

export default config;
