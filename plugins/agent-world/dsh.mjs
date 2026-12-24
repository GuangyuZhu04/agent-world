import { openStore } from './lib/store.mjs'
import { dshEvent } from './lib/adapters.mjs'
import { dashboardRoutes } from './lib/dashboard.mjs'

export const name = 'agent-world'

export function apply(ctx) {
  let store
  const getStore = () => (store ??= openStore())
  let warned = false
  ctx.on(
    'session/event',
    (session, event) => {
      try {
        const entry = dshEvent(session, event, process.env.AGENT_WORLD_TEXT === '1')
        if (!entry) return
        getStore().append(entry)
      } catch {
        // Observability must never abort an agent turn.
        if (!warned) ctx.logger?.warn('Agent World could not write activity. Check AGENT_WORLD_HOME.')
        warned = true
      }
    },
    { global: true },
  )
  ctx.effect(() => () => store?.close())

  // Non-Web profiles keep recording even when no HTTP carrier is installed.
  ctx.inject(['webServer'], (web) => {
    const path = '/agent-world'
    const routes = dashboardRoutes(getStore, path)
    web.effect(() => routes.close)
    web.effect(() =>
      web.webServer.register({
        kind: 'prefix',
        path,
        auth: 'required',
        handler(req, res, peer) {
          // Shared-session viewers must never receive other sessions or Codex activity.
          if (peer?.principal.kind !== 'owner' || peer.signal.aborted) {
            res.writeHead(403).end('Forbidden')
            return
          }
          return routes.handle(req, res, peer.signal)
        },
      }),
    )
  })
}
