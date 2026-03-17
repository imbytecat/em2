import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { APP_NAME, APP_VERSION } from '@/shared/config/app'
import { registerEM2LoginTool } from '@/tools/em2/login'
import { registerWeekReportTools } from '@/tools/em2/week-report'

export function createMcpServer() {
  const server = new McpServer({ name: APP_NAME, version: APP_VERSION })

  registerEM2LoginTool(server)
  registerWeekReportTools(server)

  return server
}
