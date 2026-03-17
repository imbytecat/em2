# em2-cli

`em2` 是一个基于 Bun 的 EM2 自动化 CLI 工具，支持可选的 MCP 模式。

它的主要使用方式包括：

- 直接通过 CLI 执行登录、周报查询、周报创建、更新、提交等操作
- 通过 `em2 mcp stdio` 以 MCP stdio 模式运行，供本地宿主调用
- 通过 `em2 mcp http` 以 Streamable HTTP 模式运行，供远程或服务化场景接入

## 安装

在仓库根目录执行：

```bash
bun install
```

开发时直接查看 CLI：

```bash
bun src/cli.ts --help
```

构建独立二进制：

```bash
bun run build
./dist/em2 --help
```

## 环境变量

登录 EM2 需要以下环境变量：

```bash
EM2_BASE_URL=https://ittcwx.gass.ac.cn:28443
EM2_USERNAME=your-username
EM2_PASSWORD=your-password
CJY_USER=your-cjy-user
CJY_PASS=your-cjy-pass
CJY_SOFTID=your-cjy-softid
```

说明：

- `EM2_BASE_URL` 有默认值，可以不显式设置
- 其余变量为登录所必需

## 常用命令

查看 CLI 帮助：

```bash
bun run cli --help
```

登录并刷新本地缓存会话：

```bash
bun run cli auth login
```

查看当前登录状态：

```bash
bun run cli auth status
```

查询周报列表：

```bash
bun run cli week-report list --page 1 --limit 10
```

查看某条周报详情：

```bash
bun run cli week-report get REPORT_ID
```

启动 MCP stdio 模式：

```bash
bun run mcp
```

启动 MCP HTTP 模式：

```bash
bun run mcp:http -- --host 127.0.0.1 --port 3000
```

说明：

- 服务根路径 `/` 只返回一段简短的元信息 JSON，方便确认服务已经启动
- MCP 客户端真正应连接的 endpoint 是 `http://127.0.0.1:3000/mcp`

## 创建/更新周报

如果只是补一个简单字段，可以直接用命令行参数：

```bash
bun run cli week-report update REPORT_ID --week-summary "补充说明"
```

如果内容较多，推荐使用 `--input <file>` 传入 JSON 文件。

示例 `payload.json`：

```json
{
  "year": 2026,
  "week": 12,
  "thisWeekSchedules": {
    "1": "接口联调",
    "2": "修复问题",
    "5": "回归验证"
  },
  "thisWeekExecutions": {
    "1": "完成接口联调",
    "2": "已修复主要问题",
    "5": "完成回归验证"
  },
  "nextWeekSchedules": {
    "1": "准备发布",
    "2": "整理文档"
  },
  "inheritLastWeekPlan": false,
  "weekSummary": "本周完成联调与修复",
  "projectProgress": "项目进入回归阶段"
}
```

通过文件创建周报：

```bash
bun run cli week-report create --input payload.json
```

通过文件更新周报，并额外覆盖一个字段：

```bash
bun run cli week-report update REPORT_ID --input payload.json --week-summary "重新提交前补充说明"
```

补充说明：

- 命令行里显式传入的数值/文本字段会覆盖 `--input` 里的对应值
- 如果 `payload.json` 里已经有 `inheritLastWeekPlan: true`，而命令行没有传 `--inherit-last-week-plan`，则会保留文件里的值

## 脚本说明

```bash
bun run cli       # 直接运行 CLI
bun run dev       # MCP stdio 开发 watch 模式
bun run dev:mcp   # 显式的 MCP stdio watch 模式
bun run mcp       # 单次启动 MCP stdio 模式
bun run mcp:http  # 启动 MCP HTTP 模式
bun run build     # 构建 dist/em2
bun run check     # 运行 biome check --write .
bun run typecheck # 运行 tsc --noEmit
bun test          # 运行测试
```

## 设计说明

- CLI 是主产品形态
- MCP 是辅助接入模式，对应 `em2 mcp stdio` / `em2 mcp http`
- Session 会持久化到本地 `env-paths` 计算出的应用数据目录中
