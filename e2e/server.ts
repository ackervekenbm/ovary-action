// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The built app behind a small proxy of the test's own, so that a test can make the home server unreachable,
// hang it, break one file or put a newer version there, without the address changing.
import { type ChildProcess, spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 'pass' answers, 'down' drops the connection, 'hang' never answers.
type Fate = 'pass' | 'down' | 'hang'

const listen = (server: Server) =>
  new Promise<number>((done) => server.listen(0, () => done((server.address() as AddressInfo).port)))

async function freePort() {
  const server = createServer()
  const port = await listen(server)
  await new Promise((done) => server.close(done))
  return port
}

export async function startServer() {
  const data = mkdtempSync(join(tmpdir(), 'ovary-e2e-'))
  const children: ChildProcess[] = []
  let upstream = 0
  let fate: (path: string) => Fate = () => 'pass'

  const proxy = createServer((incoming, outgoing) => {
    const what = fate(incoming.url!)
    if (what === 'down') return void incoming.socket.destroy()
    if (what === 'hang') return
    const forward = request(
      { port: upstream, path: incoming.url, method: incoming.method, headers: incoming.headers },
      (answer) => {
        outgoing.writeHead(answer.statusCode!, answer.headers)
        answer.pipe(outgoing)
      },
    )
    forward.on('error', () => outgoing.destroy())
    incoming.pipe(forward)
  })
  const url = `http://localhost:${await listen(proxy)}`

  // `build` is what `npm run build` made, `.e2e-next` the newer one `npm run test:e2e` makes beside it.
  async function run(build: 'build' | '.e2e-next') {
    const port = await freePort()
    const env = { ...process.env, PORT: String(port), ORIGIN: url, DATA_DIR: data, BODY_SIZE_LIMIT: '10M' }
    const child = spawn(process.execPath, [build], { env, stdio: 'ignore' })
    children.push(child)
    for (let i = 0; i < 200; i++) {
      if (await fetch(`http://localhost:${port}/healthz`, { headers: { host: new URL(url).host } }).then((r) => r.ok, () => false))
        return void (upstream = port)
      await new Promise((done) => setTimeout(done, 50))
    }
    throw new Error(`${build} did not start`)
  }
  await run('build')

  return {
    url,
    // Which paths fail from now on; without an argument everything is normal again.
    set(next: (path: string) => Fate = () => 'pass') {
      fate = next
      proxy.closeAllConnections()
    },
    down() {
      this.set(() => 'down')
    },
    upgrade: () => run('.e2e-next'),
    // Backup sets on the server.
    sets(): number {
      try {
        return readdirSync(join(data, 'vaults')).length
      } catch {
        return 0
      }
    },
    async dispose() {
      proxy.closeAllConnections()
      proxy.close()
      for (const child of children) child.kill()
      rmSync(data, { recursive: true, force: true })
    },
  }
}
