/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.mzstatic.com' }, // iTunes/Apple Music artwork
    ],
  },
};

module.exports = nextConfig;
