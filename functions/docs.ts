import { buildScalarDocsHtml } from "./api/_lib/openapi";

export const onRequest: PagesFunction = () => {
  return new Response(buildScalarDocsHtml(), {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
