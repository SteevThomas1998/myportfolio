/** @type {import('next').NextConfig} */
const nextConfig = {
    // The game used to have its own page; now it is the home page
    async redirects() {
        return [{ source: "/play", destination: "/", permanent: false }]
    },
};

export default nextConfig;
