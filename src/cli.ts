#!/usr/bin/env bun
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from '@/app/server'

const server = createServer()
const transport = new StdioServerTransport()

await server.connect(transport)
