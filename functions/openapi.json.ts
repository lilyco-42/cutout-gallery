import { buildOpenApiSpec } from "./api/_lib/openapi";

export const onRequest: PagesFunction = ({ request }) => {
  const origin = new URL(request.url).origin;
  return new Response(JSON.stringify(buildOpenApiSpec(origin), null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
