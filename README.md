# Agent World

用一间像素办公室查看 **Codex 与 DeepSeek Harness（dsh）** 的工作进度。一个会话或子智能体占一个工位，每层六个工位。点击角色就能查看当前任务、工具活动、已报告的 token 用量和手动附加的快照。

![Agent World 办公室演示，六个工位与 Mira 的任务快照](docs/office.png)

[列表视图](docs/list.png) · [手机布局](docs/mobile.png) · [事件映射与隐私](docs/integration.md) · [MIT 许可证](LICENSE)

## 在 DSH 内使用

插件声明兼容 DSH **0.3.x**（从 `0.3.0-rc.4` 起）和 **0.4.x**，包括 `0.4.0` 的候选版与正式版。需要 pnpm 和满足 DSH 要求的 Node.js，建议使用 24 LTS（24.22.3 或更高的 24.x 版本）。在仓库根目录安装到 Web 配置。

```sh
dsh plugin --profile web add .
dsh web
```

如果 DSH Web 已在运行，请先退出旧进程再启动，并刷新原标签页。点击左侧栏的 **Agent World**，办公室会在当前主面板打开，无需运行 `npm start` 或另开网址。左上角的返回箭头可回到原会话。

![Agent World 跟随 DSH Web 的浅色外观，图中为演示数据](docs/dsh.png)

- 默认显示「本机实时」。首次打开会看到空办公室，发起新任务后自动显示工位。右上角可随时切换到「演示模式」。
- 外观默认**跟随 DSH**，切换深浅色时办公室和列表会同步更新。点击看板右上角的齿轮，或打开 **DSH 设置 → Agent World → 外观**，可单独固定为「浅色」或「深色」。选择立即生效，只影响 Agent World。浏览器会分别记住每个 DSH 访问地址的偏好。
- 关闭面板后仍会记录新活动。DSH 和 Codex 可以分别安装，使用同一数据目录时可在面板中同时查看两个来源。
- `add .` 会链接当前目录，请保留仓库。之前用这种方式安装的用户，更新同一目录的代码后重启 DSH Web 即可。也可运行 `npm pack` 后执行 `dsh plugin --profile web add ./dsh-agent-world-0.4.1.tgz` 安装独立包。
- 检查安装可运行 `dsh --profile web --dump-config` 并查找 `dsh-agent-world`。卸载用 `dsh plugin --profile web remove dsh-agent-world`。其他 profile 需包含 Web 界面才能展示面板，无 Web 服务时仍可记录事件。

## 给智能体改名

点击工位选中智能体，再点带铅笔的名牌。也可以在「智能体详情」里点名字旁的铅笔，或按 **F2**。输入新名字后按 **Enter** 保存，按 **Esc** 取消。再次打开改名窗口，可以选择「恢复原名」。

![在智能体改名窗口修改显示名称或恢复原名](docs/rename.png)

新名字会显示在工位、列表、详情和快照标题中。列表可以用新名字或原名搜索。换楼层或筛选后，名字仍跟着同一个智能体。改名只影响 Agent World，原会话和活动记录保持不变。

浏览器按访问地址保存名字，刷新页面或重新打开 DSH 面板后仍然有效。演示和本机实时的名字各自独立。禁用本地存储时，改名只在当前页面生效。

## 独立看板（可选）

单独使用 Codex 或只想体验界面时，可以运行本地看板。独立看板只用 Node.js 22.13+ 的内置模块，无需安装 npm 依赖或提供模型密钥。

```sh
git clone https://github.com/GuangyuZhu04/agent-world.git
cd agent-world
npm start
```

打开 [http://127.0.0.1:4317](http://127.0.0.1:4317)。首次启动且没有本机记录时，会展示 12 个虚构智能体。收到第一条真实事件后自动切入本机视图。也可以在右上角手动切换，两个视图的数据彼此独立。

- 选择工位或按左右方向键切换智能体。点击右侧快照可以放大，按 Esc 关闭。
- 用楼层箭头翻页，在底部按状态筛选。放大后可拖动场景，点击百分比复位。
- 切换到「智能体列表」可搜索名称、角色、任务、来源或 ID。
- 独立看板和离线演示默认跟随系统外观，也可通过右上角的齿轮切换。浏览器禁用本地存储时，选择仅在当前页面生效。
- 执行 `npm run demo` 生成 `dist/agent-world.html`，可离线打开。这个文件只有演示数据。

## 连接 Codex（可选）

从仓库根目录执行以下命令。活动可在 DSH 内嵌面板或独立看板中查看。

```sh
codex plugin marketplace add .
codex plugin add agent-world@agent-world-local
```

重新打开 Codex，使用 `/hooks` 检查并信任 Agent World 的命令钩子。安装本身不会授予信任。如果插件更新后钩子发生变化，请再次审阅。发起新任务，然后在看板右上角选「本机实时」。

插件还提供 `agent-world` 技能，可要求 Codex「打开 Agent World，查看当前智能体活动」。宿主需要支持本地插件市场和生命周期钩子，并能在执行环境中找到 Node.js。

卸载时运行 `codex plugin remove agent-world@agent-world-local`。若不再使用此插件市场，可执行 `codex plugin marketplace remove agent-world-local`。

## 试一条活动

下面的命令创建本地示例工位，并把仓库自带的演示图作为完成快照。它们不会调起 AI 或执行被观察的任务。

```sh
npm run record -- --id art-01 --name Mira --role 视觉设计 --status working --task "调整场景配色" --title "开始绘制"
npm run record -- --id art-01 --status done --title "完成预览" --image docs/office.png
```

为真实会话补充快照时，从详情的「会话信息」复制 ID，向 `record` 同时传入 `--source Codex` 或 `--source dsh` 和 `--id`。省略 `--status` 会保留原有状态。支持 PNG、JPEG 和 WebP，单张上限 2 MiB。完整参数见 `npm run record -- --help`。

## 数据与边界

默认只记录状态、来源、会话标识、角色、模型、工具名、时间与宿主提供的用量。默认关闭消息文本采集，快照需要手动指定。若希望显示任务内容，请先阅读[隐私说明](docs/integration.md#本机数据)，再为需要的宿主设置 `AGENT_WORLD_TEXT=1`。

| 配置 | 默认值 | 作用 |
| --- | --- | --- |
| `AGENT_WORLD_HOME` | `~/.agent-world` | 本机数据目录。插件和看板应使用同一绝对路径 |
| `AGENT_WORLD_PORT` | `4317` | 仅用于独立看板，只监听 `127.0.0.1` |
| `AGENT_WORLD_TEXT` | 关闭 | 在启动宿主前设为 `1`，允许保存截断的任务和回复文本 |

当前版本用于观察活动。派发任务、批准工具调用和终止进程仍在各自宿主内完成。不同电脑、容器或云端沙箱不会自动同步。没有用量报告时会省略 token 指标，不估算费用。

## 开发与验证

```sh
npm test
npm ci
npx playwright install chromium
npm run test:ui
npm run test:hosts
```

- `npm test` 只需 Node，测试事件映射、隔离、存储上限、媒体、本机接口和 DSH 访问权限。
- `test:ui` 使用 Playwright 验证七种视口以及外观切换与保存、改名和恢复、搜索、楼层切换、实时刷新和离线演示。已有 Chromium 时可通过 `CHROMIUM_PATH` 指定路径。
- `test:hosts` 需要 Playwright、Chromium、Codex CLI、dsh 与 pnpm。它在临时目录中创建独立配置，用 Codex 的 `hooks/list` 验证插件发现，并向安装后的脚本输入样例事件。随后通过 DSH Web 的会话存储写入合成轮次，在 Chromium 中验证侧边栏、主题跟随、插件设置、智能体改名、实时快照、搜索、返回会话和窄屏显示。可用 `npm run test:hosts -- ./dsh-agent-world-0.4.1.tgz` 验证打包安装。测试不会修改用户的钩子信任设置或请求模型。
- `npm run dev` 在服务端代码变化时重启看板。前端文件刷新页面即可生效。仅演示用的 `npm run preview` 在端口 3000 监听所有网卡，只提供内嵌样例，不读取数据库。

已在 Linux、Node.js 24.22.3、Codex CLI 0.172.0-alpha.2、DSH `0.3.0-rc.4` 和 `0.4.0-rc.1` 上验证。DSH `0.4.0` 正式版已通过版本声明检查，实际运行情况待发布后验证。

## 参考

- [B 站视频 BV1HmUUzLE8E](https://www.bilibili.com/video/BV1HmUUzLE8E) 的办公室布局、楼层选择、列表和快照交互。
- [geezerrrr/agent-town](https://github.com/geezerrrr/agent-town) 的工位绑定、任务状态和事件分发思路。
- [Codex 插件](https://developers.openai.com/codex/plugins/build/) 与 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的宿主接口。

仓库中的办公室、头像、城市天际线和海岸插画均为代码绘制的原创素材。没有打包参考视频、第三方游戏资源或 Agent Town 的源码。
