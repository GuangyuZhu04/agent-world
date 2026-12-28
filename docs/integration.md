# 插件接入和事件处理

Codex 钩子和 DSH 会话监听器把事件写入本机 SQLite。DSH 内嵌面板与可选的独立看板读取同一份记录，使用 Server-Sent Events（SSE）接收版本变化通知。关闭面板不会中断记录，插件间无需共享 API 密钥。

```mermaid
flowchart LR
    A[Codex hooks] --> D[(SQLite)]
    B[dsh session/event] --> D
    C[record CLI] --> D
    D --> E[DSH Web 已登录的主机所有者]
    D --> F[可选的本机看板服务]
    E -->|状态、快照与 SSE| G[DSH 内嵌面板]
    F -->|状态、快照与 SSE| H[独立看板]
```

## 宿主适配

| 事件 | Codex | DeepSeek Harness | 结果 |
| --- | --- | --- | --- |
| 开始 | UserPromptSubmit、SubagentStart | turn/start | 新一轮工作，重置本轮用量 |
| 等待 | PermissionRequest | turn/end 的 blocked | 等待中 |
| 调用 | PreToolUse | tool/call | 记录工具名和调用次数 |
| 返回 | PostToolUse | tool/result | 记录返回或工具错误。工具错误不直接判定整轮失败 |
| 用量 | PostModelRequest | assistant/message | 汇总宿主报告的 token |
| 完成 | Stop、SubagentStop | turn/end 的 completed | 已完成 |
| 暂停或中断 | Interrupt、SessionEnd | aborted、interrupted | 空闲，保留已完成标记 |
| 错误 | 模型请求 failed | turn/end 的 error、max-tokens | 异常，收到后续活动时可恢复 |

- Codex 的 [hooks.json](../plugins/agent-world/hooks/hooks.json) 通过插件根目录定位 [capture.mjs](../plugins/agent-world/hooks/capture.mjs)。命令读取 JSON 并返回空对象，不允许、拒绝或改写任何工具调用。输入超过 8 Mi 个字符时跳过该事件。
- dsh 的 [Cordis 配置](../cordis.patch.yml) 在用户选定的 profile 装载 [dsh.mjs](../plugins/agent-world/dsh.mjs)。全局监听器接收已提交的会话事件，卸载时释放数据库连接。
- Web 配置通过 [客户端入口](../plugins/agent-world/dsh-client.js) 注册 `sidebar.panellist` 导航项和 `main` 面板。打开面板时按需加载办公室，在 Shadow DOM 内隔离样式和快捷键。返回会话会关闭实时订阅并清理定时器。
- DSH 的 `settings.section` 与看板齿轮共用[外观设置](../plugins/agent-world/public/appearance.js)。默认读取 `ctx.theme.getTheme().active.colorScheme`，监听 `theme/change`，关闭对应界面时取消监听。固定深浅色只写入当前站点的 `localStorage`（`agent-world.appearance`）。更换浏览器、域名或端口后需单独设置。
- [只读接口](../plugins/agent-world/lib/dashboard.mjs) 挂载到 DSH 已有的 `webServer`，使用相对路径请求活动、快照与面板资源。插件不另开端口，也不在 DSH 下提供可独立打开的 HTML 文档。
- [适配器](../plugins/agent-world/lib/adapters.mjs) 以来源和会话 ID 组合为工位标识。Codex 提供 `agent_id` 时将子智能体单独列出，缺少它的事件按会话归属。dsh 使用 `session.id`，结合 `header.origin`、`delegationDepth` 和 `parentSession` 展示父子关系。
- 显示的状态是最后一条有效事件。宿主被强制终止、钩子跳过或未报告结束时，状态可能滞后。计时从最近一条可用的开始记录计算，历史裁剪后只能反映保留时间段。
- 工位按保留区间内首次出现的顺序排列，每页 6 个。筛选后重新分页。详情最多列出 48 条最近事件，计数按当前轮在存储中保留的全部事件计算。

## 本机数据

默认数据库是 `~/.agent-world/activity.sqlite`，使用 SQLite WAL。最多保留 5,000 条事件和 32 张图片，页面显示最近出现的 180 个智能体。旧图片被移除后，其文字活动保留到事件本身过期。数据库没有应用层加密。请使用只有当前用户可读写的数据目录。

- 默认不保存用户提示、回复正文、命令参数、工作目录、工具输出或推理文本。工具名、会话标识、预设角色、模型名和时间本身也可能敏感。
- [自定义显示名称](../plugins/agent-world/public/names.js)保存在当前站点的 `localStorage`，键为 `agent-world.name.<来源>:<会话或智能体 ID>`，演示数据使用独立的 `demo:` 前缀。同一站点的标签页会同步改名。名称不写入 SQLite 或宿主，清理活动记录后仍会保留。可在改名窗口点「恢复原名」删除对应条目。
- `AGENT_WORLD_TEXT=1` 只影响设置该变量后启动的宿主。允许保存任务开头最多 180 个 UTF-16 代码单元和回复片段最多 600 个。文字可能包含凭据或业务信息。关闭该选项不会自动删除已写入记录。
- `record` 写入你显式指定的文本或快照。图片会按原文件复制，可能包含元数据。看板不会读取桌面、自动截屏或抓取远程图片。
- DSH 内嵌面板沿用宿主登录和来源检查，只允许 DSH 认定的主机所有者读取数据。共享会话的访客没有读取权限。面板会显示同一数据库内的其他会话及手动快照，分享屏幕时请留意。
- 独立看板只开放本机读取接口，采用来源和 Host 检查，不含鉴权系统。同机其他进程可能访问它。请勿将实时服务直接代理到公网。
- 清除记录前先关闭看板和写入它的宿主。确认数据不再需要或已备份后，移走数据目录中的 `activity.sqlite` 以及对应的 `-wal` 和 `-shm` 文件。不要删除共享目录中的其他文件。

## 问题排查

**DSH 侧边栏没有入口。** 确认当前 Web 配置已安装新版插件，执行 `dsh --profile web --dump-config` 查找 `dsh-agent-world`。本地链接安装需要保留原目录。重启 DSH Web，刷新原标签页。取消固定过的入口可在侧边栏「更多」中找到。

**只看到演示。** 在右上角切换到「本机实时」，发起一次新任务。确认两个进程使用相同操作系统用户与数据目录。Codex 中确认钩子已信任。dsh 中检查运行的 profile 是否与安装目标相同。旧会话历史不会自动导入。

**验证数据通道。** 在仓库中运行 `npm run record -- --id hello --name 测试 --status working --title 已连接`。若该工位出现但宿主活动没有出现，检查宿主能否运行 Node 和写入数据目录。若 DSH 面板正在重连，请先检查宿主登录状态和数据目录权限。仅在使用独立看板时，才需要检查 `http://127.0.0.1:4317/api/health`，或改用你配置的端口。

**为何 Codex 使用兼容清单。** 测试的 CLI 能安装根级插件清单，但通过应用服务器读取到的钩子为空。采用 [兼容清单](../plugins/agent-world/.codex-plugin/plugin.json) 后，在相同条件下识别了全部 11 个钩子。升级 CLI 后可用 `npm run test:hosts` 复验。

**宿主在远程环境运行。** 看板与插件需要访问同一份本机数据库。使用 DSH Web 时直接打开其内嵌面板。独立看板可以在宿主所在机器运行，通过你自己的安全端口转发访问。避免在网络共享文件系统上使用 SQLite WAL。
