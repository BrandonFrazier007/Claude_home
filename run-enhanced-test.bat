@echo off
echo ========================================
echo Enhanced Sequential Thinking MCP Server Test
echo ========================================

echo.
echo [1/3] Installing test dependencies...
npm install --package-lock-only --no-save @modelcontextprotocol/sdk

echo.
echo [2/3] Building the Enhanced Sequential Thinking server...
cd sequential-thinking-mcp
call npm run build
cd ..

echo.
echo [3/3] Running comprehensive test suite...
node test-enhanced-sequential-thinking.js

echo.
echo Test completed! Check the output above for results.
pause