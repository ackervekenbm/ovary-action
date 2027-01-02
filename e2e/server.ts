// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The built app behind a small proxy of the test's own, so that a test can make the home server unreachable,
// hang it, break one file or put a newer version there, without the address changing.
import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, get, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 'pass' answers, 'down' drops the connection, 'hang' never answers, 'login' is what a signed-out proxy says, a
// socket is another release answering, and a promise holds the request until it resolves.
type Fate = 'pass' | 'down' | 'hang' | 'login' | { socketPath: string } | Promise<unknown>
export type Release = 'next' | 'third' | 'broken' | 'broken2'

const listen = (server: Server) =>
  new Promise<number>((done) => server.listen(0, () => done((server.address() as AddressInfo).port)))

const healthy = (socketPath: string, host: string) =>
  new Promise<boolean>((done) =>
    get({ socketPath, path: '/healthz', headers: { host } }, (answer) => {
      answer.resume()
      done(answer.statusCode === 200)
    }).on('error', () => done(false)),
  )

export async function startServer() {
  const data = mkdtempSync(join(tmpdir(), 'ovary-e2e-'))
  const sockets = mkdtempSync(join(tmpdir(), 'ovary-sock-'))
  const children: ChildProcess[] = []
  let upstream = { socketPath: '' }
  let fate: (path: string) => Fate = () => 'pass'

  const proxy = createServer(async (incoming, outgoing) => {
    const what = fate(incoming.url!)
    if (what === 'down') return void incoming.socket.destroy()
    if (what === 'hang') return
    if (what === 'login') return void outgoing.writeHead(200, { 'content-type': 'text/html' }).end('<p>Sign in</p>')
    if (what instanceof Promise) await what
    const to = typeof what === 'object' && 'socketPath' in what ? what : upstream
    const forward = request(
      { ...to, path: incoming.url, method: incoming.method, headers: incoming.headers },
      (answer) => {
        outgoing.writeHead(answer.statusCode!, answer.headers)
        answer.pipe(outgoing)
      },
    )
    forward.on('error', () => outgoing.destroy())
    incoming.pipe(forward)
  })
  const url = `http://localhost:${await listen(proxy)}`

  // `build` is what `npm run build` made; the others are made before the tests, see releases.ts.
  // On a socket of its own: a free port could be taken by another test's server before this one has it.
  async function start(build: string) {
    const socketPath = join(sockets, `${children.length}.sock`)
    const env = { ...process.env, SOCKET_PATH: socketPath, ORIGIN: url, DATA_DIR: data, BODY_SIZE_LIMIT: '10M' }
    const child = spawn(process.execPath, [build], { env, stdio: 'ignore' })
    children.push(child)
    for (let i = 0; i < 200; i++) {
      if (await healthy(socketPath, new URL(url).host)) return { socketPath }
      await new Promise((done) => setTimeout(done, 50))
    }
    throw new Error(`${build} did not start`)
  }
  upstream = await start('build')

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
    async upgrade(release: Release = 'next') {
      upstream = await start(`.e2e/${release}`)
    },
    // A second release running beside the one in charge.
    start: (release: Release) => start(`.e2e/${release}`),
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
      // Gone before its folder is: one still storing a backup would put a file in it meanwhile.
      const running = children.filter((c) => c.exitCode === null && c.signalCode === null)
      await Promise.all(running.map((c) => (c.kill('SIGKILL'), once(c, 'exit'))))
      for (const dir of [data, sockets]) rmSync(dir, { recursive: true, force: true })
    },
  }
}
