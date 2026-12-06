CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  serial_no TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL,
  author_avatar TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  backdrop TEXT NOT NULL DEFAULT 'comic',
  model_id TEXT NOT NULL DEFAULT 'silueta',
  resolution TEXT NOT NULL DEFAULT '1024x1024',
  elapsed_ms INTEGER NOT NULL DEFAULT 0,
  tags_json TEXT NOT NULL DEFAULT '[]',
  likes_count INTEGER NOT NULL DEFAULT 0,
  bookmarks_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS card_likes (
  card_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (card_id, client_id)
);

CREATE TABLE IF NOT EXISTS card_bookmarks (
  card_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (card_id, client_id)
);

CREATE TABLE IF NOT EXISTS card_comments (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_created_at ON cards(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cards_likes ON cards(likes_count DESC);
CREATE INDEX IF NOT EXISTS idx_comments_card ON card_comments(card_id, created_at DESC);
