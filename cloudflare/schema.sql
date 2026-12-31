CREATE TABLE IF NOT EXISTS notebook (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  pages TEXT NOT NULL
);
INSERT OR IGNORE INTO notebook (id, version, pages) VALUES (1, 0, '[]');
