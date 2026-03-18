# @imbytecat/em2

EM2 周报自动化 CLI & MCP Server。支持直接命令行操作，也可作为 MCP Server 供 AI 客户端（Claude Desktop、Cursor 等）调用。

## 快速使用

无需安装，通过 `npx` / `bunx` 直接运行：

```bash
# MCP stdio 模式（Claude Desktop / Cursor 配置用）
npx @imbytecat/em2 mcp stdio

# MCP HTTP 模式
npx @imbytecat/em2 mcp http --port 3000

# 当 CLI 使用
npx @imbytecat/em2 week-report list
```

## 环境变量

```bash
EM2_BASE_URL=https://ittcwx.gass.ac.cn:28443   # 有默认值，可不设
EM2_USERNAME=your-username
EM2_PASSWORD=your-password
CJY_USER=your-cjy-user
CJY_PASS=your-cjy-pass
CJY_SOFTID=your-cjy-softid
```

## MCP 客户端配置

### Claude Desktop / Cursor

在配置文件中添加：

```json
{
  "mcpServers": {
    "em2": {
      "command": "npx",
      "args": ["-y", "@imbytecat/em2", "mcp", "stdio"],
      "env": {
        "EM2_USERNAME": "your-username",
        "EM2_PASSWORD": "your-password",
        "CJY_USER": "your-cjy-user",
        "CJY_PASS": "your-cjy-pass",
        "CJY_SOFTID": "your-cjy-softid"
      }
    }
  }
}
```

## CLI 命令

```bash
em2 auth login                              # 登录
em2 auth status                             # 查看会话状态

em2 week-report list                        # 表格展示周报列表
em2 week-report list --json                 # JSON 格式输出（AI agent 友好）
em2 week-report get <id>                    # 查看周报详情（精简 JSON）
em2 week-report get latest                  # 查看最新一条周报
em2 week-report create --input payload.json # 创建周报
em2 week-report update <id> --input p.json  # 更新周报
em2 week-report delete <id1> <id2>          # 删除周报
em2 week-report submit <id1> <id2>          # 提交审核

em2 mcp stdio                               # MCP stdio 模式
em2 mcp http --host 127.0.0.1 --port 3000   # MCP HTTP 模式
```

## 数据格式（days）

CLI 和 MCP 统一使用 **per-day** 格式。每天包含 `schedule`（安排）和 `execution`（完成情况），key 为 `"1"`~`"7"`（周一~周日）。

示例 `payload.json`：

```json
{
  "days": {
    "1": { "schedule": "接口联调", "execution": "完成接口联调" },
    "2": { "schedule": "修复问题", "execution": "已修复主要问题" },
    "5": { "schedule": "回归验证", "execution": "全部通过" }
  }
}
```

可选指定年份和周次（默认为当前周）：

```json
{
  "year": 2026,
  "week": 12,
  "days": {
    "1": { "schedule": "安排", "execution": "完成" }
  }
}
```

## 输出格式

**列表**（默认表格）：

```
共 102 条（第 1 页，每页 10 条）

ID                                标题                    周次      日期范围         状态    更新时间
────────────────────────────────  ──────────────────────  ────────  ─────────────  ──────  ───────────
2c9806839cf2bdc3019cf4f9a0100f60  2026年-第11周工作周报    2026-W11  03/09 ~ 03/15  已审核  03/14 10:28
```

**详情**（精简 JSON）：

```json
{
  "id": "2c9806839cf2bdc3019cf4f9a0100f60",
  "title": "2026年 - 第11周工作周报",
  "year": 2026,
  "week": 11,
  "dateRange": "03/09 ~ 03/15",
  "status": "已审核",
  "days": {
    "1": { "schedule": "接口联调", "execution": "完成接口联调" },
    "2": { "schedule": "修复问题", "execution": "已修复3个bug" }
  },
  "updatedAt": "03/14 10:28"
}
```

## 本地开发

```bash
bun install        # 安装依赖

bun run cli        # 直接运行 CLI（通过 Bun 执行源码）
bun run mcp        # MCP stdio 模式
bun run mcp:http   # MCP HTTP 模式
bun run build      # tsdown 构建 → dist/cli.mjs
bun run build:bin  # Bun 编译独立二进制 → dist/em2
bun run check      # Biome lint + format
bun run typecheck  # tsc --noEmit
bun test           # 运行测试
```

## License

MIT
