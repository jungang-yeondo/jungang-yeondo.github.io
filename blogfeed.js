// 네이버 블로그 '제작 실적' 글 자동 가져오기 (배포할 때 GitHub Actions가 build.js 전에 실행)
// 블로그 RSS에서 해당 카테고리 글의 제목·날짜·대표 사진·요약(팝업용)을 읽어 content/blogfeed.json 을 만들고,
// 대표 사진은 줄여서 static/uploads/blog/ 에 저장합니다.
// 한 번 가져온 글은 계속 남깁니다 (지난 목록·사진은 공개된 홈페이지에서 다시 받아 옴). 블로그를 못 읽으면 지난 목록 그대로.
const fs = require('fs');
const path = require('path');
let sharp = null;
try { sharp = require('sharp'); } catch (e) { /* 없으면 원본 사진 그대로 저장 */ }

const BLOG = 'jungangyeondo';
const CATEGORY = '제작 실적';
const MAX = 100;
// 블로그에서 지운 글 번호 (홈페이지 목록에서도 빼기 — 예전 목록에 남아 있어도 다시 안 나오게)
const HIDE = new Set(['224535349431']);
const RSS = `https://rss.blog.naver.com/${BLOG}.xml`;
const IMG_DIR = path.join(__dirname, 'static', 'uploads', 'blog');
const OUT = path.join(__dirname, 'content', 'blogfeed.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (jungangyeondo.co.kr blog feed)', Referer: `https://blog.naver.com/${BLOG}` };

const cdata = (s) => String(s || '').replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '').trim();
const tag = (xml, t) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(xml); return m ? cdata(m[1]) : ''; };
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function get(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
}

// 썸네일 주소의 type= 값을 바꿔 큰 사진부터 시도
async function bestImage(src) {
  const tries = [];
  for (const t of ['w966', 'w800', 'w2']) tries.push(/[?&]type=/.test(src) ? src.replace(/([?&]type=)[^&]*/, `$1${t}`) : `${src}${src.includes('?') ? '&' : '?'}type=${t}`);
  tries.push(src);
  let best = null;
  for (const u of tries) {
    try {
      const r = await get(u);
      if (!/^image\//.test(r.headers.get('content-type') || '')) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      const w = sharp ? ((await sharp(buf).metadata()).width || 0) : buf.length;
      if (!best || w > best.w) best = { buf, w };
      if (sharp && w >= 700) break;
    } catch (e) { /* 다음 크기 시도 */ }
  }
  return best && best.buf;
}

// 지난번 배포 때 홈페이지에 올라간 목록 (배포는 매번 새로 만들어서, 예전 글은 공개된 사이트에서 다시 받아 옴)
const SITE = 'https://jungangyeondo.co.kr';
let prevUpdated = '';
async function previous() {
  for (let k = 0; k < 3; k++) { // 잠깐 안 열리면 다시 시도 (예전 글이 빠지지 않게)
    try { const r = await get(`${SITE}/blogfeed.json?t=${Date.now()}`); const j = await r.json(); if (Array.isArray(j.posts)) { prevUpdated = j.updated || ''; return j.posts; } } catch (e) { await new Promise((r) => setTimeout(r, 3000)); }
  }
  try { return JSON.parse(fs.readFileSync(OUT, 'utf8')).posts || []; } catch (e) { return []; }
}
// 예전 글의 사진도 사이트에서 다시 받아 둠 (없으면 그 사진만 빠짐)
async function keepImage(u) {
  if (!u || !/^\/uploads\/blog\//.test(u)) return false;
  const file = path.join(__dirname, 'static', u);
  if (fs.existsSync(file)) return true;
  try { const r = await get(SITE + u); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return true; } catch (e) { return false; }
}

(async () => {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const old = await previous();
  let items = [];
  try { const xml = await (await get(RSS)).text(); items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]); } catch (e) { console.log('blogfeed: 블로그 RSS를 못 읽음 — 지난 목록만 사용', e.message); }
  if (!items.length && !old.length) { console.log('blogfeed: 글 없음 — 기존 목록 유지'); return; }
  const posts = [];
  for (const it of items) {
    if (tag(it, 'category').replace(/\s/g, '') !== CATEGORY.replace(/\s/g, '')) continue;
    const guid = tag(it, 'guid') || tag(it, 'link');
    const id = (/(\d{6,})/.exec(guid) || [])[1];
    if (!id || HIDE.has(id)) continue;
    const d = new Date(tag(it, 'pubDate'));
    const date = isNaN(d) ? '' : new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
    const desc = unesc(tag(it, 'description'));
    const srcs = [...desc.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    const src = srcs[0];
    // 팝업용 요약: 본문 글자만 뽑아 인사말 빼고 앞부분 (블로그 전체 본문은 블로그에만 — 중복 글 방지)
    const excerpt = unesc(desc.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
      .replace(/^안녕하세요[^.]*\.\s*/, '').slice(0, 220);
    let image = '';
    const file = path.join(IMG_DIR, `${id}.jpg`);
    if (fs.existsSync(file)) image = `/uploads/blog/${id}.jpg`;
    else if (src) {
      const buf = await bestImage(src);
      if (buf) {
        try {
          if (sharp) await sharp(buf).rotate().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(file);
          else fs.writeFileSync(file, buf);
          image = `/uploads/blog/${id}.jpg`;
        } catch (e) { console.log('blogfeed: 사진 저장 실패', id, e.message); }
      }
    }
    // 팝업용 추가 사진 (글 안의 2·3번째 사진, 있으면)
    const more = [];
    for (let k = 1; k < Math.min(srcs.length, 3); k++) {
      const f2 = path.join(IMG_DIR, `${id}-${k + 1}.jpg`);
      if (!fs.existsSync(f2)) {
        const buf = await bestImage(srcs[k]);
        if (!buf) continue;
        try {
          if (sharp) await sharp(buf).rotate().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(f2);
          else fs.writeFileSync(f2, buf);
        } catch (e) { continue; }
      }
      more.push(`/uploads/blog/${id}-${k + 1}.jpg`);
    }
    posts.push({ id, title: tag(it, 'title'), date, url: `https://blog.naver.com/${BLOG}/${id}`, image, more, excerpt });
    if (posts.length >= MAX) break;
  }
  // 예전에 가져온 글은 계속 남김: 블로그 최근 글 목록(RSS)에서 밀려난 '제작 실적' 글도 홈페이지에서 빠지지 않게
  // (최근 글은 새로 읽은 내용으로 덮어씀 · 예전 글을 블로그에서 지우거나 고치면 content/blogfeed.json 대신 이 목록에서 직접 정리 요청)
  const seen = new Set(posts.map((p) => p.id));
  const kept = [];
  for (const p of old) {
    if (!p || !p.id || seen.has(p.id) || HIDE.has(String(p.id))) continue;
    if (p.image && !(await keepImage(p.image))) p.image = '';
    const more = [];
    for (const u of p.more || []) if (await keepImage(u)) more.push(u);
    kept.push({ ...p, more });
  }
  const all = [...posts, ...kept].sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')) || String(y.id).localeCompare(String(x.id)));
  fs.writeFileSync(OUT, JSON.stringify({ updated: items.length || !prevUpdated ? new Date().toISOString() : prevUpdated, blog: `https://blog.naver.com/${BLOG}`, posts: all }, null, 2));
  console.log(`blogfeed: '${CATEGORY}' 새로 읽은 글 ${posts.length}개 · 예전 글 ${kept.length}개 · 전체 ${all.length}개`);
})().catch((e) => console.log('blogfeed: 오류 — 기존 목록 유지', e.message));
