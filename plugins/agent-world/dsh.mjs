import { openStore } from './lib/store.mjs'
import { dshEvent } from './lib/adapters.mjs'

export const name = 'agent-world'

export function apply(ctx) {
  let store
  let warned = false
  ctx.on(
    'session/event',
    (session, event) => {
      try {
        const entry = dshEvent(session, event, process.env.AGENT_WORLD_TEXT === '1')
        if (!entry) return
        store ??= openStore()
        store.append(entry)
      } catch {
        // Observability must never abort an agent turn.
        if (!warned) ctx.logger?.warn('Agent World could not write activity. Check AGENT_WORLD_HOME.')
        warned = true
      }
    },
    { global: true },
  )
  ctx.effect(() => () => store?.close())
}
