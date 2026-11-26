import { createFileRoute } from "@tanstack/react-router";

const OPENAI_APPS_CHALLENGE_TOKEN = "sao4uAnmg8kp9Y9Bp3TnrRHYmoDqg66H-EmuGrpBrZE";

export const Route = createFileRoute("/.well-known/openai-apps-challenge")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () =>
        new Response(OPENAI_APPS_CHALLENGE_TOKEN, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        }),
    },
  },
});
