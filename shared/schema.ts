import { z } from "zod";

export const BackdropSchema = z.enum(["comic", "checkerboard", "studio", "neon"]);
export type BackdropStyle = z.infer<typeof BackdropSchema>;

export const CutoutParamsSchema = z
  .object({
    mode: z.string().trim().max(32).default("onnx"),
    tolerance: z.number().int().min(0).max(200).optional(),
    feather: z.number().int().min(0).max(16).optional(),
    bg_hex: z.string().trim().max(24).default("transparent"),
    square: z.boolean().default(false),
    rotate_deg: z.number().int().min(0).max(270).default(0),
    fg_ratio_pct: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export type CutoutParams = z.infer<typeof CutoutParamsSchema>;

export const CreateCardReqSchema = z
  .object({
    title: z.string().trim().min(1, "请填写作品标题").max(60),
    description: z.string().trim().max(400).default(""),
    author_name: z.string().trim().min(1, "请填写作者昵称").max(32),
    author_avatar: z.string().trim().max(240).optional().default(""),
    image_base64: z.string().min(32, "请上传抠图 PNG/WebP 成品"),
    backdrop: BackdropSchema.default("comic"),
    model_id: z.string().trim().min(1).max(64).default("silueta"),
    device_model: z.string().trim().min(1).max(80).default("Unknown Device"),
    resolution: z.string().trim().max(32).default("1024×1024"),
    elapsed_ms: z.number().int().min(0).max(600000).default(0),
    cutout_params: CutoutParamsSchema.default({
      mode: "onnx",
      bg_hex: "transparent",
      square: false,
      rotate_deg: 0,
    }),
    tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  })
  .strict();

export type CreateCardReq = z.infer<typeof CreateCardReqSchema>;

export const CreateCommentReqSchema = z
  .object({
    author_name: z.string().trim().min(1, "请填写昵称").max(32),
    content: z.string().trim().min(1, "评论内容不能为空").max(300),
  })
  .strict();

export type CreateCommentReq = z.infer<typeof CreateCommentReqSchema>;

export interface CardItem {
  id: string;
  serial_no: string;
  title: string;
  description: string;
  author_name: string;
  author_avatar: string;
  image_url: string;
  backdrop: BackdropStyle;
  model_id: string;
  device_model: string;
  resolution: string;
  elapsed_ms: number;
  cutout_params: CutoutParams;
  tags: string[];
  likes_count: number;
  bookmarks_count: number;
  comments_count: number;
  liked: boolean;
  bookmarked: boolean;
  created_at: number;
}

export interface CommentItem {
  id: string;
  card_id: string;
  author_name: string;
  content: string;
  created_at: number;
}
