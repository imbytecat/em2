import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { loginToEm2 } from '@/app/operations'
import { errorResult, textResult } from '@/app/result'

export function registerEM2LoginTool(server: McpServer) {
  server.registerTool(
    'em2.auth.login',
    {
      description:
        '登录 EM2 系统。自动处理验证码，无需手动输入。如果已有有效 session 则跳过登录。',
      inputSchema: {},
    },
    async () => {
      try {
        const result = await loginToEm2()
        return textResult(`✅ 已登录 EM2（用户: ${result.username}）`)
      } catch (error) {
        return errorResult(
          `❌ ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    },
  )
}
