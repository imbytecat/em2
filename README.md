# @imbytecat/em2

EM2 周报自动化 CLI & MCP Server。支持直接命令行操作，也可作为 MCP Server 供 AI 客户端（Claude Desktop、Cursor 等）调用。

验证码通过 Tesseract.js 本地 OCR 识别，无需第三方付费服务，只需 EM2 账号即可使用。

## 快速使用

无需安装，通过 `npx` / `bunx` 直接运行：

```bash
npx @imbytecat/em2 auth login
npx @imbytecat/em2 week-report list
```

## 环境变量

```bash
EM2_BASE_URL=https://ittcwx.gass.ac.cn:28443   # 有默认值，可不设
EM2_USERNAME=your-username
EM2_PASSWORD=your-password
```

## MCP 客户端配置

在 Claude Desktop / Cursor 配置文件中添加：

```json
{
  "mcpServers": {
    "em2": {
      "command": "npx",
      "args": ["-y", "@imbytecat/em2", "mcp", "stdio"],
      "env": {
        "EM2_USERNAME": "your-username",
        "EM2_PASSWORD": "your-password"
      }
    }
  }
}
```

## CLI 命令

```bash
em2 auth login                              # 登录
em2 auth status                             # 查看会话状态

em2 week-report list                        # 表格展示（默认）
em2 week-report list --json                 # JSON 输出
em2 week-report get <id>                    # 查看详情
em2 week-report get latest                  # 最新一条
em2 week-report create --input payload.json # 创建周报
em2 week-report update <id> --input p.json  # 更新周报
em2 week-report delete <id1> <id2>          # 删除
em2 week-report submit <id1> <id2>          # 提交审核

em2 mcp stdio                               # MCP stdio 模式
em2 mcp http --host 127.0.0.1 --port 3000   # MCP HTTP 模式
```

## 数据格式

CLI 和 MCP 统一使用 per-day 格式，key 为 `"1"` 到 `"7"`（周一到周日）：

```json
{
  "days": {
    "1": { "schedule": "接口联调", "execution": "完成接口联调" },
    "2": { "schedule": "修复问题", "execution": "已修复主要问题" }
  }
}
```

可选指定年份和周次（默认当前周）：

```json
{ "year": 2026, "week": 12, "days": { "1": { "schedule": "安排", "execution": "完成" } } }
```

## 本地开发

```bash
bun install        # 安装依赖
bun run cli        # 直接运行 CLI（通过 Bun 执行源码）
bun run dev        # MCP HTTP 模式（带 --watch）
bun run build      # tsdown 构建 → dist/cli.mjs
bun run check      # Biome lint + format
bun run typecheck  # tsc --noEmit
bun test           # 运行测试
```

## License

MIT
