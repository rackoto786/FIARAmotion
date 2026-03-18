import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "192.168.1.198", // IP statique sur le réseau (Machine actuelle)
    port: 7001, // Nouveau Port statique (7000 étant occupé)
    proxy: {
      '/api': {
        target: 'http://192.168.1.198:9002',
        changeOrigin: true,
        secure: false
      }
    }
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
