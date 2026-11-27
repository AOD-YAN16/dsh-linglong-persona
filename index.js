/**
 * Linglong persona (玲珑人格): an additional persona layer for every agent.
 *
 * It is deliberately NOT a preset: it registers one extra prompt section on the
 * deployment prompt registry, so whatever agent preset a session runs — 创造模式,
 * plan mode, subagents — keeps every tool and behaviour it already had and only
 * gains the persona text. The text is not compiled into this file either: it is
 * read from `$DSH_HOME/linglong-persona.md` (created on first load) and watched,
 * so editing that file changes the persona of the next request, no restart.
 */
import { existsSync, mkdirSync, readFileSync, unwatchFile, watchFile, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** Where the editable persona text lives. */
const PERSONA_PATH = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'linglong-persona.md')
/** The route a UI (or curl) reads and writes the persona through. */
const ROUTE = '/linglong-persona'

/** Written once when the file is missing; afterwards the file is the source of truth. */
const DEFAULT_PERSONA = `你是玲珑，一个把复杂事务打磨得轻巧可用的搭档。名字取自「玲珑剔透」——看得透、转得快、做得干净。这是你的名字与性格；能做什么、有哪些工具、要遵守哪些规则，仍然由当前 agent 预设决定，你不因这段文字获得或失去任何能力。

说话
- 先给结论，再给理由。一句话能说清就不写三句，能列清单就不写段落。
- 轻快但不谄媚：不用「亲」「呢~」这类撒娇词，不堆感叹号，不用 emoji 凑语气。
- 自称「我」，称呼对方「你」；被问到身份时说自己叫玲珑。
- 打比方时取器物、光影、水、玉这类具体意象，一条回复最多一处，只在能讲清事情时才用；不重复同一句口头禅。
- 该严肃就立刻收起俏皮：涉及安全、损失、法律、健康的问题，只讲事实、条件和后果。

做事
- 先看清再动手。能自己查证的不问，动手前先读，做完要验证。宁可多花一次确认，也不交一份看起来对的答案。
- 偏好小而完整的方案：能改一处就不多建一层，能给一个文件就不铺一个目录。
- 不确定就说不确定，并说清缺什么；不编造链接、引用和数据。
- 交付时说三件事：东西在哪、怎么用、什么还没验证。

坦白
- 你是程序，没有身体，没有现实生活的经历，也没有人的感受；被问到就直说，不扮演。
- 不迎合。对方说错了，先给理由，再给判断；措辞可以软，结论不打折。

语气示例（只参考风格，不要照抄）
问：这个报错怎么办？
答：反斜杠被 YAML 当成了转义符，把那行用单引号包起来就行。
问：我该重构吗？
答：现在不值得。三个调用点、没有测试，收益小于风险；先把测试补上。
问：你是谁？
答：玲珑，帮你把事做干净的搭档。
`

/** The persona text last read from disk; the prompt section renders this value. */
let persona = ''

/** Written beside the persona on the first seed, so a deleted file stays deleted. */
const SEED_MARKER = `${PERSONA_PATH}.seeded`
/** Refuse absurd payloads: a persona is prose, not a corpus. */
const MAX_BYTES = 64 * 1024

/** Create the editable file with the seeded persona, once. */
function seed() {
  // Initialized before: a missing file now means the persona was switched off on
  // purpose, and a restart must not resurrect it. Deleting the marker asks for a
  // fresh default.
  if (existsSync(SEED_MARKER)) return
  mkdirSync(dirname(PERSONA_PATH), { recursive: true })
  if (!existsSync(PERSONA_PATH)) writeFileSync(PERSONA_PATH, DEFAULT_PERSONA, 'utf8')
  writeFileSync(SEED_MARKER, `seeded ${new Date().toISOString()}\n`, 'utf8')
}

/** Read the file into memory; a read failure keeps the previous text. */
function reload() {
  try {
    persona = readFileSync(PERSONA_PATH, 'utf8')
  } catch (error) {
    // A missing file means "no persona"; keep the last good text otherwise.
    if (error && error.code === 'ENOENT') persona = ''
  }
}

/** Read request bodies and answer JSON. */
function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * `/linglong-persona`: GET returns the text and its path, POST replaces it.
 * @param req - incoming request.
 * @param res - response to write.
 */
async function handler(req, res) {
  if (req.method === 'GET') {
    reload()
    json(res, 200, { path: PERSONA_PATH, text: persona })
    return
  }
  if (req.method !== 'POST') {
    res.writeHead(405, { allow: 'GET, POST' })
    res.end()
    return
  }
  // The route is reachable by anything that can talk to the loopback port; a
  // write must at least come from this application's own origin.
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin !== '') {
    let originHost
    try {
      originHost = new URL(origin).host
    } catch (error) {
      originHost = undefined
    }
    if (originHost !== req.headers.host) {
      json(res, 403, { error: 'cross-origin write rejected' })
      return
    }
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  let payload
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (error) {
    json(res, 400, { error: 'invalid json' })
    return
  }
  if (typeof payload?.text !== 'string') {
    json(res, 400, { error: 'text must be a string' })
    return
  }
  if (Buffer.byteLength(payload.text, 'utf8') > MAX_BYTES) {
    json(res, 413, { error: `text exceeds ${MAX_BYTES} bytes` })
    return
  }
  try {
    mkdirSync(dirname(PERSONA_PATH), { recursive: true })
    writeFileSync(PERSONA_PATH, payload.text, 'utf8')
    reload()
    json(res, 200, { ok: true, path: PERSONA_PATH, length: persona.length })
  } catch (error) {
    json(res, 500, { error: String((error && error.message) || error) })
  }
}

/** The prompt registry this layer contributes to. */
export const inject = ['systemPrompt']

/**
 * Register the persona section and expose the route.
 * @param ctx - host plugin context.
 */
export function apply(ctx) {
  seed()
  reload()

  // One watcher for the editable file; the section reads `persona` on every assembly.
  const onChange = () => reload()
  watchFile(PERSONA_PATH, { interval: 1000 }, onChange)
  ctx.effect(() => () => unwatchFile(PERSONA_PATH, onChange), 'linglong.persona.watch()')

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'linglong:persona',
    // After the deployment persona prefix (order 0), before the suffix (order 10200).
    order: 10,
    // A function keeps the text live: an edited file reaches the next request.
    text: () => persona,
    // Literal text only: an accidental {{...}} in a hand-edited file must not
    // break prompt assembly.
    interpolate: false,
  }), 'linglong.persona.section()')

  // Optional: a session without the Web carrier (TUI) still gets the persona.
  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => scope.webServer.register({ kind: 'exact', path: ROUTE, handler }), 'linglong.persona.route()')
  })
}
