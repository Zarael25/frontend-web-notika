import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.NOTIKA_LAB === "1" ? {distDir:".next-lab"} : {}),
  devIndicators: false,
  poweredByHeader: false,
};

export default config;
