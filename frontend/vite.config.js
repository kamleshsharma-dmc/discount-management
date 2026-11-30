import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "https://discount-management-5d04rot2j-kamleshsharma-2242.vercel.app",
        changeOrigin: true,
      },
    },
  },
});