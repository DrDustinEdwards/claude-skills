// Wiring tests for register.js, run with `claude plugin test` from this folder. The
// decisions themselves (patterns, command parsing) are tested under plain
// `node --test` in the repo's test/ folder. CI runs both.
import { expect, test } from 'claude-code/testing'

const GOOD_KEY = 'capsid_' + 'a1b2c3d4'.repeat(8)

function stubSession($: any, on: any, calls: string[][] = []) {
  on('session.cwd', () => ({ value: 'C:\\w\\wt' }))
  on('ui.log', () => ({ value: undefined }))
  return calls
}

test('a force push is refused and never reaches the tool', async ($, on) => {
  stubSession($, on)
  let ran = false
  on('tool.call', () => {
    ran = true
    return { result: 'pushed' }
  })
  const out: any = await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
  expect(out.deny).toMatch(/Force pushes are not allowed/)
  expect(ran).toBe(false)
})

test('a planted key in a tool result never reaches the model', async ($, on) => {
  stubSession($, on)
  on('tool.call', () => ({ result: 'token is ' + GOOD_KEY + ' ok' }))
  const out: any = await $.tool.call({ tool: 'Bash', command: 'echo hello' })
  expect(JSON.stringify(out)).not.toContain('a1b2c3d4')
  expect(JSON.stringify(out)).toContain('[REDACTED:capsid-key]')
})

test('reading a key file is refused, checking it exists is not', async ($, on) => {
  stubSession($, on)
  on('tool.call', () => ({ result: 'True' }))
  const read: any = await $.tool.call({ tool: 'Read', file_path: 'C:\\Users\\email\\.capsid\\agent-claude-skills-driver.key' })
  expect(read.deny).toMatch(/never read into a session/)
  const cat: any = await $.tool.call({ tool: 'Bash', command: 'cat ~/.capsid/agent-seat.key' })
  expect(cat.deny).toMatch(/never read into a session/)
  const exists: any = await $.tool.call({ tool: 'PowerShell', command: 'Test-Path "C:\\Users\\email\\.capsid\\agent-claude-skills-driver.key"' })
  expect(exists.deny).toBeUndefined()
})

test('a recursive delete of a tree holding a node_modules junction is refused', async ($, on) => {
  stubSession($, on)
  let ran = false
  on('tool.call', () => {
    ran = true
    return { result: 'deleted' }
  })
  on('process.run', ($, e: any) => {
    const argv: string[] = e.argv
    if (argv[0] === 'node' && argv[1].endsWith('/hooks/junctions.mjs') && argv[2] === 'C:\\w\\wt') return { value: { exitCode: 0, stdout: '{"link":"C:\\\\w\\\\wt\\\\node_modules"}\n', stderr: '' } }
    return { value: { exitCode: 1, stdout: '', stderr: 'unexpected' } }
  })
  const out: any = await $.tool.call({ tool: 'Bash', command: 'rm -rf C:/w/wt' })
  expect(out.deny).toMatch(/holds a node_modules junction/)
  expect(out.deny).toMatch(/rmdir/)
  expect(ran).toBe(false)
})

test('a recursive delete with no junction under it goes through', async ($, on) => {
  stubSession($, on)
  on('tool.call', () => ({ result: 'deleted' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '{"link":null}\n', stderr: '' } }))
  const out: any = await $.tool.call({ tool: 'Bash', command: 'rm -rf C:/w/wt' })
  expect(out.deny).toBeUndefined()
})
