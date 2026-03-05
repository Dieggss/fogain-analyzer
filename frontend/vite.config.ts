import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Optional: proxy API calls in dev so you don't need CORS headers
      // "/documents": "http://localhost:8000",
      // "/validations": "http://localhost:8000",
    },
  },
});
