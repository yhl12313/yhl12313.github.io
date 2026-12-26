#!/usr/bin/env node
// Installs the STAGEKIT MCP server and skill for Claude Code and Codex. Run again to update, with --remove to undo everything.
//   ~/.stagekit/server.mjs            the server (plus this installer)
//   ~/.claude/skills/stagekit/        skill, and `claude mcp add stagekit -s user`
//   ~/.codex/skills/stagekit/         skill, and [mcp_servers.stagekit] in ~/.codex/config.toml (a backup is kept)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const FROM = process.env.STAGEKIT_FROM || 'https://yhl12313.github.io/stagekit/mcp/', H = os.homedir(), DIR = path.join(H, '.stagekit'), SRV = path.join(DIR, 'server.mjs'), win = process.platform === 'win32', remove = process.argv.includes('--remove');
const say = (s) => console.log(s), CODEX = process.env.CODEX_HOME || path.join(H, '.codex'), CLAUDE = process.env.CLAUDE_CONFIG_DIR || path.join(H, '.claude');
if (+process.versions.node.split('.')[0] < 18) { say('Node.js 18 이상이 필요합니다: https://nodejs.org'); process.exit(1); }
const read = async (f) => { if (!/^https:/.test(FROM)) return fs.readFileSync(path.join(FROM, f), 'utf8'); const r = await fetch(`${FROM}${f}?t=${Date.now()}`); if (!r.ok) throw new Error(`${f}를 받지 못했습니다 (${r.status})`); return r.text(); };
// Claude Code: its own command does the registration.
function claude(args) { const own = path.join(H, '.local', 'bin', win ? 'claude.exe' : 'claude'), exe = fs.existsSync(own) ? own : 'claude', viaShell = win && exe === 'claude', q = (s) => (viaShell && /[\s&()]/.test(s) ? `"${s}"` : s); return viaShell ? spawnSync([exe, ...args.map(q)].join(' '), { encoding: 'utf8', shell: true, windowsHide: true }) : spawnSync(exe, args, { encoding: 'utf8', windowsHide: true }); }
// Codex: one table at the end of config.toml. Only that table is ever touched.
function codex(on) {
  const f = path.join(CODEX, 'config.toml'), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', L = old.split('\n'), keep = []; let skip = false; for (const l of L) { if (/^\s*\[/.test(l)) skip = /^\s*\[mcp_servers\.(stagekit|"stagekit")(\]|\.)/.test(l); if (!skip) keep.push(l); }
  let s = keep.join('\n'); if (on) s = `${s.trimEnd()}\n\n[mcp_servers.stagekit]\ncommand = ${JSON.stringify(process.execPath)}\nargs = [${JSON.stringify(SRV)}]\nstartup_timeout_sec = 20\ntool_timeout_sec = 120\n`.replace(/^\n+/, ''); if (s === old) return; if (old && !/\[mcp_servers\.stagekit\]/.test(old)) fs.writeFileSync(f + '.before-stagekit', old); fs.writeFileSync(f, s);
}
const skill = (base, text) => { const d = path.join(base, 'skills', 'stagekit'); if (text === null) return fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'SKILL.md'), text); };

try {
  const hasClaude = fs.existsSync(CLAUDE) || claude(['--version']).status === 0, hasCodex = fs.existsSync(CODEX);
  if (remove) { if (hasClaude) { claude(['mcp', 'remove', 'stagekit', '-s', 'user']); skill(CLAUDE, null); } if (hasCodex) { codex(false); skill(CODEX, null); } fs.rmSync(DIR, { recursive: true, force: true }); say('STAGEKIT 연결을 모두 지웠습니다.'); process.exit(0); }
  const [srv, me, raw] = await Promise.all(['server.mjs', 'install.mjs', 'skill.txt'].map(read)), sk = raw.replace(/\r/g, '').replace(/^SKILL\.md[^\n]*\n/, ''); // GitHub Pages eats front matter on the first line
  if (!srv.startsWith('#!') || !sk.startsWith('---')) throw new Error('받은 파일이 올바르지 않습니다');
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); fs.writeFileSync(SRV, srv); fs.writeFileSync(path.join(DIR, 'install.mjs'), me); say(`서버: ${SRV}`); let n = 0;
  if (hasClaude) { claude(['mcp', 'remove', 'stagekit', '-s', 'user']); const r = claude(['mcp', 'add', 'stagekit', '-s', 'user', '--', process.execPath, SRV]); skill(CLAUDE, sk); if (r.status === 0) { say('Claude Code: 연결 등록, 스킬 설치 완료'); n++; } else say(`Claude Code: 스킬만 설치했습니다. 직접 실행해 주세요:\n  claude mcp add stagekit -s user -- "${process.execPath}" "${SRV}"`); }
  if (hasCodex) { codex(true); skill(CODEX, sk); say('Codex: 연결 등록, 스킬 설치 완료 (이전 설정은 config.toml.before-stagekit)'); n++; }
  say(n ? '\n이제 Claude Code나 Codex를 새로 열고 말해 보세요:\n  STAGEKIT 열어서 쉘리 3위, 콜트 2위, 레온 1위 순위 쇼츠를 종이 극장 스타일로 만들어 줘' : '\nClaude Code나 Codex를 찾지 못했습니다. 설치한 뒤 이 명령을 다시 실행해 주세요.');
} catch (e) { console.error(`설치하지 못했습니다: ${e.message}`); process.exitCode = 1; }
