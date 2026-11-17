#!/usr/bin/env node
// check-exec-submissions.mjs —— 提交留痕一致性守卫（提交留痕 spec §3.2）
// 判据：run ↔ 提交账双向闭合、accepted 数 = 非 legacy run 数；对不上即红——堵「绕过留痕直接入账」。
// 不追溯（spec §3.4）：机制上线前已入账的 run 没有 specVersion 字段，计 legacy、不判错（历史 run 无提交史）。
// 只读：不改任何数据；接入 npm run check 的只读段。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')

function listJson(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'round.json') continue
    const p = join(dir, e.name)
    if (e.isDirectory()) listJson(p, out)
    else if (e.name.endsWith('.json')) out.push(p)
  }
  return out
}

export function executionDirs(root = REPO) {
  const base = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons')
  if (!existsSync(base)) return []
  return readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(base, e.name, 'execution')))
    .map((e) => join(base, e.name, 'execution'))
}

/** @returns {{ ok: boolean, findings: string[], runCount: number, acceptedCount: number, rejectedCount: number, legacy: number, scanned: number }} */
export function checkExecSubmissions(root = REPO) {
  const findings = []
  let runCount = 0
  let acceptedCount = 0
  let rejectedCount = 0
  let legacy = 0
  let scanned = 0

  for (const execDir of executionDirs(root)) {
    const runs = listJson(join(execDir, 'runs')).map((file) => ({ file, run: readJson(file) }))
    const subs = listJson(join(execDir, 'submissions')).map((file) => ({ file, submission: readJson(file) }))
    if (!runs.length && !subs.length) continue
    scanned += 1
    const rel = (p) => relative(root, p).replace(/\\/g, '/')
    const runById = new Map(runs.map((x) => [x.run.runId, x]))
    // submissionId 只在轮内唯一（attempt 换轮重置，spec §2.2 的 id 形态不含轮次）→ 索引键吸收 specVersion
    const subKey = (s) => `${s.specVersion ?? '?'}/${s.submissionId}`
    const subById = new Map()
    const acceptedByRun = new Map()

    for (const { file, submission: s } of subs) {
      if (subById.has(subKey(s))) findings.push(`${rel(file)}：同轮 submissionId 重复（${s.specVersion} / ${s.submissionId}）`)
      else subById.set(subKey(s), { file, submission: s })
      if (!['rejected', 'accepted'].includes(s.outcome)) findings.push(`${rel(file)}：outcome 非法（${s.outcome}）`)
      if (!Number.isInteger(s.attempt) || s.attempt < 1) findings.push(`${rel(file)}：attempt 必须是 ≥1 的整数（${s.attempt}）`)

      if (s.outcome === 'rejected') {
        rejectedCount += 1
        if (!Array.isArray(s.reasons) || s.reasons.length === 0) findings.push(`${rel(file)}：rejected 必须给非空 reasons`)
        if (s.linkedRunId !== null) findings.push(`${rel(file)}：rejected 的 linkedRunId 必须是 null`)
      }
      if (s.outcome === 'accepted') {
        acceptedCount += 1
        if (!Array.isArray(s.reasons) || s.reasons.length > 0) findings.push(`${rel(file)}：accepted 的 reasons 必须是 []`)
        if (typeof s.linkedRunId !== 'string' || !s.linkedRunId) findings.push(`${rel(file)}：accepted 必须给 linkedRunId`)
        else if (acceptedByRun.has(s.linkedRunId)) findings.push(`${rel(file)}：${s.linkedRunId} 有多条 accepted 提交`)
        else acceptedByRun.set(s.linkedRunId, s)
      }

      // 落盘目录层级与字段一致（spec §2.2）：submissions/<轮次(日期-specVersion)>/<模型>/<submissionId>.json
      const parts = relative(join(execDir, 'submissions'), file).split(/[\\/]/)
      if (parts.length !== 3) {
        findings.push(`${rel(file)}：提交账须落在 submissions/<轮次>/<模型>/<submissionId>.json（当前 ${parts.length} 级）`)
      } else {
        const [round, modelDir] = parts
        if (!round.endsWith(`-${s.specVersion}`)) findings.push(`${rel(file)}：目录轮次 ${round} 与 specVersion ${s.specVersion} 不一致`)
        if (modelDir !== safeName(s.modelId)) findings.push(`${rel(file)}：目录模型 ${modelDir} 与 modelId ${s.modelId} 不一致`)
      }
    }

    for (const { file, run } of runs) {
      if (run.specVersion === undefined) {
        legacy += 1
        continue
      }
      runCount += 1
      if (typeof run.submissionId !== 'string' || !run.submissionId) {
        findings.push(`${rel(file)}：run 缺 submissionId（非 legacy run 必须能对到提交账）`)
        continue
      }
      const sub = subById.get(`${run.specVersion}/${run.submissionId}`)
      if (!sub) findings.push(`${rel(file)}：submissionId ${run.submissionId} 无对应提交账`)
      else if (sub.submission.outcome !== 'accepted' || sub.submission.linkedRunId !== run.runId) {
        findings.push(`${rel(file)}：run ↔ ${run.submissionId} 双向链不闭合`)
      }
    }

    for (const [runId, s] of acceptedByRun) {
      const x = runById.get(runId)
      if (!x) findings.push(`submissions：${s.submissionId} 指向不存在的 run ${runId}`)
      else if (x.run.specVersion !== s.specVersion) findings.push(`submissions：${s.submissionId} 的 specVersion ${s.specVersion} 与 run ${runId} 的 ${x.run.specVersion} 不一致`)
    }
  }

  if (runCount !== acceptedCount) findings.push(`计数对账不平：非 legacy run ${runCount} / accepted 提交 ${acceptedCount}`)
  return { ok: findings.length === 0, findings, runCount, acceptedCount, rejectedCount, legacy, scanned }
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCli) {
  const res = checkExecSubmissions()
  for (const f of res.findings) console.error(`[exec-submissions] ${f}`)
  if (!res.ok) {
    console.log(`exec-submissions 失败：${res.findings.length} 处（${res.runCount} run / ${res.acceptedCount} accepted / ${res.rejectedCount} rejected / legacy ${res.legacy}）`)
    process.exitCode = 1
  } else {
    console.log(`exec-submissions ok（${res.runCount} run / ${res.acceptedCount} accepted；legacy ${res.legacy}）`)
  }
}
