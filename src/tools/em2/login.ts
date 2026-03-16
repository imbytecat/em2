import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { errorResult, textResult } from '@/app/result'
import { getCurrentSession, refreshLogin } from '@/app/session'
import { isSessionAlive } from '@/domains/em2/auth/client'

export function registerEM2LoginTool(server: McpServer) {
  server.registerTool(
    'em2_login',
    {
      description:
        '登录 EM2 系统。自动处理验证码，无需手动输入。如果已有有效 session 则跳过登录。',
      inputSchema: {},
    },
    async () => {
      try {
        const currentSession = getCurrentSession()
        if (
          currentSession?.loggedIn &&
          (await isSessionAlive(currentSession))
        ) {
          return textResult(`✅ 已登录 EM2（用户: ${currentSession.username}）`)
        }
        const session = await refreshLogin()
        return textResult(`✅ 已登录 EM2（用户: ${session.username}）`)
      } catch (error) {
        return errorResult(
          `❌ ${error instanceof Error ? error.message : String(error)}`,
        )
      }
    },
  )
}
