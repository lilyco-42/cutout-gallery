import { buildLlmsTxt } from "./api/_lib/openapi";

export const onRequest: PagesFunction = ({ request }) => {
  const origin = new URL(request.url).origin;
  return new Response(buildLlmsTxt(origin), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
