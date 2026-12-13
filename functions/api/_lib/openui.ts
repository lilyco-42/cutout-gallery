import type { CardItem } from "../../../shared/schema";

function esc(value: string): string {
  return JSON.stringify(value);
}

/**
 * Generates an OpenUI Lang (thesysdev/openui + lilyco-serve Component::OpenUi)
 * declarative snapshot for the Cutout Pass gallery.
 */
export function buildOpenUiSnapshot(items: CardItem[], origin: string) {
  const base = origin.replace(/\/+$/, "") || "https://cutout.lilyco42.top";
  const totalLikes = items.reduce((sum, item) => sum + item.likes_count, 0);
  const models = Array.from(new Set(items.map((item) => item.model_id))).slice(0, 8);

  const lines: string[] = [
    `root = Stack(header, metrics, gallery)`,
    `header = Header(${esc("Cutout Pass · Rembg 抠图月卡社区")}, ${esc("对齐 @lyco-team/lilyco-ui 与 Lilyco OpenAPI 3.1")})`,
    `metrics = MetricRow([`,
    `  Metric(${esc("作品卡数")}, ${esc(String(items.length))}),`,
    `  Metric(${esc("累计点赞")}, ${esc(String(totalLikes))}),`,
    `  Metric(${esc("主流模型")}, ${esc(models.slice(0, 3).join(" / ") || "BiRefNet / silueta")})`,
    `])`,
  ];

  const cardIds: string[] = [];
  items.slice(0, 12).forEach((card, idx) => {
    const id = `card_${idx + 1}`;
    cardIds.push(id);
    const elapsed = card.elapsed_ms >= 1000 ? `${(card.elapsed_ms / 1000).toFixed(2)}s` : `${card.elapsed_ms || 0}ms`;
    const imageUrl = card.image_url.startsWith("http") ? card.image_url : `${base}${card.image_url}`;
    lines.push(
      `${id} = MetallicPassCard(title=${esc(card.title)}, serial=${esc(card.serial_no)}, holder=${esc(card.author_name)}, model=${esc(card.model_id)}, device=${esc(card.device_model)}, elapsed=${esc(elapsed)}, image=${esc(imageUrl)}, likes=${card.likes_count})`,
    );
  });

  lines.push(`gallery = CardGrid([${cardIds.join(", ")}])`);

  return {
    ok: true,
    protocol: "openui-lang/0.1",
    ui_kit: "@lyco-team/lilyco-ui",
    slot: "cutout.gallery",
    streaming: false,
    source: lines.join("\n"),
    stats: {
      total_cards: items.length,
      total_likes: totalLikes,
      models,
    },
  };
}
