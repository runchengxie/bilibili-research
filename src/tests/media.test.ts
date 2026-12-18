import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepare, captions } from '../skills/bilibili-research/scripts/media.ts'
import {
  canonical,
  resource,
} from '../skills/bilibili-research/scripts/link.ts'

function setup(t: import('node:test').TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'bili-'))
  t.after(() => rmSync(root, { recursive: true }))
  mkdirSync(join(root, 'shared'))
  writeFileSync(
    join(root, 'shared/openai.json'),
    JSON.stringify({ api_key: 'fake' }),
  )
  const env = process.env.OPENAI_API_KEY
  delete process.env.OPENAI_API_KEY
  t.after(() => {
    if (env !== undefined) process.env.OPENAI_API_KEY = env
  })
  const run = (...args: string[]) =>
    prepare([...args, '--data-root', root, '--config-root', root])
  return { root, run }
}
const data = (r: Awaited<ReturnType<typeof prepare>>) => {
  assert.ok(r.folder)
  return JSON.parse(readFileSync(join(r.folder, 'evidence.json'), 'utf8'))
}
const ff = (...args: string[]) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', ...args])

test('local SRT, VTT, SSA, ASS and BCC without network', async (t) => {
  const { root, run } = setup(t)
  t.mock.method(globalThis, 'fetch', () => assert.fail())
  for (const ext of ['srt', 'vtt', 'ass', 'ssa', 'bcc']) {
    const p = join(root, '中文.' + ext)
    const ass =
      '[Script Info]\nScriptType: v4.00+\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:01.25,0:00:02.00,Default,,0,0,0,,你好\n'
    writeFileSync(
      p,
      ext === 'bcc'
        ? '{"body":[{"from":1.25,"to":2,"content":"你好"}]}'
        : ext === 'vtt'
          ? 'WEBVTT\n\n00:01.250 --> 00:02.000\n你好\n'
          : ext === 'srt'
            ? '\uFEFF1\n00:00:01,250 --> 00:00:02,000\n你好\n'
            : ass,
    )
    const r = await run(p)
    assert.equal(data(r).segments[0].start_ms, 1250)
    assert.ok(r.folder)
    assert.match(
      readFileSync(join(r.folder, 'timeline.txt'), 'utf8'),
      /00:00:01.250.*你好/,
    )
  }
  assert.throws(() => captions(''), /empty_subtitles/)
  assert.throws(() => captions('00:01.000 --> 00:00.000\nx'), /invalid_cue/)
})

test('mock cloud audio, exact segment offsets and cleanup', async (t) => {
  const { root, run } = setup(t)
  const p = join(root, 'private.wav')
  ff('sine=duration=31', p)
  await assert.rejects(run(p, '--offline'), /offline_requires_subtitles_or_frames/)
  let total = 0
  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, opts?: RequestInit) => {
      assert.equal(url, 'https://api.openai.com/v1/audio/transcriptions')
      assert.ok(
        opts?.headers instanceof Headers && opts.body instanceof FormData,
      )
      assert.equal(opts.headers.get('Authorization'), 'Bearer fake')
      assert.equal(opts.body.get('languages[]'), 'zh')
      assert.equal(opts.body.get('model'), 'gpt-transcribe')
      const wav = opts.body.get('file')
      assert.ok(wav instanceof File)
      assert.equal(wav.name, 'audio.wav')
      total += wav.size - 44
      return Response.json({ text: 'hello' })
    },
  )
  const r = await run(p, '--language', 'zh')
  assert.equal(total, 31000 * 32)
  assert.equal(r.segments, 2)
  assert.equal(data(r).segments[1].end_ms, 31000)
  assert.ok(r.folder)
  assert.deepEqual(readdirSync(r.folder).sort(), [
    'evidence.json',
    'timeline.txt',
  ])
})
test('frames, sidecar, cap, deduplication and mocked OCR', async (t) => {
  const { root, run } = setup(t)
  const p = join(root, 'demo.mp4')
  ff(
    'color=black:s=128x128:r=2:d=2[a];color=white:s=128x128:r=2:d=2[b];[a][b]concat=n=2:v=1:a=0',
    '-c:v',
    'mpeg4',
    p,
  )
  const s = join(root, 'demo.srt')
  writeFileSync(s, '1\n00:00:00,125 --> 00:00:01,000\nHi\n')
  const r = await run(p, '--offline', '--interval', '1', '--subtitle', s)
  assert.equal(r.source, 'subtitle')
  assert.deepEqual(
    data(r).frames.map((x: { at_ms: number }) => x.at_ms),
    [0, 2000],
  )
  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, opts?: RequestInit) => {
      assert.equal(url, 'https://api.openai.com/v1/responses')
      assert.ok(typeof opts?.body === 'string')
      assert.equal(JSON.parse(opts.body).store, false)
      return Response.json({
        status: 'completed',
        output: [
          { type: 'message', content: [{ type: 'output_text', text: 'text' }] },
        ],
      })
    },
  )
  const shot = await run(
    p,
    '--cloud',
    '--frames-only',
    '--interval',
    '1',
    '--limit',
    '1',
  )
  assert.equal(shot.sample_limit_reached, true)
  assert.equal(data(shot).frames[0].ocr[0].text, 'text')
})

test('public page, metadata fallback and direct subtitle', async (t) => {
  const { run } = setup(t)
  const bv = 'BV1234567890'
  let subtitle_url = ''
  t.mock.method(
    globalThis,
    'fetch',
    async (url: RequestInfo | URL, opts?: RequestInit) => {
      assert.equal(opts?.redirect, 'error')
      if (url === 'https://i0.hdslb.com/test')
        return Response.json({ body: [{ from: 1, to: 2, content: 'hello' }] })
      assert.equal(url, 'https://www.bilibili.com/video/' + bv + '/')
      const videoData = {
        title: 'A',
        bvid: bv,
        subtitle: { list: [{ lan: 'zh', subtitle_url }] },
      }
      return new Response(
        'window.__INITIAL_STATE__=' +
          JSON.stringify({ videoData }) +
          ';(function(){})()</script>',
      )
    },
  )
  assert.equal((await run(bv)).source, 'metadata')
  subtitle_url = '//i0.hdslb.com/test'
  const r = await run('https://www.bilibili.com/video/' + bv + '?tracking=xx')
  assert.equal(data(r).segments[0].text, 'hello')
  assert.equal(
    canonical('https://www.bilibili.com/video/' + bv + '?p=3').part,
    3,
  )
  for (const x of [
    'https://evil.test/video/' + bv,
    'http://127.0.0.1',
    'https://b23.tv/abc',
  ])
    assert.throws(() => canonical(x))
  for (const x of [
    'https://i.hdslb.com.evil.test',
    'https://a.bilivideo.com@evil.test',
    'http://i.hdslb.com',
  ])
    assert.throws(() => resource(x))
})

test('offline never contacts the public page or allows conflicting flags', async t => {
  const { run } = setup(t)
  t.mock.method(globalThis, 'fetch', () => assert.fail())
  await assert.rejects(run('BV1234567890', '--offline'), /offline_requires_local_file/)
  await assert.rejects(run('BV1234567890', '--cloud', '--offline'), /conflicting_cloud_flags/)
})
