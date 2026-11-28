import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Windows 盘符大小写不一致会让 Vite 把同一个模块加载两次，
// 测试文件里的 describe/expect 会和测试运行器使用不同的实例。
// 统一用大写盘符作为工作目录启动 Vitest，避免这个路径大小写问题。
const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const normalizedRoot = projectRoot.replace(/^[a-z]:/, (drive) =>
  drive.toUpperCase()
)
const vitestBin = join(normalizedRoot, 'node_modules', 'vitest', 'vitest.mjs')

const rawArgs = process.argv.slice(2)
const isWatch = rawArgs.includes('--watch')
const args = [
  vitestBin,
  ...(isWatch ? [] : ['run']),
  ...rawArgs.filter((arg) => arg !== '--watch')
]

const result = spawnSync(process.execPath, args, {
  cwd: normalizedRoot,
  env: process.env,
  stdio: 'inherit'
})

if (result.error) {
  console.error(result.error)
  process.exit(1)
}

process.exit(result.status ?? 1)
