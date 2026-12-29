import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { onRequestPost } from "./functions/api/newsletter.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const newsletterEnv = {
    SHOPIFY_ADMIN_API_ACCESS_TOKEN: env.SHOPIFY_ADMIN_API_ACCESS_TOKEN,
    SHOPIFY_SHOP_DOMAIN: env.SHOPIFY_SHOP_DOMAIN || env.VITE_SHOPIFY_DOMAIN,
  };

  return {
    plugins: [
      react(),
      tailwind(),
      {
        name: "local-newsletter-api",
        configureServer(server) {
          server.middlewares.use("/api/newsletter", async (req, res) => {
            if (req.method !== "POST") {
              res.statusCode = 405;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Use POST to subscribe." }));
              return;
            }

            const chunks: Buffer[] = [];
            req.on("data", chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
            req.on("end", async () => {
              try {
                const request = new Request("http://localhost/api/newsletter", {
                  method: "POST",
                  headers: { "Content-Type": String(req.headers["content-type"] || "application/json") },
                  body: Buffer.concat(chunks).toString("utf8"),
                });
                const response = await onRequestPost({ request, env: newsletterEnv });
                res.statusCode = response.status;
                response.headers.forEach((value, name) => res.setHeader(name, value));
                res.end(await response.text());
              } catch {
                res.statusCode = 500;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify({ error: "Newsletter signup could not be completed. Please try again." }));
              }
            });
          });
        },
      },
    ],
  };
});
