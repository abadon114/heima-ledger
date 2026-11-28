import type { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

interface Migration {
  version: number
  up: (db: Db) => void
}

const migrations: Migration[] = [
  {
    version: 1,
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS categories (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          parent_id   INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
          name        TEXT    NOT NULL,
          icon        TEXT    NOT NULL DEFAULT '',
          sort_order  INTEGER NOT NULL DEFAULT 0,
          is_preset   INTEGER NOT NULL DEFAULT 0 CHECK (is_preset IN (0, 1)),
          created_at  TEXT    NOT NULL,
          updated_at  TEXT    NOT NULL,
          CHECK (length(trim(name)) BETWEEN 1 AND 10)
        );

        CREATE INDEX IF NOT EXISTS idx_categories_parent
          ON categories(parent_id);

        CREATE TABLE IF NOT EXISTS transactions (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          type            TEXT    NOT NULL DEFAULT 'expense'
                                  CHECK (type IN ('expense', 'income')),
          amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
          category_id     INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
          date            TEXT    NOT NULL
                                  CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
          note            TEXT    NOT NULL DEFAULT '',
          payment_method  TEXT,
          created_at      TEXT    NOT NULL,
          updated_at      TEXT    NOT NULL,
          CHECK (length(note) <= 100)
        );

        CREATE INDEX IF NOT EXISTS idx_transactions_date
          ON transactions(date);
        CREATE INDEX IF NOT EXISTS idx_transactions_category
          ON transactions(category_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_payment
          ON transactions(payment_method);

        CREATE TABLE IF NOT EXISTS settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `)
    }
  }
]

export function withTransaction<T>(db: Db, action: () => T): T {
  db.exec('BEGIN')

  try {
    const result = action()
    db.exec('COMMIT')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch (rollbackError) {
      console.error('[db] 回滚事务失败', rollbackError)
    }
    throw error
  }
}

export function runMigrations(db: Db): void {
  const row = db
    .prepare('SELECT user_version AS version FROM pragma_user_version')
    .get() as { version: number } | undefined

  let currentVersion = row?.version ?? 0

  for (const migration of migrations) {
    if (migration.version <= currentVersion) continue

    withTransaction(db, () => {
      migration.up(db)
      db.exec(`PRAGMA user_version = ${migration.version}`)
    })

    currentVersion = migration.version
  }
}
