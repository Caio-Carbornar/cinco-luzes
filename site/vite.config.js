import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Só na versão publicada: em desenvolvimento o Vite precisa de scripts embutidos.
const csp = {
  name: "csp",
  apply: "build",
  transformIndexHtml: () => [{
    tag: "meta",
    injectTo: "head-prepend",
    attrs: {
      "http-equiv": "Content-Security-Policy",
      content: [
        "default-src 'self'",
        "connect-src https://api.openf1.org",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com",
        "img-src 'self' data:",
        "media-src https:",
        "base-uri 'none'",
        "form-action 'none'",
      ].join("; "),
    },
  }],
};

export default defineConfig({
  base: "./", // funciona na raiz de um domínio ou numa subpasta (GitHub Pages)
  plugins: [react(), csp],
});
