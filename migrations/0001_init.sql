CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  pin_hmac TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sections TEXT NOT NULL
);
CREATE TABLE tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  template_id INTEGER NOT NULL REFERENCES templates(id),
  note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE scores (
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id),
  section_key TEXT NOT NULL,
  value INTEGER NOT NULL,
  detail TEXT,
  PRIMARY KEY (test_id, student_id, section_key)
);
CREATE TABLE attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0);
INSERT INTO templates (name, sections) VALUES ('Vocabulary Test',
 '[{"key":"kanji","label":"Kanji Reading","max":5,"items":5,"perItem":1},{"key":"vocab","label":"Vocabulary","max":5,"items":5,"perItem":1},{"key":"speaking","label":"Speaking","max":10,"items":5,"perItem":2}]');
