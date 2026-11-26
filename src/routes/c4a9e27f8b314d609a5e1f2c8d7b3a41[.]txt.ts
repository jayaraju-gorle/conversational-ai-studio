import { createFileRoute } from "@tanstack/react-router";
import { INDEXNOW_KEY } from "@/lib/server/indexnow.server";

export const Route = createFileRoute("/c4a9e27f8b314d609a5e1f2c8d7b3a41.txt")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () =>
        new Response(INDEXNOW_KEY, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
          },
        }),
    },
  },
});
