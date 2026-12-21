import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Three pages: the public website (/), the quote request page (/request-a-quote/) and the private CRM (/crm/)
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        quote: fileURLToPath(new URL("./request-a-quote/index.html", import.meta.url)),
        crm: fileURLToPath(new URL("./crm/index.html", import.meta.url)),
      },
    },
  },
});
