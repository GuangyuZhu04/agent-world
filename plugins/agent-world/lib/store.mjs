import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'

export const states = ['working', 'waiting', 'done', 'idle', 'error']
export const sources = ['Codex', 'dsh', 'Local']
export const clean = (value, limit = 100) =>
  typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, limit)
    : ''

// One private, bounded spool per OS user. Plugins never need a running web server.
export function openStore(home = process.env.AGENT_WORLD_HOME, now = Date.now) {
  const dir = resolve(home || resolve(homedir(), '.agent-world'))
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(resolve(dir, 'activity.sqlite'))
  db.exec(`
    PRAGMA busy_timeout=750;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      agent TEXT NOT NULL, at INTEGER NOT NULL, payload TEXT NOT NULL,
      media TEXT, image BLOB
    );
    CREATE INDEX IF NOT EXISTS history ON events(agent, seq DESC);
    CREATE INDEX IF NOT EXISTS pictures ON events(seq DESC) WHERE image IS NOT NULL;
    CREATE TRIGGER IF NOT EXISTS prune AFTER INSERT ON events BEGIN
      DELETE FROM events WHERE seq <= NEW.seq - 5000;
      UPDATE events SET image=NULL, media=NULL WHERE image IS NOT NULL AND seq <= (
        SELECT seq FROM events WHERE image IS NOT NULL ORDER BY seq DESC LIMIT 1 OFFSET 32
      );
    END;
  `)
  const insert = db.prepare('INSERT INTO events (agent, at, payload, media, image) VALUES (?, ?, ?, ?, ?)')
  const latest = db.prepare('SELECT coalesce(max(seq),0) AS revision FROM events')
  const history = db.prepare(`
    SELECT seq, agent, at, payload, media FROM events
    WHERE agent=? ORDER BY seq DESC
  `)
  const recent = db.prepare(`
    SELECT agent, min(seq) AS first, max(seq) AS last FROM events
    GROUP BY agent ORDER BY last DESC LIMIT 180
  `)
  const media = db.prepare('SELECT media, image FROM events WHERE seq=? AND image IS NOT NULL')
  function append(e, picture) {
    if (
      !sources.includes(e.source) ||
      !clean(e.id, 180) ||
      (e.status != null && !states.includes(e.status))
    )
      throw new Error('Invalid source, id or status')
    if (
      picture &&
      (!['image/png', 'image/jpeg', 'image/webp'].includes(picture.mime) ||
        !(picture.bytes instanceof Uint8Array) ||
        picture.bytes.length > 2 * 1024 * 1024)
    )
      throw new Error('Only PNG, JPEG or WebP up to 2 MiB are allowed')
    const event = {
      id: clean(e.id, 180),
      source: e.source,
      name: clean(e.name, 36),
      role: clean(e.role, 48),
      model: clean(e.model, 60),
      parent: clean(e.parent, 180),
      status: e.status ?? null,
      kind: clean(e.kind, 40) || 'note',
      title: clean(e.title, 120) || '更新活动',
      detail: clean(e.detail, 600),
      task: clean(e.task, 180),
      tool: clean(e.tool, 70),
      tokens: Number.isSafeInteger(e.tokens) && e.tokens >= 0 ? e.tokens : null,
    }
    const key = event.source + ':' + event.id
    return insert.run(key, now(), JSON.stringify(event), picture?.mime ?? null, picture?.bytes ?? null)
      .lastInsertRowid
  }
  function snapshot() {
    // Keep seats stable when tasks update. Only recompute on a new event.
    const agents = recent
      .all()
      .sort((a, b) => a.first - b.first)
      .map((row) => {
        const log = history.all(row.agent).map(({ seq, at, payload, media }) => ({
          ...JSON.parse(payload),
          seq,
          at,
          image: media ? '/api/images/' + seq : null,
        }))
        const { source, id, at } = log[0]
        const pick = (key) => log.find((e) => e[key])?.[key]
        const turn = log.find((e) => e.kind === 'start')
        const turnLog = turn ? log.slice(0, log.indexOf(turn) + 1) : log
        const usage = turnLog.filter((e) => e.tokens != null)
        const lastStatus = log.find((e) => e.status)
        const closed = log.find((e) => e.kind === 'close')
        let status = lastStatus?.status || 'idle'
        if (closed && closed.seq > lastStatus?.seq && ['working', 'waiting'].includes(status))
          status = 'idle'
        return {
          key: row.agent,
          source,
          id,
          at,
          status,
          name: pick('name') || source + ' ' + id.slice(-4),
          role: pick('role') || '智能体',
          parent: pick('parent'),
          model: pick('model'),
          task: pick('task') || log[0].title,
          since: turn?.at ?? log.at(-1).at,
          tools: turnLog.filter((e) => e.kind === 'call').length,
          tokens: usage.length ? usage.reduce((n, e) => n + e.tokens, 0) : null,
          log: log.slice(0, 48),
        }
      })
    return agents
  }
  return {
    append,
    snapshot,
    revision: () => latest.get().revision,
    image: (seq) => media.get(seq),
    close: () => db.close(),
  }
}
