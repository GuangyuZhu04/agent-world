// Whitelist what crosses the host boundary. No transcripts, arguments, paths,
// reasoning or command output are serialized by either adapter.
function textOnly(blocks) {
  if (!Array.isArray(blocks)) return ''
  return blocks
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join(' ')
}

export function codexEvent(p, includeText = false) {
  if (!p?.session_id) return
  const sub = p.agent_id && p.agent_id !== p.session_id
  const base = {
    source: 'Codex',
    id: sub ? p.agent_id : p.session_id,
    model: p.model,
    parent: sub ? p.session_id : undefined,
    role: sub ? p.agent_type || '子智能体' : '主智能体',
  }
  const tool = p.tool_name || '工具'
  switch (p.hook_event_name) {
    case 'SessionStart':
      return { ...base, status: 'idle', title: '会话已连接', kind: 'connect' }
    case 'UserPromptSubmit':
      return {
        ...base,
        status: 'working',
        title: '接收新任务',
        kind: 'start',
        task: (includeText && p.prompt) || '处理 Codex 请求',
      }
    case 'SubagentStart':
      if (sub) return { ...base, status: 'working', title: '接收委派', kind: 'start', task: '执行子任务' }
      break
    case 'PostModelRequest': {
      const usage = p.token_usage
      // Cached input and reasoning are subsets of input and output.
      const tokens =
        usage?.total_tokens ??
        usage?.totalTokens ??
        (usage &&
          (usage.input_tokens ?? usage.inputTokens ?? 0) + (usage.output_tokens ?? usage.outputTokens ?? 0))
      if (p.status === 'failed')
        return { ...base, kind: 'warning', title: '模型请求失败', status: 'error', tokens }
      if (p.status === 'cancelled')
        return { ...base, kind: 'warning', title: '模型请求已取消', status: 'idle', tokens }
      return { ...base, kind: 'reply', title: '收到模型回复', status: 'working', tokens }
    }
    case 'PermissionRequest':
      return { ...base, status: 'waiting', title: '等待授权', tool }
    case 'PreToolUse':
      return { ...base, status: 'working', title: '调用工具', tool, kind: 'call' }
    case 'PostToolUse': {
      const result = p.tool_response
      const failed = result?.isError === true || result?.is_error === true || Number(result?.exit_code) > 0
      return {
        ...base,
        status: 'working',
        kind: failed ? 'warning' : 'result',
        tool,
        title: failed ? '工具返回错误' : '收到工具结果',
      }
    }
    case 'Stop':
    case 'SubagentStop':
      return {
        ...base,
        status: 'done',
        kind: 'finish',
        title: '本轮结束',
        detail: includeText ? p.last_assistant_message : '',
      }
    case 'Interrupt':
      return { ...base, status: 'idle', title: '任务已中断' }
    case 'SessionEnd':
      return { ...base, title: '会话已关闭', kind: 'close' }
  }
}

export function dshEvent(session, event, includeText = false) {
  const { id, header = {} } = session
  const sub = header.origin === 'subagent' || header.delegationDepth > 0
  const base = {
    id,
    source: 'dsh',
    parent: header.parentSession,
    name: header.agentPreset ? header.agentPreset + ' ' + id.slice(-4) : '',
    role: sub ? '子智能体' : '主智能体',
  }
  const d = event.data || {}
  switch (event.type) {
    case 'turn/start':
      return { ...base, status: 'working', kind: 'start', title: '开始新一轮任务', task: '处理 dsh 请求' }
    case 'user/message':
      if (includeText && (!d.source || d.source.kind === 'user'))
        return { ...base, title: '接收任务', task: textOnly(d.content) }
      break
    case 'tool/call':
      return { ...base, kind: 'call', tool: d.name, title: '调用工具', status: 'working' }
    case 'tool/result':
      return {
        ...base,
        kind: d.message?.isError ? 'warning' : 'result',
        tool: d.message?.name,
        title: d.message?.isError ? '工具返回错误' : '收到工具结果',
        status: 'working',
      }
    case 'assistant/message': {
      const u = d.usage
      const tokens =
        u &&
        [u.inputTokens, u.outputTokens, u.cacheReadTokens, u.cacheWriteTokens].reduce(
          (n, x) => n + (x || 0),
          0,
        )
      return {
        ...base,
        title: '生成回复',
        kind: 'reply',
        tokens,
        detail: includeText ? textOnly(d.message?.content) : '',
      }
    }
    case 'turn/end': {
      const [status, title] = {
        completed: ['done', '本轮完成'],
        blocked: ['waiting', '任务受阻'],
        aborted: ['idle', '任务已取消'],
        interrupted: ['idle', '任务已中断'],
        'max-tokens': ['error', '达到输出上限'],
      }[d.reason?.kind] || ['error', '本轮异常结束']
      return { ...base, kind: 'finish', title, status }
    }
  }
}
