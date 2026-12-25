/** @type {import('next').NextConfig} */
const nextConfig = {
  // Compile to a pure static site: no Node.js server, no backend requirements.
  output: 'export',
  // Exported static sites cannot use Next.js image optimization.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
