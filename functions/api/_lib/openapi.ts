export function buildOpenApiSpec(origin: string) {
  const serverUrl = origin.replace(/\/+$/, "") || "https://cutout.lilyco42.top";
  return {
    openapi: "3.1.0",
    info: {
      title: "Cutout Pass · Lilyco OpenAPI 3.1",
      version: "1.0.0",
      description:
        "Rembg 抠图月卡社区与离线推理基准库（cutout.lilyco42.top）。对齐 Lyco-team/lilyco 统一开发框架，提供 OpenAPI 3.1、Scalar 交互文档（/docs）、OpenUI Lang 视图端点（/api/openui）与 Lilyco 统一账号同步。",
      license: {
        name: "MIT OR Apache-2.0",
        identifier: "MIT OR Apache-2.0",
      },
    },
    servers: [{ url: serverUrl, description: "Cutout Pass Production / Preview" }],
    tags: [
      { name: "System", description: "健康检查、OpenAPI 契约与 OpenUI 视图协议" },
      { name: "Auth", description: "Lilyco / Moji 统一账号会话与跨站 SSO 同步" },
      { name: "Cards", description: "抠图月卡作品发布、检索、点赞、收藏与评论" },
      { name: "Media", description: "R2 透明抠图静态媒体分发" },
    ],
    paths: {
      "/api/health": {
        get: {
          tags: ["System"],
          operationId: "getHealth",
          summary: "服务健康检查",
          responses: {
            "200": {
              description: "服务正常",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      service: { type: "string" },
                      openapi: { type: "string" },
                      openui: { type: "string" },
                    },
                    required: ["ok", "service"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/openui": {
        get: {
          tags: ["System"],
          operationId: "getOpenUiView",
          summary: "获取 OpenUI Lang 实时社区视图（对齐 thesysdev/openui & lilyco-serve）",
          parameters: [
            {
              name: "sort",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["latest", "popular"], default: "latest" },
            },
            {
              name: "limit",
              in: "query",
              required: false,
              schema: { type: "integer", minimum: 1, maximum: 24, default: 6 },
            },
          ],
          responses: {
            "200": {
              description: "OpenUI Lang 视图快照",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/OpenUiSnapshot" },
                },
              },
            },
          },
        },
      },
      "/api/auth/session": {
        get: {
          tags: ["Auth"],
          operationId: "getAuthSession",
          summary: "查询当前 Lilyco / Moji 统一账号登录态",
          responses: {
            "200": {
              description: "会话状态",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/SessionResponse" },
                },
              },
            },
          },
        },
      },
      "/api/auth/lilyco/start": {
        get: {
          tags: ["Auth"],
          operationId: "startLilycoSso",
          summary: "发起 Lilyco 统一账号 PKCE 单点登录同步",
          responses: {
            "303": { description: "重定向至 Lilyco / Moji 统一授权端点" },
            "404": { description: "未启用 Lilyco 账号同步" },
          },
        },
      },
      "/api/auth/lilyco/callback": {
        get: {
          tags: ["Auth"],
          operationId: "callbackLilycoSso",
          summary: "Lilyco 统一账号 PKCE 回调换取本地会话",
          parameters: [
            { name: "code", in: "query", required: true, schema: { type: "string" } },
            { name: "state", in: "query", required: true, schema: { type: "string" } },
          ],
          responses: {
            "303": { description: "同步完成并重定向回首页" },
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          operationId: "loginWithPassword",
          summary: "使用 Moji 用户名与密码登录",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CredentialsRequest" },
              },
            },
          },
          responses: {
            "200": {
              description: "登录成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/AuthUserResponse" },
                },
              },
            },
            "401": { description: "用户名或密码不正确" },
          },
        },
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          operationId: "registerAccount",
          summary: "注册 Lilyco / Moji 统一账号",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CredentialsRequest" },
              },
            },
          },
          responses: {
            "200": {
              description: "注册并登录成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/AuthUserResponse" },
                },
              },
            },
            "409": { description: "用户名已被使用" },
          },
        },
      },
      "/api/auth/logout": {
        post: {
          tags: ["Auth"],
          operationId: "logoutSession",
          summary: "退出当前登录态",
          responses: {
            "200": {
              description: "退出成功",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { ok: { type: "boolean" } },
                    required: ["ok"],
                  },
                },
              },
            },
          },
        },
      },
      "/api/cards": {
        get: {
          tags: ["Cards"],
          operationId: "listCards",
          summary: "获取抠图作品卡列表（支持关键词、标签、模型与排序）",
          parameters: [
            { name: "q", in: "query", required: false, schema: { type: "string" } },
            { name: "tag", in: "query", required: false, schema: { type: "string" } },
            { name: "model", in: "query", required: false, schema: { type: "string" } },
            {
              name: "sort",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["latest", "popular"], default: "latest" },
            },
            {
              name: "bookmarked",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["0", "1"] },
            },
          ],
          responses: {
            "200": {
              description: "作品卡列表",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      items: {
                        type: "array",
                        items: { $ref: "#/components/schemas/CardItem" },
                      },
                      storage: { type: "string" },
                    },
                    required: ["ok", "items"],
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Cards"],
          operationId: "createCard",
          summary: "发布新的抠图作品卡（支持 ≤8MB PNG/WebP/JPEG Data URL）",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateCardReq" },
              },
            },
          },
          responses: {
            "201": {
              description: "创建成功",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      item: { $ref: "#/components/schemas/CardItem" },
                    },
                    required: ["ok", "item"],
                  },
                },
              },
            },
            "400": { description: "图片格式或大小不合法" },
            "422": { description: "参数校验失败" },
          },
        },
      },
      "/api/cards/{id}/like": {
        post: {
          tags: ["Cards"],
          operationId: "toggleCardLike",
          summary: "点赞或取消点赞作品卡（需登录）",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": {
              description: "最新点赞状态",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      liked: { type: "boolean" },
                      likes_count: { type: "integer" },
                    },
                    required: ["ok", "liked", "likes_count"],
                  },
                },
              },
            },
            "401": { description: "未登录" },
          },
        },
      },
      "/api/cards/{id}/bookmark": {
        post: {
          tags: ["Cards"],
          operationId: "toggleCardBookmark",
          summary: "收藏或取消收藏作品卡（需登录）",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": {
              description: "最新收藏状态",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      bookmarked: { type: "boolean" },
                      bookmarks_count: { type: "integer" },
                    },
                    required: ["ok", "bookmarked", "bookmarks_count"],
                  },
                },
              },
            },
            "401": { description: "未登录" },
          },
        },
      },
      "/api/cards/{id}/comments": {
        get: {
          tags: ["Cards"],
          operationId: "listCardComments",
          summary: "获取作品卡评论列表",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": {
              description: "评论列表",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      items: {
                        type: "array",
                        items: { $ref: "#/components/schemas/CommentItem" },
                      },
                    },
                    required: ["ok", "items"],
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Cards"],
          operationId: "createCardComment",
          summary: "发表作品卡评论（需登录）",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateCommentReq" },
              },
            },
          },
          responses: {
            "201": {
              description: "评论发布成功",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      ok: { type: "boolean" },
                      item: { $ref: "#/components/schemas/CommentItem" },
                    },
                    required: ["ok", "item"],
                  },
                },
              },
            },
            "401": { description: "未登录" },
            "422": { description: "评论校验失败" },
          },
        },
      },
      "/api/media/{key}": {
        get: {
          tags: ["Media"],
          operationId: "getMediaObject",
          summary: "获取存储在 R2 中的透明抠图资源",
          parameters: [{ name: "key", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": { description: "图片二进制流" },
            "404": { description: "资源不存在" },
          },
        },
      },
    },
    components: {
      schemas: {
        PublicUser: {
          type: "object",
          properties: {
            id: { type: "string" },
            username: { type: "string" },
          },
          required: ["id", "username"],
        },
        SessionResponse: {
          type: "object",
          properties: {
            ok: { type: "boolean" },
            user: { oneOf: [{ $ref: "#/components/schemas/PublicUser" }, { type: "null" }] },
            unified: { type: "boolean" },
            lilyco: { type: "boolean" },
            linkedSession: { type: "boolean" },
          },
          required: ["ok", "user", "unified"],
        },
        CredentialsRequest: {
          type: "object",
          properties: {
            username: { type: "string", minLength: 3, maxLength: 24 },
            password: { type: "string", minLength: 1, maxLength: 128 },
          },
          required: ["username", "password"],
        },
        AuthUserResponse: {
          type: "object",
          properties: {
            ok: { type: "boolean" },
            user: { $ref: "#/components/schemas/PublicUser" },
          },
          required: ["ok", "user"],
        },
        CutoutParams: {
          type: "object",
          properties: {
            mode: { type: "string", default: "onnx" },
            tolerance: { type: "integer", minimum: 0, maximum: 200 },
            feather: { type: "integer", minimum: 0, maximum: 16 },
            bg_hex: { type: "string", default: "transparent" },
            square: { type: "boolean", default: false },
            rotate_deg: { type: "integer", minimum: 0, maximum: 270, default: 0 },
            fg_ratio_pct: { type: "integer", minimum: 0, maximum: 100 },
          },
          required: ["mode", "bg_hex", "square", "rotate_deg"],
        },
        CardItem: {
          type: "object",
          properties: {
            id: { type: "string" },
            serial_no: { type: "string" },
            title: { type: "string" },
            description: { type: "string" },
            author_name: { type: "string" },
            author_avatar: { type: "string" },
            image_url: { type: "string" },
            backdrop: { type: "string", enum: ["comic", "checkerboard", "studio", "neon"] },
            model_id: { type: "string" },
            device_model: { type: "string" },
            resolution: { type: "string" },
            elapsed_ms: { type: "integer" },
            cutout_params: { $ref: "#/components/schemas/CutoutParams" },
            tags: { type: "array", items: { type: "string" } },
            likes_count: { type: "integer" },
            bookmarks_count: { type: "integer" },
            comments_count: { type: "integer" },
            liked: { type: "boolean" },
            bookmarked: { type: "boolean" },
            created_at: { type: "integer" },
          },
          required: [
            "id",
            "serial_no",
            "title",
            "author_name",
            "image_url",
            "backdrop",
            "model_id",
            "device_model",
            "resolution",
            "elapsed_ms",
            "tags",
            "likes_count",
            "bookmarks_count",
            "comments_count",
            "liked",
            "bookmarked",
            "created_at",
          ],
        },
        CreateCardReq: {
          type: "object",
          properties: {
            title: { type: "string", minLength: 1, maxLength: 60 },
            description: { type: "string", maxLength: 400 },
            author_name: { type: "string", minLength: 1, maxLength: 32 },
            author_avatar: { type: "string", maxLength: 240 },
            image_base64: { type: "string", description: "data:image/(png|webp|jpeg);base64,..." },
            backdrop: { type: "string", enum: ["comic", "checkerboard", "studio", "neon"] },
            model_id: { type: "string", maxLength: 64 },
            device_model: { type: "string", maxLength: 80 },
            resolution: { type: "string", maxLength: 32 },
            elapsed_ms: { type: "integer", minimum: 0, maximum: 600000 },
            cutout_params: { $ref: "#/components/schemas/CutoutParams" },
            tags: { type: "array", items: { type: "string" }, maxItems: 8 },
          },
          required: ["title", "author_name", "image_base64"],
        },
        CommentItem: {
          type: "object",
          properties: {
            id: { type: "string" },
            card_id: { type: "string" },
            author_name: { type: "string" },
            content: { type: "string" },
            created_at: { type: "integer" },
          },
          required: ["id", "card_id", "author_name", "content", "created_at"],
        },
        CreateCommentReq: {
          type: "object",
          properties: {
            author_name: { type: "string", minLength: 1, maxLength: 32 },
            content: { type: "string", minLength: 1, maxLength: 300 },
          },
          required: ["author_name", "content"],
        },
        OpenUiSnapshot: {
          type: "object",
          properties: {
            ok: { type: "boolean" },
            protocol: { type: "string", example: "openui-lang/0.1" },
            ui_kit: { type: "string", example: "@lyco-team/lilyco-ui" },
            slot: { type: "string", example: "cutout.gallery" },
            streaming: { type: "boolean" },
            source: { type: "string", description: "OpenUI Lang 声明式视图源码" },
            stats: {
              type: "object",
              properties: {
                total_cards: { type: "integer" },
                total_likes: { type: "integer" },
                models: { type: "array", items: { type: "string" } },
              },
            },
          },
          required: ["ok", "protocol", "slot", "streaming", "source"],
        },
      },
    },
  };
}

export function buildScalarDocsHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <title>Cutout Pass · OpenAPI 3.1</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script id="api-reference" data-url="/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`;
}

export function buildLlmsTxt(origin: string): string {
  const base = origin.replace(/\/+$/, "") || "https://cutout.lilyco42.top";
  return `# Cutout Pass (${base})

> Rembg 抠图月卡社区与离线推理基准库 · Lilyco 生态（lilyco42.top）

## Machine-Readable Endpoints
- OpenAPI 3.1 Spec: ${base}/openapi.json
- Scalar Interactive Docs: ${base}/docs
- OpenUI Lang View Snapshot: ${base}/api/openui
- Agent Discovery Card: ${base}/.well-known/agent.json
- Health Check: ${base}/api/health

## Unified Account Sync
- Primary SSO: ${base}/api/auth/lilyco/start (Lilyco / Moji unified PKCE account sync)
- Session Probe: ${base}/api/auth/session
- Portal Account Center: https://lilyco42.top/account/

## Core Resources
- List / Filter Cutout Cards: GET ${base}/api/cards?q=&tag=&model=&sort=latest|popular
- Publish Cutout Card: POST ${base}/api/cards
- Like / Bookmark / Comment: POST ${base}/api/cards/{id}/like | /bookmark | /comments

## UI Design System
- Aligned with https://github.com/Lyco-team/lilyco-ui (@lyco-team/lilyco-ui) MetallicPassCard & OKLCH tokens.
`;
}

export function buildAgentCard(origin: string) {
  const base = origin.replace(/\/+$/, "") || "https://cutout.lilyco42.top";
  return {
    name: "Cutout Pass",
    description:
      "Rembg cutout card showcase & offline ONNX inference benchmark gallery on lilyco42.top.",
    url: base,
    version: "1.0.0",
    provider: {
      organization: "Lyco-team",
      url: "https://lilyco42.top",
    },
    capabilities: {
      openapi: `${base}/openapi.json`,
      docs: `${base}/docs`,
      openui: `${base}/api/openui`,
      llmsTxt: `${base}/llms.txt`,
      unifiedAccount: true,
    },
    ui: {
      designSystem: "@lyco-team/lilyco-ui",
      repository: "https://github.com/Lyco-team/lilyco-ui",
    },
    authentication: {
      schemes: ["lilyco-pkce-sso", "cookie-session"],
      startUrl: `${base}/api/auth/lilyco/start`,
      sessionUrl: `${base}/api/auth/session`,
    },
  };
}
