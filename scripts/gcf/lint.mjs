#!/usr/bin/env node
/**
 * GoalCrush Fit — pre-render checks for one episode (seconds, no rendering):
 *  SCIENCE  every number on screen or in the voice belongs to a claim; every claim has a source (PMID/DOI/URL)
 *           and is verified ('pending' fails; 'guideline' is listed for a human check).
 *  RHYTHM   beats cover the timeline; no shot over 5 s (warn) / 6 s (fail); a visual change at least every 5 s;
 *           35–45 s; the hook asks its question by 3 s; voice lines don't overlap and match the script;
 *           every cue word is actually spoken; the episode ends on a question.
 *
 *   node scripts/gcf/lint.mjs slow-vs-brisk   → exit 1 on any FAIL; report at out/gcf/<id>/lint.md
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisode} from './load.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const id = process.argv[2];
if (!id) throw new Error('usage: node scripts/gcf/lint.mjs <episode-id>');
const {SCRIPT: e, captions: CAP} = await loadEpisode(id);
const voFile = path.join(root, `src/gcf/episodes/${id}/vo.json`);
const vo = fs.existsSync(voFile) ? JSON.parse(fs.readFileSync(voFile, 'utf8')) : null;

const rows = [];
const say = (lvl, area, msg) => rows.push({lvl, area, msg});
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9%]/g, '');
const numKey = (s) => s.replace(/[−–-]/g, '').replace(/[.,]$/, '');

// ── SCIENCE
const texts = [];
e.vo.forEach((l, i) => texts.push({where: `voice line ${i + 1}`, text: l.text}));
for (const o of e.overlays) {
  const add = (x) => x && texts.push({where: `${o.kind} @${o.from.toFixed(1)}s`, text: x});
  if (o.kind === 'title') add(o.text), add(o.sub);
  if (o.kind === 'gauge') add(o.title), o.zones.forEach(add), add(o.source);
  if (o.kind === 'lineChart') add(o.title), add(o.note);
  if (o.kind === 'meter') add(o.title), add(o.note), o.labels && (add(o.labels.a), add(o.labels.b));
  if (o.kind === 'pointer') add(o.text);
  if (o.kind === 'study') add(o.tag), add(o.title), o.lines.forEach(add);
  if (o.kind === 'bars') add(o.title), add(o.note), o.bars.forEach((b) => (add(b.label), add(b.text)));
  if (o.kind === 'chip') add(o.text);
  if (o.kind === 'iconRow') o.items.forEach((it) => add(it.label));
  if (o.kind === 'cta') o.text.forEach(add), (o.lead ?? []).forEach(add);
  if (o.kind === 'hud') o.rows.forEach((r) => (add(r.text.a), add(r.text.b)));
  if (o.kind === 'clock') add(o.label);
  if (o.kind === 'rule') add(o.title), o.rows.forEach((r) => (add(r.text), add(r.sub)));
}
const allowed = new Map();
for (const c of e.claims) for (const n of c.numbers) allowed.set(numKey(n), c.id);
const used = new Set();
for (const {where, text} of texts) {
  for (const m of text.match(/[−–-]?\d[\d,.]*%?/g) ?? []) {
    const k = numKey(m);
    if (allowed.has(k)) used.add(allowed.get(k));
    else say('FAIL', 'science', `"${m}" in ${where} ("${text}") has no claim`);
  }
  const spelled = text.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million|half|percent)\b/gi);
  if (spelled && where.startsWith('voice')) {
    const quant = spelled.filter((w) => !/^one$/i.test(w));
    if (quant.length) say('WARN', 'science', `spelled quantity "${quant.join(', ')}" in ${where}: write digits so the claim check sees it`);
  }
}
for (const c of e.claims) {
  if (!c.source.pmid && !c.source.doi && !c.source.url) say('FAIL', 'science', `claim ${c.id}: no PMID/DOI/URL`);
  if (c.verified === 'pending') say('FAIL', 'science', `claim ${c.id}: not verified`);
  else if (c.verified === 'press') say('WARN', 'science', `claim ${c.id}: figure from the authors' press release, not in the abstract: human check before final publish`);
  else if (c.verified === 'guideline') say('WARN', 'science', `claim ${c.id}: rests on guideline documents (${c.source.cite.slice(0, 90)}…): human check before final publish`);
  else say('OK', 'science', `claim ${c.id}: verified (${c.verified})${c.source.pmid ? ` PMID ${c.source.pmid}` : ''}`);
  if (c.numbers.length && !used.has(c.id)) say('WARN', 'science', `claim ${c.id}: none of its numbers is shown or spoken`);
}

// ── RHYTHM
const [dMin, dMax] = e.format === 'short' ? [12, 20] : [35, 45];
if (e.seconds < dMin || e.seconds > dMax) say('FAIL', 'rhythm', `duration ${e.seconds}s outside ${dMin}–${dMax} s`);
else say('OK', 'rhythm', `duration ${e.seconds} s (${e.format ?? 'explainer'}: ${dMin}–${dMax} s)`);
let tEnd = 0;
e.beats.forEach((b, i) => {
  if (Math.abs(b.from - tEnd) > 1e-6) say('FAIL', 'rhythm', `gap/overlap before beat ${b.id} (${tEnd} → ${b.from})`);
  const d = b.to - b.from;
  if (d > 6) say('FAIL', 'rhythm', `beat ${b.id} holds ${d.toFixed(1)} s (> 6 s)`);
  else if (d > 5) say('WARN', 'rhythm', `beat ${b.id} holds ${d.toFixed(1)} s (> 5 s)`);
  if (d < 1.2) say('WARN', 'rhythm', `beat ${b.id} is only ${d.toFixed(1)} s`);
  tEnd = b.to;
});
if (Math.abs(tEnd - e.seconds) > 1e-6) say('FAIL', 'rhythm', `beats end at ${tEnd}, episode is ${e.seconds}s`);
// visual events: cuts + overlay entrances
const events = [...e.beats.map((b) => b.from), ...e.overlays.map((o) => o.from), e.seconds].sort((a, b) => a - b);
let maxGap = 0;
let gapAt = 0;
for (let i = 1; i < events.length; i++)
  if (events[i] - events[i - 1] > maxGap) {
    maxGap = events[i] - events[i - 1];
    gapAt = events[i - 1];
  }
say(maxGap > 5 ? 'WARN' : 'OK', 'rhythm', `longest stretch without a cut or new graphic: ${maxGap.toFixed(1)} s (from ${gapAt.toFixed(1)} s); ${e.beats.length} shots, ${e.overlays.length} graphics`);
const sets = new Set(e.beats.map((b) => b.set));
say('OK', 'rhythm', `locations: ${[...sets].join(', ')}`);

if (e.vo.length === 0) {
  // text-only short: the hook must still ask its question on screen within 3 s
  const title = e.overlays.find((o) => o.kind === 'title');
  if (!title || title.from > 0.5 || !/\?/.test(`${title.text} ${title.sub ?? ''}`)) say('WARN', 'hook', 'text-only episode: no on-screen question in the first 3 s');
  else say('OK', 'hook', `text-only episode, on-screen question at ${title.from.toFixed(1)} s: "${title.text} ${title.sub ?? ''}"`);
  say('OK', 'voice', 'text-only episode: no voice-over');
} else if (!vo) say('FAIL', 'voice', 'vo.json missing: run scripts/gcf/build-voice.py');
else {
  e.vo.forEach((l, i) => {
    const v = vo.lines[i];
    if (!v || v.text !== l.text) return say('FAIL', 'voice', `line ${i + 1} changed since the voice was built: rebuild`);
    const end = l.at + v.duration;
    const next = e.vo[i + 1];
    if (next && end > next.at - 0.08) say('FAIL', 'voice', `line ${i + 1} ends ${end.toFixed(2)} s, line ${i + 2} starts ${next.at} s`);
    if (!next && end > e.seconds - 0.8) say('FAIL', 'voice', `last line ends ${end.toFixed(2)} s, too close to the end (${e.seconds} s)`);
  });
  const first = e.vo[0];
  const hookEnd = first.at + vo.lines[0].duration;
  if (hookEnd > 3.0 || !/\?/.test(first.text)) say('WARN', 'hook', `first line ends ${hookEnd.toFixed(2)} s${/\?/.test(first.text) ? '' : ' and is not a question'}`);
  else say('OK', 'hook', `question asked by ${hookEnd.toFixed(2)} s: "${first.text}"`);
  const words = vo.lines.flatMap((l, i) => l.words.map((w) => ({t: e.vo[i].at + w.start, w: norm(w.text)})));
  for (const o of e.overlays) {
    const cues = o.kind === 'bars' ? o.bars.map((b) => b.cue) : o.kind === 'iconRow' ? o.items.map((x) => x.cue) : o.kind === 'study' ? (o.cues ?? []).filter(Boolean) : [];
    for (const c of cues) {
      const hit = words.find((w) => w.t >= o.from - 0.5 && w.w === norm(c));
      if (!hit) say('FAIL', 'sync', `cue "${c}" (${o.kind} @${o.from}s) is never spoken after ${o.from - 0.5}s`);
      else if (hit.t > o.to) say('FAIL', 'sync', `cue "${c}" spoken at ${hit.t.toFixed(2)} s, after its ${o.kind} has left (${o.to}s)`);
      else say('OK', 'sync', `cue "${c}" at ${hit.t.toFixed(2)} s (${o.kind} in at ${o.from} s)`);
    }
  }
  // captions: phrase chunks as the renderer shows them (src/gcf/captions.ts)
  const cw = vo.lines.flatMap((l, i) => l.words.map((w) => ({text: w.text, start: e.vo[i].at + w.start, end: e.vo[i].at + w.end, key: false, line: i})));
  const chunks = CAP.captionChunks(cw);
  const ct = CAP.chunkTimes(chunks);
  const singles = chunks.filter((c) => c.length === 1).map((c) => c[0].text);
  const long = ct.filter((c) => c.text.length > CAP.MAX_CHARS);
  const shortShow = ct.filter((c) => c.to - c.from < CAP.MIN_SHOW);
  const crossLine = chunks.filter((c) => new Set(c.map((w) => w.line)).size > 1);
  if (singles.length) say('WARN', 'captions', `single-word chunks: ${singles.join(', ')}`);
  if (long.length) say('FAIL', 'captions', `wider than one line (> ${CAP.MAX_CHARS} chars): ${long.map((c) => `"${c.text}"`).join(', ')}`);
  if (shortShow.length) say('WARN', 'captions', `on screen < ${CAP.MIN_SHOW} s: ${shortShow.map((c) => `"${c.text}" ${(c.to - c.from).toFixed(2)} s`).join(', ')}`);
  if (crossLine.length) say('FAIL', 'captions', 'a chunk spans two voice lines');
  const minShow = Math.min(...ct.map((c) => c.to - c.from));
  say('OK', 'captions', `${chunks.length} phrase chunks, ${singles.length} single words, shortest on screen ${minShow.toFixed(2)} s, widest ${Math.max(...ct.map((c) => c.text.length))} chars (max ${CAP.MAX_CHARS})`);
  const total = vo.lines.reduce((s, l) => s + l.duration, 0);
  say('OK', 'voice', `${vo.lines.length} lines, ${total.toFixed(1)} s of speech (${((100 * total) / e.seconds).toFixed(0)}% of the episode)`);
}
const cta = e.overlays.find((o) => o.kind === 'cta');
if (!cta || !/\?/.test(cta.text.join(' '))) say('WARN', 'cta', 'no engagement question at the end');
else say('OK', 'cta', `ends on "${cta.text[0]}"`);
say('OK', 'takeaway', e.takeaway);

// ── report
const fails = rows.filter((r) => r.lvl === 'FAIL').length;
const warns = rows.filter((r) => r.lvl === 'WARN').length;
const md = [`# Lint · ${e.title} (${id})`, '', `**${fails} fail · ${warns} warn**`, '', '| | area | check |', '|---|---|---|', ...rows.map((r) => `| ${r.lvl} | ${r.area} | ${r.msg.replace(/\|/g, '/')} |`), ''].join('\n');
const dir = path.join(root, 'out/gcf', id);
fs.mkdirSync(dir, {recursive: true});
fs.writeFileSync(path.join(dir, 'lint.md'), md);
for (const r of rows) console.log(`${r.lvl.padEnd(4)} ${r.area.padEnd(8)} ${r.msg}`);
console.log(`\n${fails} fail, ${warns} warn → out/gcf/${id}/lint.md`);
process.exit(fails ? 1 : 0);
