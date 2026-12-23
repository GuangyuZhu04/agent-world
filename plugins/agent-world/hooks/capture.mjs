import { codexEvent } from '../lib/adapters.mjs'
import { openStore } from '../lib/store.mjs'

let store
try {
  // Drain stdin even for oversized outputs, but do not buffer them indefinitely.
  let data = '',
    size = 0
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    size += chunk.length
    if (size <= 8 * 1024 * 1024) data += chunk
  }
  if (size <= 8 * 1024 * 1024) {
    const event = codexEvent(JSON.parse(data), process.env.AGENT_WORLD_TEXT === '1')
    if (event) {
      store = openStore()
      store.append(event)
    }
  }
} catch {
  process.stderr.write('Agent World: event skipped. Check input or AGENT_WORLD_HOME.\n')
} finally {
  store?.close()
}
// No decisions, automatic approvals or context injection.
process.stdout.write('{}\n')
