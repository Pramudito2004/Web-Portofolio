/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  reactCompiler: true,
  // The idle "N" badge of the dev tools sat on the phone text sheet. Hidden while idle;
  // compile and runtime errors still show (docs: next-config-js/devIndicators). Never in production.
  devIndicators: false,
};

export default nextConfig;
