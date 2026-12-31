// 중앙연도 홈페이지 빌드 스크립트 (외부 패키지 없음 · Node 18+)
// content/*.json  →  _site/ 정적 HTML.  관리자 화면(/admin)에서 JSON을 수정하면 Netlify가 이 스크립트로 다시 빌드합니다.
const fs = require('fs');
const path = require('path');
// 공개 전에는 true (검색엔진 차단). 공개할 때 false 로 바꾸세요.
const PRIVATE = false;

const ROOT = __dirname;
const OUT = path.join(ROOT, '_site');
const load = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content', n + '.json'), 'utf8'));
const site = load('site'), home = load('home'), company = load('company'), biz = load('business'),
      prod = load('products'), proj = load('projects'), sup = load('support');
// 블로그 '제작 실적' 글 목록 (blogfeed.js가 배포 때 만듦 — 없으면 빈 목록)
let feed = { posts: [] };
try { feed = load('blogfeed'); } catch (e) {}

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const br = (s) => esc(s).replace(/\r?\n/g, '<br>');
const paras = (s) => String(s ?? '').split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${br(p)}</p>`).join('\n');
const lines = (s) => String(s ?? '').split(/\r?\n/).map((l) => `<span>${esc(l)}</span>`).join('');
const list = (a) => (Array.isArray(a) ? a : []);
const img = (src, alt = '', extra = '') => src ? `<img src="${esc(src)}" alt="${esc(alt || site.short_name || '(주)중앙연도')}" loading="lazy"${extra}>` : '';
// 휴대폰용 작은 사진: static/uploads에 '이름-900w.확장자'·'이름-1200w.확장자'가 있는 것만 srcset에 넣음 (하나도 없으면 원본만)
// 사진 크기 목록: 배포 때 variants.js가 만든 .dims.json (없으면 빈 목록 — 사이트는 그대로 빌드됨)
let DIMS = {};
try { DIMS = JSON.parse(fs.readFileSync(path.join(ROOT, '.dims.json'), 'utf8')); } catch (e) {}
const hasFile = (s) => !!s && fs.existsSync(path.join(ROOT, 'static', String(s).split('?')[0]));
const setUrl = (s) => encodeURI(s).replace(/,/g, '%2C') + '?v=' + ver(s); // srcset은 공백·쉼표로 나뉘므로 인코딩
const srcset = (src) => {
  const m = /^(\/uploads\/.+)(\.[^./]+)$/.exec(String(src || ''));
  if (!m) return '';
  const small = [900, 1200].map((w) => [m[1] + `-${w}w` + m[2], w]).filter(([s]) => fs.existsSync(path.join(ROOT, 'static', s)));
  return small.length ? ` srcset="${[...small, [src, (DIMS[src] || [1920])[0]]].map(([s, w]) => `${esc(setUrl(s))} ${w}w`).join(', ')}" sizes="100vw"` : '';
};
// 연도 단면 모션: 평소엔 가벼운 영상, 자동재생이 막히면(아이폰 절전·데이터 절약 모드) 움짤로 자동 교체
const ductMotion = (cls, en) => { const f = en ? 'duct-motion-en' : 'duct-motion', lb = en ? 'Double-wall chimney cross-section: outer casing, spacer, 25 mm air gap, inner pipe' : '이중연도 단면: 외부 커버, 스페이서, 25mm 공기단열층, 내부관'; const lg = `<ul class="dm-lg" aria-hidden="true">${(en ? [['Outer casing', 'STS304 or aluminized steel'], ['Spacer', 'Keeps the inner and outer walls apart'], ['Air gap', '25 mm'], ['Inner pipe', 'STS304']] : [['외부 커버', 'STS304 또는 알루미늄 도금강판'], ['스페이서', '내·외관 간격 유지'], ['공기단열층', '25mm'], ['내부관', 'STS304']]).map(([k, v]) => `<li><b>${k}</b>${v}</li>`).join('')}</ul>`; return (hasFile(`/uploads/${f}.mp4`) ? `<video class="${cls}" src="/uploads/${f}.mp4" poster="/uploads/${f}.jpg" data-anim="/uploads/${f}.webp" data-dm muted loop playsinline preload="none" disablepictureinpicture aria-label="${lb}"></video>
  <script>(function(){var v=document.currentScript.previousElementSibling;if(!v||v.tagName!=='VIDEO')return;var d=0;function sw(){if(d)return;d=1;var i=new Image();i.className=v.className;i.alt=v.getAttribute('aria-label')||'';i.decoding='async';i.src=v.getAttribute('data-anim');v.parentNode.replaceChild(i,v);}function go(){try{var p=v.play();if(p&&p.catch)p.catch(sw);}catch(e){sw();}setTimeout(function(){if(!d&&v.paused)sw();},3000);}if('IntersectionObserver' in window){var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){o.disconnect();go();}},{rootMargin:'200px'});o.observe(v);}else go();})();</script>` : `<img class="${cls}" src="/uploads/${f}.webp" alt="${lb}" loading="lazy" decoding="async">`) + lg; };
const telHref = (t) => 'tel:' + String(t).replace(/[^0-9+]/g, '');
const baseUrl = String(site.url || '').replace(/\/$/, '');
// 영문 페이지용: 국제전화 표기와 영문 주소 (주소가 바뀌면 여기도 함께 고칩니다)
const intl = (t) => '+82-' + String(t).replace(/^0/, '');
const ADDR_EN = '65, Jeonggeum-ro 238beon-gil, Gasan-myeon, Pocheon-si, Gyeonggi-do, Republic of Korea';

const stories = list(feed.posts).filter((p) => p && p.url && p.title);
const BLOG_URL = feed.blog || 'https://blog.naver.com/jungangyeondo';
// 주문제작 분류: 제목의 한글 이름으로 먼저, 없으면 괄호 안 코드로 (블로그 제목 규칙 '한글 이름 (코드) – 특징')
const STORY_CATS = [['곡관', /곡관/, /\bEL/], ['합류관', /합류/, /\b(MT|NT|SR)\b/], ['댐퍼', /댐퍼/, /\bDV\b/], ['후드', /후드/, null], ['삿갓', /삿갓/, /\b(SK|EC)\b/], ['연결관 · 플랜지', /오발|타원|주름관|직관|플랜지|연결/, /\b(FD|BJ|CF)\b/], ['린넨슈트', /린넨|리넨|슈트/, null]];
const storyCat = (t) => {
  const name = String(t || '').split(/\s[–-]\s/)[0];
  const ko = name.replace(/[()]/g, ' '), code = (name.match(/\(([^)]*)\)/) || [])[1] || '';
  // 괄호 안 한글(예: '삿갓 대용')도 이름으로 봄 · 한글 이름에 걸리는 분류는 모두 (예: 'Y형 합류 곡관' → 곡관·합류관), '연결관 · 플랜지'는 다른 분류가 없을 때만
  const LINK = '연결관 · 플랜지';
  let hit = STORY_CATS.filter(([n, k]) => n !== LINK && k.test(ko)).map((c) => c[0]);
  if (!hit.length) hit = STORY_CATS.filter(([n, k]) => n === LINK && k.test(ko)).map((c) => c[0]);
  // 코드에 걸리는 분류도 함께 (예: 'MT+FD' → 합류관 · 연결관 · 플랜지)
  STORY_CATS.forEach(([n, , c]) => { if (c && c.test(code) && !hit.includes(n)) hit.push(n); });
  if (!hit.length) return ['기타'];
  return STORY_CATS.map((c) => c[0]).filter((n) => hit.includes(n));
};
// 카드를 누르면 사이트 안 팝업(사진·요약·견적 문의)으로 — 전체 본문은 블로그에서 (main.js)
const storyCards = (a) => `<div class="bf">${a.map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener" data-story data-cat="${esc(storyCat(p.title).join('|'))}"${p.excerpt ? ` data-ex="${esc(p.excerpt)}"` : ''} data-imgs="${esc([p.image, ...list(p.more)].filter(Boolean).join('|'))}"${p.date ? ` data-date="${esc(p.date)}"` : ''}><span class="ph">${p.image ? img(p.image, p.title) : ''}</span><b>${esc(p.title)}</b></a>`).join('')}</div>`;
const storyFilter = (a) => {
  const n = {}; a.forEach((p) => storyCat(p.title).forEach((c) => { n[c] = (n[c] || 0) + 1; }));
  const cats = [...STORY_CATS.map((c) => c[0]), '기타'].filter((c) => n[c]);
  return `<div class="sf"><div class="filters" id="sfCats" role="group" aria-label="부속 분류">${['전체', ...cats].map((c, i) => `<button type="button" aria-pressed="${i === 0}" data-c="${esc(c)}">${esc(c)} <span>${c === '전체' ? a.length : n[c]}</span></button>`).join('')}</div><input id="sfQ" type="search" placeholder="부속 이름 · 코드 검색 (예: 곡관, DV)" aria-label="주문제작 사례 검색"></div><p class="note" id="sfNone" hidden>찾는 사례가 없습니다. 비슷한 형태도 제작할 수 있으니 문의해 주세요.</p>`;
};

// 카카오톡 채널 1:1 채팅 (문의 버튼)
const KAKAO = 'https://pf.kakao.com/_Irixan/chat';
const kakaoSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.32 4.62 6.74l-1.02 3.73c-.09.33.28.6.57.41l4.43-2.93c.46.05.93.05 1.4.05 5.52 0 10-3.58 10-8S17.52 3 12 3z"/></svg>';
const kakaoBox = `<a class="kk" href="${KAKAO}" target="_blank" rel="noopener">${kakaoSvg}<span><b>카카오톡으로 견적 문의하기</b><small>평일 08:30~17:30 · BM(자재 내역)을 보내 주시면 빠르게 견적을 안내해 드립니다</small></span></a>`;
// 휴대폰: 아래로 읽는 중엔 버튼을 숨겨 글을 가리지 않고, 위로 올리거나 맨 아래에 닿으면 다시 보여줌
const kakaoFloat = `<a class="kkf" href="${KAKAO}" target="_blank" rel="noopener" aria-label="카카오톡 문의" title="카카오톡 문의">${kakaoSvg}</a><script>(function(){var b=document.currentScript.previousElementSibling,y=scrollY,t=0;addEventListener('scroll',function(){if(t)return;t=requestAnimationFrame(function(){t=0;var n=scrollY,d=n-y,end=n+innerHeight>=document.documentElement.scrollHeight-80;if(innerWidth>700||end||n<120){b.classList.remove('hide');y=n;return}if(d>8){b.classList.add('hide');y=n}else if(d<-8){b.classList.remove('hide');y=n}});},{passive:true});})();</script>`;

// 스테인리스 연도: 한눈에 보는 사양 (FAQ 답변과 같은 내용)
const SPEC = [['재질', 'STS304 · AL', 'STS 포스코 · AL(알루미늄 강판) 포스코스틸리온'], ['관경', 'Ø200 ~', '발주서 규격에 맞춰 제작'], ['직관 표준 길이', '977 · 477mm', '길이 조절관(AG)으로 맞춤'], ['구성', '단관 · 이중관 · 삼중관', '25mm 공기층 · 보온 25T/50T/100T'], ['제작 기간', '평일 약 3일', '작은 관경은 더 빠르게 가능'], ['배송', '전국', '대신택배 · 대신화물 · 화물차']];
const specBox = `<div class="spec"><h3><i></i>한눈에 보는 사양</h3><dl>${SPEC.map(([k, v, n]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}<small>${esc(n)}</small></dd></div>`).join('')}</dl><div class="go"><span>BM(자재 내역)을 보내 주시면 빠르게 견적을 안내해 드립니다.</span><a href="${KAKAO}" target="_blank" rel="noopener">카카오톡 견적 문의 →</a></div></div>`;

const NAV = [
  { key: 'company', label: '회사소개', href: '/company/greeting/', sub: [['인사말', '/company/greeting/'], ['회사개요', '/company/overview/'], ['연혁', '/company/history/'], ['조직도', '/company/organization/'], ['오시는 길', '/company/location/']] },
  { key: 'business', label: '사업분야', href: '/business/', sub: [['사업분야', '/business/'], ['보유 설비 · 제작 기술', '/business/facility/']] },
  { key: 'product', label: '제품소개', href: '/product/stack/', sub: [['스테인리스 연도', '/product/stack/'], ['LPF 기밀연도', '/product/lpf/'], ['캐스케이드 연도', '/product/cascade/'], ['주요 부품 (3D)', '/product/parts/'], ['주문제작', '/projects/stories/'], ['조립 과정', '/product/stack/#assembly']] },
  { key: 'projects', label: '납품실적', href: '/projects/', sub: [['납품실적', '/projects/'], ['현장 사진', '/projects/gallery/'], ['시공 협력사', '/projects/partners/'], ['인증·특허', '/projects/certification/']] },
  { key: 'support', label: '고객지원', href: '/support/downloads/', sub: [['자료실', '/support/downloads/'], ['자주 묻는 질문', '/support/faq/'], ['온라인 문의', '/support/contact/']] },
];

const logo = `<img class="logo-img" src="/uploads/jungang-logo.png" alt="" width="328" height="150" decoding="async">`;

// 영문 페이지 메뉴 (문구는 여기서 직접 고칩니다)
const EN_NAV = [
  { key: 'about', label: 'About', href: '/en/about/' },
  { key: 'products', label: 'Products', href: '/en/products/chimney/', sub: [['Double-wall chimney', '/en/products/chimney/'], ['LPF gas-tight flue', '/en/products/lpf/']] },
  { key: 'references', label: 'References', href: '/en/references/' },
  { key: 'certification', label: 'Patents', href: '/en/certification/' },
  { key: 'contact', label: 'Contact', href: '/en/contact/' },
];
const EN_PAIR = { '/en/': '/', '/en/about/': '/company/greeting/', '/en/products/chimney/': '/product/stack/', '/en/products/lpf/': '/product/lpf/', '/en/references/': '/projects/', '/en/certification/': '/projects/certification/', '/en/contact/': '/support/contact/' };

function layout({ title, desc, url, section, body, image, en }) {
  const fullTitle = en ? title : title ? `${title} | 중앙연도` : site.seo_title;
  const d = desc || site.seo_description;
  const canonical = baseUrl + url;
  // 링크 공유 미리보기(카톡 등): 전용 이미지(1200×630)가 올라와 있으면 모든 페이지에 사용
  const OG = hasFile('/uploads/og-image.jpg') ? '/uploads/og-image.jpg' : '';
  const ogImg = baseUrl + (OG ? OG + '?v=' + ver(OG) : (image || home.about_image || ''));
  const globe = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>';
  // 한국어 ↔ 영어 같은 내용 페이지끼리 연결 (짝이 없으면 각 언어 첫 화면으로)
  const pair = en ? (EN_PAIR[url] || '/') : (Object.keys(EN_PAIR).find((k) => EN_PAIR[k] === url) || '/en/');
  const langLink = en ? `<a class="lang" href="${pair}" lang="ko" title="한국어로 보기">${globe}<span>한국어</span></a>` : `<a class="lang" href="${pair}" lang="en" title="View in English">${globe}<span>EN</span></a>`;
  const langM = en ? `<a class="lang-m" href="${pair}" lang="ko" aria-label="한국어로 보기">${globe}<span>KR</span></a>` : `<a class="lang-m" href="${pair}" lang="en" aria-label="View in English">${globe}<span>EN</span></a>`;
  const gnbEn = EN_NAV.map((n) => `<div class="item"><a href="${n.href}"${n.key === section ? ' aria-current="true"' : ''}>${n.label}</a>${n.sub ? `<div class="sub">${n.sub.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</div>` : ''}</div>`).join('');
  const mnavEn = '<b>JUNGANG YEONDO</b><a href="/en/">Home</a>' + EN_NAV.map((n) => n.sub ? `<b>${n.label}</b>${n.sub.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}` : `<a href="${n.href}">${n.label}</a>`).join('') + `<b>Language</b><a href="${pair}" lang="ko">한국어</a>`;
  const gnb = NAV.map((n) => `<div class="item"><a href="${n.href}"${n.key === section ? ' aria-current="true"' : ''}>${n.label}</a><div class="sub">${n.sub.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</div></div>`).join('');
  const mnav = NAV.map((n) => `<b>${n.label}</b>${n.sub.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}`).join('');
  return `<!doctype html>
<html lang="${en ? 'en' : 'ko'}">
<head>
<meta charset="utf-8">
${PRIVATE || /\/thanks\/$/.test(url || '') ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(d)}">
<link rel="canonical" href="${esc(canonical)}">
${(() => { const k = en ? EN_PAIR[url] : url, e = en ? url : Object.keys(EN_PAIR).find((x) => EN_PAIR[x] === url); return k && e ? `<link rel="alternate" hreflang="ko" href="${esc(baseUrl + k)}">\n<link rel="alternate" hreflang="en" href="${esc(baseUrl + e)}">` : ''; })()}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.short_name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImg)}">
${OG ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n' : ''}${site.naver_verification ? `<meta name="naver-site-verification" content="${esc(site.naver_verification)}">` : ''}
${site.google_verification ? `<meta name="google-site-verification" content="${esc(site.google_verification)}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&family=Barlow+Condensed:wght@400;500;600&family=Cinzel:wght@700&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@900&text=%28%EC%A3%BC%29%EC%A4%91%EC%95%99%EC%97%B0%EB%8F%84JUNGAYEOD%20&display=swap">
<link rel="stylesheet" href="/css/style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: site.name, alternateName: ['중앙연도', site.short_name, site.name_en], url: baseUrl || undefined, logo: baseUrl ? baseUrl + '/icon-192.png' : undefined, image: baseUrl && home.about_image ? baseUrl + home.about_image : undefined, telephone: site.tel, faxNumber: site.fax, email: site.email, address: { '@type': 'PostalAddress', streetAddress: site.address, addressRegion: '경기도', addressLocality: '포천시', addressCountry: 'KR' }, foundingDate: '2008', legalName: site.name, description: site.seo_description + ' 2008년 중앙스택으로 창업해 2013년 (주)중앙연도로 법인 전환했습니다.', sameAs: site.blog ? [site.blog] : undefined }).replace(/</g, '\\u003c')}</script>
</head>
<body class="over">
<header class="top" id="top">
  <div class="wrap">
    <a class="brand" href="${en ? '/en/' : '/'}" aria-label="${en ? 'JUNGANG YEONDO home' : esc(site.short_name) + ' 홈'}">${logo}<b>${en ? 'JUNGANG YEONDO' : esc(site.short_name)}</b></a>
    <nav class="gnb" aria-label="${en ? 'Main menu' : '주 메뉴'}">${en ? gnbEn : gnb}${langLink}</nav>
    ${langM}
    <button class="menu-btn" id="menuBtn" aria-expanded="false" aria-controls="mnav" aria-label="메뉴 열기"><span></span><span></span><span></span><em data-o="${en ? 'MENU' : '메뉴'}" data-c="${en ? 'CLOSE' : '닫기'}"></em></button>
  </div>
  <div class="mnav" id="mnav"><div class="wrap">${en ? mnavEn : mnav + '<b>Language</b><a href="/en/" lang="en">English</a>'}</div></div>
</header>
<main>
${body}
</main>
<section class="cta">
  ${img(home.cta_image, '', srcset(home.cta_image))}
  <div class="wrap">
    <div><div class="label" style="color:#F0656C">Contact Us</div><h2 style="margin-top:12px">${en ? 'Need a quotation?' : esc(home.cta_title)}</h2><p>${en ? 'Send us your drawings and equipment specifications. We will review them and reply with a proposal and quotation.' : esc(home.cta_text)}</p></div>
    <div>${en ? `<a class="tel" href="mailto:${esc(site.email)}" style="font-size:clamp(22px,2.6vw,34px)">${esc(site.email)}</a><div class="mail">TEL ${esc(intl(site.tel))} · FAX ${esc(intl(site.fax))}</div>` : `<a class="tel" href="${telHref(site.tel)}">${esc(site.tel)}</a><div class="mail">${esc(site.email)} · FAX ${esc(site.fax)}</div>`}</div>
  </div>
</section>
<footer>
  <div class="wrap">
    <a class="brand" href="${en ? '/en/' : '/'}" aria-label="${esc(site.short_name)} 홈">${logo}</a>
    ${en ? `<dl>
      <div><dt>Company</dt><dd>${esc(site.name_en)}</dd></div>
      <div><dt>Business Reg. No.</dt><dd>${esc(site.bizno)}</dd></div>
      <div><dt>Address</dt><dd>${esc(ADDR_EN)}</dd></div>
      <div><dt>TEL</dt><dd>${esc(intl(site.tel))}</dd></div>
      <div><dt>FAX</dt><dd>${esc(intl(site.fax))}</dd></div>
      <div><dt>E-mail</dt><dd>${esc(site.email)}</dd></div>
    </dl>` : `<dl>
      <div><dt>상호</dt><dd>${esc(site.name)}</dd></div>
      <div><dt>대표</dt><dd>${esc(site.ceo)}</dd></div>
      <div><dt>사업자등록번호</dt><dd>${esc(site.bizno)}</dd></div>
      <div><dt>주소</dt><dd>${esc(site.address)}</dd></div>
      <div><dt>TEL</dt><dd>${esc(site.tel)}</dd></div>
      <div><dt>FAX</dt><dd>${esc(site.fax)}</dd></div>
      <div><dt>E-mail</dt><dd>${esc(site.email)}</dd></div>
    </dl>`}
    <div class="c"><span>© ${new Date().getFullYear()} ${esc(site.name_en)} All rights reserved.${en ? '' : '<br>본 사이트의 사진·도면·카탈로그는 (주)중앙연도의 저작물로 무단 복제·사용을 금합니다.'}</span><span class="fl">${site.blog ? `<a class="blog" href="${esc(site.blog)}" target="_blank" rel="noopener"><i>N</i>${en ? 'Blog' : '블로그'}</a>` : ''}${en ? '<a href="/en/contact/">Contact</a>' : '<a href="/privacy/">개인정보처리방침</a>'}</span></div>
  </div>
</footer>
${en ? '' : kakaoFloat}
<script src="/js/main.js" defer></script>
${site.naver_analytics ? `<script>(function(){var k='jy_notrack',q=location.search,m=/[?&]notrack=([01])/.exec(q),n=false;try{if(m){if(m[1]==='1')localStorage.setItem(k,'1');else localStorage.removeItem(k);}n=localStorage.getItem(k)==='1';}catch(e){}if(m){var d=document.createElement('div');d.textContent=n?'이 브라우저는 방문 통계에서 제외됩니다.':'이 브라우저도 방문 통계에 다시 포함됩니다.';d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:999;background:#111A2B;color:#fff;padding:12px 18px;border-radius:6px;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.4)';document.body.appendChild(d);setTimeout(function(){d.remove();},4000);}if(n||navigator.webdriver||/HeadlessChrome|Lighthouse/i.test(navigator.userAgent))return;var s=document.createElement('script');s.src='https://wcs.pstatic.net/wcslog.js';s.onload=function(){if(!window.wcs_add)window.wcs_add={};wcs_add["wa"]=${JSON.stringify(String(site.naver_analytics))};if(window.wcs)wcs_do();};document.body.appendChild(s);})();</script>` : ''}
</body>
</html>`;
}

// 인증·특허 상단: 증서 사진이 왼쪽으로 끝없이 흘러가는 띠 (banner에 CMQ를 넣으면 사진 대신 이걸 표시)
const CMQ = '#cert-marquee';
const certMq = () => {
  const L = list(proj.patents).map((p) => ({ u: `/uploads/cert/cert-${p.number}-s.jpg`, a: `${p.type} 제${p.number}호 · ${p.title}` })).filter((p) => hasFile(p.u));
  const lpf = L.filter((p) => /10-1648312|40-2227790/.test(p.u)), rest = L.filter((p) => !lpf.includes(p));
  const row = (alt) => [...lpf, ...rest].map((p) => `<img src="${esc(p.u)}" alt="${alt ? esc(p.a) : ''}" width="480" height="679" decoding="async">`).join('');
  const items = row(false), first = row(true);
  return `<style>.subvis .cmq{position:absolute;inset:0;display:flex;align-items:center;overflow:hidden}.subvis .cmq-t{display:flex;width:max-content;animation:cmq 55s linear infinite}.subvis .cmq img{position:static;inset:auto;width:auto;height:clamp(210px,30vw,360px);aspect-ratio:480/679;object-fit:cover;opacity:.62;animation:none;margin-right:clamp(14px,1.6vw,24px);background:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45)}@keyframes cmq{to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){.subvis .cmq-t{animation:none}}</style><div class="cmq"><div class="cmq-t">${first}<span aria-hidden="true" style="display:contents">${items}${items}${items}</span></div></div>`;
};
function subPage({ en, title, banner, section, current, body }) {
  const nav = NAV.find((n) => n.key === section);
  const lnb = nav.sub.map(([l, h]) => `<a href="${h}"${h === current ? ' aria-current="true"' : ''}>${l}</a>`).join('');
  return `<section class="subvis">${banner === CMQ ? certMq() : img(banner, '', ' fetchpriority="high"' + srcset(banner)).replace(' loading="lazy"', '')}<div class="wrap"><div class="en">${esc(en)}</div><h1>${esc(title)}</h1></div></section>
<nav class="lnb" aria-label="${esc(nav.label)} 하위 메뉴"><div class="wrap">${lnb}</div></nav>
<div class="wrap">${body}</div>`;
}
const two = (label, h2, inner, extra = '') => `<div class="two"><header><span class="label">${esc(label)}</span><h2>${h2}</h2>${extra}</header><div>${inner}</div></div>`;

const pages = [];
const add = (url, opts) => pages.push({ url, html: layout({ url, ...opts }) });


const XSEC = `<svg class="xsec" viewBox="0 0 480 380" role="img" aria-label="이중연도 단면: 내부관, 25mm 공기층, 외부 커버">
<defs><radialGradient id="g1" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#3A2A34"/><stop offset="1" stop-color="#121826"/></radialGradient>
<linearGradient id="st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9D1DC"/><stop offset=".5" stop-color="#8A95A6"/><stop offset="1" stop-color="#D8DEE6"/></linearGradient></defs>
<circle cx="170" cy="190" r="150" fill="url(#st)"/><circle cx="170" cy="190" r="143" fill="#16233A"/>
<circle cx="170" cy="190" r="143" fill="none" stroke="#2B3B57" stroke-width="22" stroke-dasharray="2 6"/>
<circle cx="170" cy="190" r="112" fill="url(#st)"/><circle cx="170" cy="190" r="106" fill="url(#g1)"/>
<g fill="none" stroke="#F0656C" stroke-width="1.6" opacity=".85"><path d="M170 250 v-104 m-9 13 l9 -13 l9 13"/><path d="M134 236 v-74 m-8 11 l8 -11 l8 11"/><path d="M206 236 v-74 m-8 11 l8 -11 l8 11"/></g>
<g stroke="#7F8BA0" fill="none"><path d="M300 120 L330 90 H350"/><path d="M296 190 H350"/><path d="M262 240 L310 285 H350"/></g>
<circle cx="300" cy="120" r="3.5" fill="#fff"/><circle cx="296" cy="190" r="3.5" fill="#fff"/><circle cx="262" cy="240" r="3.5" fill="#fff"/>
<text x="356" y="86" class="b">외부 커버</text><text x="356" y="106">STS304 또는</text><text x="356" y="124">알루미늄 도금강판</text>
<text x="356" y="186" class="b">공기단열층</text><text x="356" y="208" class="r">25 MM</text>
<text x="356" y="281" class="b">내부관</text><text x="356" y="301">STS304</text></svg>`;
const LPF_SVG = `<svg viewBox="0 0 760 300" role="img" aria-label="LPF 이음부 단면도">
<rect x="40" y="70" width="680" height="4" fill="var(--ink)"/><rect x="40" y="74" width="680" height="110" fill="var(--bg-2)"/>
<rect x="40" y="184" width="320" height="10" fill="var(--muted)"/><rect x="400" y="184" width="320" height="10" fill="var(--muted)"/>
<rect x="350" y="124" width="12" height="70" fill="var(--muted)"/><rect x="398" y="124" width="12" height="70" fill="var(--muted)"/>
<circle cx="380" cy="146" r="10" fill="var(--red)"/>
<path d="M330 116 L380 98 L430 116 L430 134 L414 134 L380 116 L346 134 L330 134 Z" fill="var(--navy)"/>
<g stroke="var(--muted)" fill="none"><path d="M434 112 L520 92"/><path d="M392 150 L520 150"/><path d="M200 189 L200 230"/><path d="M200 74 L200 40"/></g>
<text x="526" y="96">V밴드 · STS304</text><text x="526" y="154">패킹 Ø6–8 (세라믹 / 내열실리콘)</text>
<text x="208" y="44">외부 커버</text><text x="60" y="132" class="r">25 MM AIR</text><text x="208" y="244">STS304 내부관</text>
<path d="M80 270 H680" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="5 5"/><text x="560" y="262" class="r">EXHAUST →</text></svg>`;

// ---------- HOME ----------
{
  const slides = list(home.slides);
  const sl = slides.map((s, i) => `<div class="slide${i === 0 ? ' on' : ''}" data-cap="${esc(s.caption)}">${i === 0 ? `<img src="${esc(s.image)}" alt="${esc(s.caption || site.short_name)}" fetchpriority="high"${srcset(s.image)}>` : img(s.image, s.caption, srcset(s.image))}</div>`).join('');
  const pad = (n) => String(n).padStart(2, '0');
  const numItem = (n) => `<b>${esc(n.value)}${n.suffix ? `<sup>${esc(n.suffix)}</sup>` : ''}</b><span>${esc(n.label)}</span>`;
  const numGroups = [];
  list(home.numbers).forEach((n) => { if (n.under && numGroups.length) numGroups[numGroups.length - 1].push(n); else numGroups.push([n]); });
  const nums = numGroups.map((g) => `<div>${g.map((n, i) => i ? `<div class="under">${numItem(n)}</div>` : numItem(n)).join('')}</div>`).join('');
  const specs = list(home.eng_specs).map((s) => `<li><span>${esc(s.label)}</span><span>${esc(s.value)}</span></li>`).join('');
  const names = list(proj.items).map((p) => `<span>${esc(p.name)}</span>`);
  const half = Math.ceil(names.length / 2);
  // 분야별 대표 현장 수 칸 (많은 순) + 데이터센터 → 누르면 납품실적 페이지가 그 분야로 걸러져 열림
  const secCnt = {}; list(proj.items).forEach((p) => { if (p.category) secCnt[p.category] = (secCnt[p.category] || 0) + 1; });
  const secs = Object.entries(secCnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, n, `/projects/?cat=${encodeURIComponent(k)}`]);
  if (list(proj.idc).length) secs.push(['데이터센터', list(proj.idc).length, '/projects/#idc']);
  const secGrid = secs.length ? `<div class="wrap"><div class="secgrid" style="--mc:${secs.length % 4 === 0 || secs.length % 3 !== 0 ? 4 : 3}">${secs.map(([k, n, h]) => `<a href="${h}" aria-label="${esc(k)} 대표 현장 ${n}곳 보기"><b>${n}<i>곳</i></b><span>${esc(k)}</span></a>`).join('')}</div><p class="secnote">대표 납품 현장 기준 · 누르면 분야별 실적으로 이동</p></div>` : '';
  // 대표 납품 현장 띠: 정부·공공기관 대표 현장 이름 (기관 상징·로고 없이 글자만)
  const GOV = '정부·공공기관', GOV_PICK = ['청와대', '한국은행', '대한민국 국가정보원', '서울 시의회', '감사원', '서울시 교육청'];
  const gov = GOV_PICK.map((n) => list(proj.items).find((p) => p.name === n)).filter(Boolean);
  const govBand = gov.length ? `<section class="govb" aria-label="대표 납품 현장"><div class="wrap"><div class="govb-l"><span class="label" style="margin:0">Featured Projects</span><b>대표 납품 현장</b></div><ul>${gov.map((p) => `<li>${esc(p.name.replace(/^대한민국\s+/, '').replace(/^서울\s+시의회$/, '서울시의회').replace(/^서울시\s+교육청$/, '서울시교육청'))}</li>`).join('')}</ul><a class="govb-m" href="/projects/?cat=${encodeURIComponent('전체')}">외 13,000곳 이상 <span aria-hidden="true">→</span></a></div></section>` : '';
  const row = (a) => a.join('') + a.join('');
  const photos = list(home.project_photos).slice(0, 3).map((p) => `<figure>${img(p.image, p.caption)}<figcaption><b>${esc(p.caption)}</b><span>${esc(p.year)}</span></figcaption></figure>`).join('');
  const ip = list(proj.patents).filter((p) => p.home).slice(0, 4).map((p) => `<div class="r"><span class="k">${esc(p.type)}</span><b>${esc(p.title)}</b><span class="n">${esc(p.number)}</span><span class="y">${esc(p.year)}</span></div>`).join('');

  add('/', {
    section: 'home', image: home.about_image || slides[0]?.image,
    body: `
<section class="hero" id="hero" data-interval="${Math.max(3, Number(home.slide_seconds) || 6)}">
  ${sl}
  <div class="hero-txt"><div class="wrap">
    <div class="en rise">${esc(home.hero_eyebrow)}</div>
    <h1 class="rise">${lines(home.hero_title)}</h1>
    <p class="rise">${br(home.hero_text)}</p>
    <div class="hero-cta rise"><a class="hbtn" href="/support/contact/">견적 문의 →</a><a class="hbtn ghost" href="/support/downloads/">카탈로그 받기</a><a class="hbtn ghost" href="/product/parts/">3D 모델 보기</a><a class="hbtn ghost" href="/product/stack/#assembly">조립 과정 보기</a></div>
  </div></div>
  <div class="hero-bar"><div class="wrap">
    <div class="cnt"><b id="sIdx">01</b> / ${pad(slides.length)}</div>
    <div class="prog"><i id="prog" class="run"></i></div>
    <div class="cap" id="sCap">${esc(slides[0]?.caption)}</div>
    <div class="scroll">Scroll ↓</div>
  </div></div>
</section>

${govBand}
<section class="pts" aria-label="중앙연도 강점"><div class="wrap"><a href="/projects/"><b class="num">13,000<sup>+</sup></b><span>전국 납품 현장</span></a><a href="/product/lpf/"><b>LPF 특허</b><span>특허 받은 기밀연도</span></a><a href="/business/facility/"><b>자체 공장</b><span>CNC 레이저 · 자동 심 용접</span></a><a href="/support/faq/"><b>평일 3일</b><span>제작 · 전국 배송</span><small>물량·관경에 따라 당겨지거나 늦어질 수 있습니다</small></a></div></section>
<section class="sec"><div class="wrap about">
  <div class="plate">${img(home.about_image, site.short_name)}</div>
  <div>
    <div class="label">About Jungang</div>
    <h2 class="h2">${br(home.about_title)}</h2>
    <p class="lead">${esc(home.about_text)}</p>
    <a class="arrow" href="/company/greeting/">회사소개 보기</a>
    <div class="nums">${nums}</div>
  </div>
</div></section>

<section class="ptiles">
  <a class="ptile" href="/product/stack/">${img(home.product1_image, home.product1_title)}<span class="plus" aria-hidden="true">+</span><div class="t"><div class="en">Product 01</div><h3>${esc(home.product1_title)}</h3><p>${esc(home.product1_text)}</p></div></a>
  <a class="ptile" href="/product/lpf/">${img(home.product2_image, home.product2_title)}<span class="plus" aria-hidden="true">+</span><div class="t"><div class="en">Product 02</div><h3>${esc(home.product2_title)}</h3><p>${esc(home.product2_text)}</p></div></a>
  <a class="ptile p3dv" href="/product/parts/" aria-label="3D 모델 보기 — 주요 부품"><video src="${hasFile('/uploads/parts3d-sus.mp4') ? '/uploads/parts3d-sus.mp4' : '/uploads/parts3d-loop.mp4?v=4'}" muted loop playsinline preload="none" aria-hidden="true"></video><span class="plus" aria-hidden="true">+</span><div class="t"><div class="en">3D Models</div><h3>3D 모델 보기</h3><p>주요 부품을 3D로 돌려보며 구조를 확인하세요.</p></div></a>
  <script>(function(){var v=document.querySelector('.p3dv video');if(!v)return;var d=0;function sw(){if(d)return;d=1;var i=new Image();i.src='${hasFile('/uploads/parts3d-sus.webp') ? '/uploads/parts3d-sus.webp' : '/uploads/parts3d-loop.webp?v=1'}';i.alt='';i.setAttribute('aria-hidden','true');v.parentNode.replaceChild(i,v);}function go(){try{var p=v.play();if(p&&p.catch)p.catch(sw);}catch(e){sw();}setTimeout(function(){if(v.paused)sw();},4000);}if('IntersectionObserver' in window){var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){o.disconnect();go();}},{rootMargin:'300px'});o.observe(v);}else go();})();</script>
</section>

<section class="sec eng"><div class="wrap">
  <div>
    <div class="big">25<small>mm</small></div>
    <h2>${esc(home.eng_title)}</h2>
    <p>${esc(home.eng_text)}</p>
    <ul>${specs}</ul>
  </div>
  ${ductMotion('eng-motion')}
</div></section>

<section class="sec"><div class="wrap">
  <div class="headrow"><div><div class="label">Projects</div><h2 class="h2">${br(home.projects_title)}</h2></div><a class="arrow" href="/projects/" style="margin-top:0">납품실적 전체</a></div>
</div>
  <div class="marq" aria-hidden="true"><div class="row" style="animation-duration:${Math.round(half * 1.8)}s">${row(names.slice(0, half))}</div><div class="row rev" style="animation-duration:${Math.round((names.length - half) * 2.1)}s">${row(names.slice(half))}</div></div>
  ${secGrid}
<div class="wrap"><div class="pgrid">${photos}</div></div></section>

${stories.length ? `<section class="sec" style="padding-top:0"><div class="wrap">
  <div class="headrow"><div><div class="label">Custom Fabrication</div><h2 class="h2">도면대로 만든 주문제작 사례</h2></div><a class="arrow" href="/projects/stories/" style="margin-top:0">주문제작 사례 전체</a></div>
  <div class="bfs" data-bfs>${storyCards(stories)}</div>
</div></section>

` : ''}<section class="sec tint"><div class="wrap">
  <div class="headrow"><div><div class="label">Technology</div><h2 class="h2">${br(home.tech_title)}</h2></div><a class="arrow" href="/projects/certification/" style="margin-top:0">인증·특허 전체</a></div>
  <div class="iprows">${ip}</div>
</div></section>`,
  });
}

// ---------- COMPANY ----------
add('/company/greeting/', {
  desc: '(주)중앙연도 대표이사 인사말 — 2000년부터 연도 시공 현장에서 쌓은 경험으로 스테인리스 이중연도를 만드는 전문 제조사입니다.',
  title: '인사말', section: 'company', image: company.banner,
  body: subPage({ en: 'Company', title: '인사말', banner: company.banner, section: 'company', current: '/company/greeting/', body:
    two('Greeting', '인사말', `<p class="quote">${br(company.greeting_quote)}</p><div class="prose">${paras(company.greeting_body)}</div><div class="sign"><span>${esc(company.greeting_sign_title)}</span><b>${esc(site.ceo)}</b></div>`) +
    (company.greeting_image ? `<div class="greet-img">${img(company.greeting_image)}</div><div style="height:clamp(56px,7vw,96px)"></div>` : '') }),
});
add('/company/overview/', {
  desc: '(주)중앙연도 회사개요 — 대표이사, 설립일, 사업자등록번호, 주요 사업, 본사·공장 주소와 연락처, 지식재산권 현황.',
  title: '회사개요', section: 'company', image: company.banner,
  body: subPage({ en: 'Company', title: '회사개요', banner: company.banner, section: 'company', current: '/company/overview/', body:
    two('Overview', '회사개요', `<table class="info">${list(company.overview_rows).map((r) => `<tr><th>${esc(r.label)}</th><td>${br(r.value)}</td></tr>`).join('')}</table>`) }),
});
add('/company/history/', {
  desc: '(주)중앙연도 연혁 — 2008년 중앙스택 개업, 2013년 법인 전환, 연도 관련 특허·디자인·상표 등록 이력.',
  title: '연혁', section: 'company', image: company.banner,
  body: subPage({ en: 'Company', title: '연혁', banner: company.banner, section: 'company', current: '/company/history/', body:
    two('History', '연혁', `<ul class="tl">${list(company.history).map((h) => `<li${h.highlight ? ' class="big"' : ''}><time>${esc(h.date)}</time><div><b>${esc(h.title)}</b>${h.note ? `<small>${esc(h.note)}</small>` : ''}</div></li>`).join('')}</ul>`) }),
});
const ORG_ICONS = {
  management: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 3.5h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4"/></svg>',
  production: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20.5V11l5 3v-3l5 3v-3l5 3V3.5h3v17z"/><path d="M3 20.5h18M7 17.5h2M12 17.5h2"/></svg>',
  rnd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 3.5h5M10.5 3.5v5.2L5.2 18a1.8 1.8 0 0 0 1.6 2.6h10.4a1.8 1.8 0 0 0 1.6-2.6l-5.3-9.3V3.5"/><path d="M7.6 14.5h8.8"/></svg>',
};
add('/company/organization/', {
  desc: '(주)중앙연도 조직도 — 관리부·생산부·연구개발팀의 담당 업무와 구성.',
  title: '조직도', section: 'company', image: company.banner,
  body: subPage({ en: 'Company', title: '조직도', banner: company.banner, section: 'company', current: '/company/organization/', body:
    two('Organization', '조직도', `${company.org_intro ? `<p class="lead org-lead">${br(company.org_intro)}</p>` : ''}<div class="org2"><div class="o-ceo"><span class="en">CEO</span><b>대표이사</b><small>${esc(site.ceo)}</small></div><div class="o-stem" aria-hidden="true"></div><div class="o-bus" aria-hidden="true"></div><ol class="o-dept" style="--n:${list(company.org).length || 1}">${list(company.org).map((o, i) => `<li><div class="o-top"><span class="o-ic" aria-hidden="true">${ORG_ICONS[o.icon] || ORG_ICONS.production}</span><span class="o-no en">${esc(o.en)}</span></div><b>${esc(o.name)}</b>${o.desc ? `<p>${esc(o.desc)}</p>` : ''}<ul class="o-tags">${list(o.items).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${list(o.members).length ? `<ul class="o-mem">${list(o.members).map((m) => `<li><strong>${esc(m.name)}</strong><span>${esc(m.title)}</span></li>`).join('')}</ul>` : ''}</li>`).join('')}</ol></div>`) }),
});
{
  const q = encodeURIComponent(site.address);
  add('/company/location/', {
    desc: `(주)중앙연도 오시는 길 — ${site.address}. 전화 ${site.tel}, 팩스 ${site.fax}.`,
    title: '오시는 길', section: 'company', image: company.banner,
    body: subPage({ en: 'Company', title: '오시는 길', banner: company.banner, section: 'company', current: '/company/location/', body:
      two('Location', '오시는 길', `<p style="font-size:clamp(20px,2vw,26px);font-weight:700">${esc(site.address)}<button class="copy" data-copy="${esc(site.address)}">주소 복사</button></p>
<div class="maplinks"><a href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">네이버 지도 ↗</a><a href="https://map.kakao.com/?q=${q}" target="_blank" rel="noopener">카카오맵 ↗</a>${site.blog ? `<a href="${esc(site.blog)}" target="_blank" rel="noopener">네이버 블로그 ↗</a>` : ''}</div>
<div class="mapbox"><iframe src="https://www.google.com/maps?q=${q}&z=15&hl=ko&output=embed" title="${esc(site.short_name)} 위치 지도" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
<table class="info" style="margin-top:44px"><tr><th>대표전화</th><td class="num"><a href="${telHref(site.tel)}">${esc(site.tel)}</a></td></tr><tr><th>팩스</th><td class="num">${esc(site.fax)}</td></tr><tr><th>이메일</th><td><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></td></tr><tr><th>방문 안내</th><td>${esc(company.visit_note)}</td></tr></table>`) }),
  });
}

// ---------- BUSINESS ----------
add('/business/', {
  desc: '중앙연도 사업분야 — 보일러·발전기·냉온수기 연도 제작과 발주 접수부터 현장 납품까지의 제작 과정.',
  title: '사업분야', section: 'business', image: biz.banner,
  body: subPage({ en: 'Business', title: '사업분야', banner: biz.banner, section: 'business', current: '/business/', body:
    two('Field', '적용 분야', `<div class="biz3">${list(biz.fields).map((f) => `<article><div class="im">${img(f.image, f.title)}</div><span class="en">${esc(f.label)}</span><b>${esc(f.title)}</b><p>${br(f.text)}</p>${/발전기/.test(f.title) && list(proj.idc).length ? `<a class="mlink" href="/projects/#idc" style="margin-top:12px;font-size:15px">데이터센터 실적 ${list(proj.idc).length}곳 보기 →</a>` : ''}</article>`).join('')}</div>`) +
    two('Process', '발주 접수부터 납품까지', `<ol class="flow">${list(biz.process).map((p, i, a) => { const ph = p.phase || ''; const pi = [...new Set(a.map((x) => x.phase || ''))].indexOf(ph); return `<li class="ph${pi + 1}"><div class="f-hd"><span class="f-no en">${String(i + 1).padStart(2, '0')}</span>${ph ? `<a class="f-ph" href="/company/organization/">${esc(ph)}</a>` : ''}</div><b>${esc(p.title)}</b><p>${esc(p.text)}</p>${p.link ? `<a class="f-link" href="${esc(p.link)}">${esc(p.link_text || '바로가기')} →</a>` : ''}</li>`; }).join('')}</ol>`) }),
});
add('/business/facility/', {
  desc: '중앙연도 보유 설비 — CNC 파이버 레이저 커팅, 자동 심 용접, 밑깎이 성형, 레이저 용접으로 스테인리스 연도를 제작합니다.',
  title: '보유 설비 · 제작 기술', section: 'business', image: hasFile(biz.facility_banner) ? biz.facility_banner : biz.banner,
  body: subPage({ en: 'Business', title: '보유 설비 · 제작 기술', banner: hasFile(biz.facility_banner) ? biz.facility_banner : biz.banner, section: 'business', current: '/business/facility/', body:
    two('Facility', esc(biz.facilities_title || '보유 설비 · 제작 기술'), `<div class="facil">${list(biz.facilities).filter((f) => hasFile(f.video) || hasFile(f.image1)).map((f) => { const tx = `<div class="tx">${f.en ? `<span class="en">${esc(f.en)}</span>` : ''}<b>${esc(f.title)}</b><p>${br(f.text)}</p></div>`; return hasFile(f.video) ? `<div class="row vid"><div class="ph"><video src="${esc(f.video)}"${f.poster ? ` poster="${esc(f.poster)}"` : ''} muted loop playsinline preload="none" disablepictureinpicture controlslist="nodownload" oncontextmenu="return false" data-auto${hasFile(String(f.video).replace(/\.mp4$/, '.webp')) ? ` data-anim="${esc(String(f.video).replace(/\.mp4$/, '.webp'))}"` : ''} aria-label="${esc(f.title)} 작업 영상"></video></div>${tx}</div>` : `<div class="row"><div class="ph">${img(f.image1, f.title)}${f.image2 ? img(f.image2, f.title) : ''}</div>${tx}</div>`; }).join('')}</div>`) }),
});

// ---------- PRODUCTS ----------
const ICONS = [
  `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="34" fill="none" stroke="var(--ink)" stroke-width="5"/></svg>`,
  `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--navy)" stroke-width="3"/><circle cx="60" cy="60" r="34" fill="none" stroke="var(--ink)" stroke-width="5"/></svg>`,
  `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="none" stroke="var(--navy)" stroke-width="3"/><circle cx="60" cy="60" r="49" fill="var(--bg-2)" stroke="var(--line)"/><circle cx="60" cy="60" r="42" fill="var(--bg)" stroke="var(--navy)" stroke-width="2"/><circle cx="60" cy="60" r="32" fill="none" stroke="var(--ink)" stroke-width="5"/></svg>`,
];
const asmSec = (items, title, id) => list(items).some((a) => hasFile(a.video) || hasFile(a.image)) ? `<div id="${id}" style="scroll-margin-top:150px">` + two('Assembly', esc(title || '조립 과정'), `<div class="facil asm">${list(items).filter((a) => hasFile(a.video) || hasFile(a.image)).map((a, i) => { const w = String(a.video || '').replace(/\.mp4$/, '.webp'); return `<div class="row"><div class="ph">${hasFile(a.video) ? `<video src="${esc(a.video)}"${a.poster ? ` poster="${esc(a.poster)}"` : ''} muted playsinline preload="none" disablepictureinpicture controlslist="nodownload" oncontextmenu="return false" data-auto data-th=".55"${hasFile(w) ? ` data-anim="${esc(w)}"` : ''}${(() => { const m = String(a.video).replace(/\.mp4$/, 'm.mp4'); return hasFile(m) ? ` data-m="${esc(m)}"${hasFile(m.replace(/\.mp4$/, '.jpg')) ? ` data-pm="${esc(m.replace(/\.mp4$/, '.jpg'))}"` : ''}${hasFile(m.replace(/\.mp4$/, '.webp')) ? ` data-am="${esc(m.replace(/\.mp4$/, '.webp'))}"` : ''}` : ''; })()} aria-label="${esc(a.title)} 조립 영상"></video>` : img(a.image, a.title)}</div><div class="tx"><span class="en">STEP ${String(i + 1).padStart(2, '0')}</span><b>${esc(a.title)}</b><p>${br(a.text)}</p></div></div>`; }).join('')}</div>`) + '</div>' : '';
add('/product/stack/', {
  title: '스테인리스 이중연도 (조립식 · STS304)', section: 'product', image: prod.stack_image,
  desc: '보일러·발전기용 조립식 스텐 이중연도 제조. STS304 내부관과 25mm 공기단열층, 단관·이중관·보온 삼중관까지 직접 만듭니다. 평일 약 3일 제작, 전국 배송.',
  body: subPage({ en: 'Products', title: '스테인리스 연도', banner: prod.stack_banner || prod.banner, section: 'product', current: '/product/stack/', body:
    two('Double-wall Stack', br(prod.stack_title), `<p class="quote" style="margin-bottom:20px">${br(prod.stack_quote)}</p><p class="lead" style="margin-top:0">${esc(prod.stack_intro)}</p>${specBox}<div class="duct-wide">${ductMotion('duct-motion')}</div>`) +
    two('Feature', '특징', `<div class="feat4">${list(prod.features).map((f) => `<div><span class="en">${esc(f.en)}</span><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('')}</div>`) +
    two('Line-up', '구성 · 관경 산정', `<div class="lineup2">${list(prod.lineup).map((l, i) => `<div class="row">${l.image ? `<div class="ph">${img(l.image, l.title)}</div>` : `<div class="ph ic">${ICONS[Math.min(i, 2)]}</div>`}<div class="tx">${l.en ? `<span class="en">${esc(l.en)}</span>` : ''}<b>${esc(l.title)}</b><p>${esc(l.text)}</p><span class="f">${esc(l.formula)}</span></div></div>`).join('')}</div><p class="note">${esc(prod.lineup_note)}</p>`) +
    asmSec(prod.assembly, prod.assembly_title, 'assembly') +
    two('Specification', '재질 · 두께 규격', `<div class="tw"><table class="tbl"><thead><tr><th>구분</th><th class="c">~ Ø900</th><th class="c">Ø1000 – 1500</th><th class="c">Ø1600 ~</th><th>재질</th></tr></thead><tbody>${list(prod.spec_rows).map((r) => `<tr><td>${esc(r.name)}</td><td class="c num">${esc(r.a)}</td><td class="c num">${esc(r.b)}</td><td class="c num">${esc(r.c)}</td><td>${esc(r.material)}</td></tr>`).join('')}</tbody></table></div><p class="note">${esc(prod.spec_note)}</p>
<div class="tw" style="margin-top:44px"><table class="tbl"><thead><tr><th>지지 철물</th><th>규격</th><th>설치 위치</th></tr></thead><tbody>${list(prod.support_rows).map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.spec)}</td><td>${esc(r.where)}</td></tr>`).join('')}</tbody></table></div>`) +
    two('Components', '주요 부품', `<div class="parts">${list(prod.parts).map((p) => `<div>${p.code ? `<code>${esc(p.code)}</code>` : ''}<b>${esc(p.title)}</b><span>${br(p.text)}</span></div>`).join('')}</div>`, `<p class="parts-more"><a href="/product/parts/">부품 3D로 돌려보기 →</a></p>`) }),
});

add('/product/parts/', {
  title: '연도 부품 – 곡관(엘보)·합류관·삿갓·마감캡·지지대 3D', section: 'product', image: prod.stack_image,
  desc: '스텐 이중연도 부품을 3D로 돌려 보세요. 곡관(엘보)·T·Y 합류관·길이 조절관(AG)·삿갓·마감캡·응축수 배출관·점검구·지지대·까치발까지 STS304로 직접 제작합니다.',
  body: subPage({ en: 'Products', title: '주요 부품', banner: prod.parts_banner || prod.stack_banner || prod.banner, section: 'product', current: '/product/parts/', body:
    two('Components', '주요 부품', `${prod.parts_intro ? `<p class="lead" style="margin-bottom:28px">${br(prod.parts_intro)}</p>` : ''}<div class="pcards">${list(prod.parts).map((p) => `<div class="pcard${p.model ? ' has3d' : ''}"><div class="ph">${p.model ? `<div class="p3d" data-model="${esc(p.model)}"><span class="hint">↻ 드래그해서 돌려보기</span></div>` : p.image ? img(p.image, p.title) : '<div class="noimg">사진 준비 중</div>'}</div><div class="tx"><div class="nm">${p.code ? `<code>${esc(p.code)}</code><i>·</i>` : ''}<b>${esc(p.title)}</b></div><span>${br(p.text)}</span></div></div>`).join('')}</div>${list(prod.parts).some((p) => p.model) ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js" defer></script><script src="/js/parts3d.js" defer></script>' : ''}`) }),
});
// LPF 페이지 상단: 특허·등록상표 강조 (증서 이미지가 있으면 썸네일 표시)
const lpfIp = (head = '') => {
  const items = [['특허', '10-1648312', '단열 연도 조립체'], ['등록상표', '40-2227790', 'LPF · Leakage Prevention Flange']];
  const has = (n) => fs.existsSync(path.join(ROOT, 'static/uploads/cert', `cert-${n}-s.jpg`));
  return `<style>.lpfip{margin:0 0 28px;padding:20px;border:1px solid var(--red);background:var(--bg-2)}.lpfip .tg{display:inline-block;padding:4px 10px;background:var(--red);color:#fff;font-size:12px;font-weight:600;letter-spacing:.08em}.lpfip .cs{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px}.lpfip a{display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center;color:inherit}.lpfip img{display:block;width:72px;height:auto;aspect-ratio:1/1.414;object-fit:cover;background:#fff;border:1px solid var(--line)}.lpfip span{display:block;font-size:12px;color:var(--red)}.lpfip b{display:block;font-size:15px;font-weight:600;line-height:1.4}.lpfip small{display:block;font-size:13px;color:color-mix(in srgb,var(--ink) 72%,#8fa3b8)}.lpfip p{margin:14px 0 0;font-size:14px;color:var(--muted)}@media (max-width:560px){.lpfip .cs{grid-template-columns:1fr}}</style><div class="lpfip"><span class="tg">PATENTED · 특허 기술</span>${head}<div class="cs">${items.map(([k, n, t]) => `<a href="${has(n) ? `/uploads/cert/cert-${n}.jpg` : '/projects/certification/'}"${has(n) ? ' target="_blank" rel="noopener"' : ''}>${has(n) ? `<img src="/uploads/cert/cert-${n}-s.jpg" alt="${esc(k)} 제${n}호 증서" width="480" height="679" loading="lazy" decoding="async">` : '<i></i>'}<div><span>${esc(k)} 제${n}호</span><b>${esc(t)}</b><small>증서 보기 →</small></div></a>`).join('')}</div><p>LPF는 (주)중앙연도·미래스택이 공동으로 보유한 특허 기술이자 등록상표입니다.</p></div>`;
};
const LPF_G = [['적용', '비상 발전기 · 콘덴싱 보일러'], ['패킹', '세라믹 · 실란트 (공장 부착)'], ['현장 시공', '맞대고 V밴드 체결'], ['특허', '제10-1648312호 · 상표 LPF']];
const lpfGlance = `<style>.lg{margin:32px 0 0;border-top:2px solid var(--red);background:var(--bg-2)}.lg dl{margin:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.lg dl div{padding:20px 22px;border-right:1px solid var(--line)}.lg dl div:last-child{border-right:0}.lg dt{font-size:13px;color:var(--muted);margin-bottom:6px}.lg dd{margin:0;font-size:16.5px;font-weight:600;line-height:1.5;word-break:keep-all}.lg .go{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 22px;border-top:1px solid var(--line);font-size:14.5px;color:var(--muted)}.lg .go a{color:var(--ink);font-weight:600;white-space:nowrap}@media (max-width:900px){.lg dl{grid-template-columns:1fr}.lg dl div{display:grid;grid-template-columns:76px 1fr;gap:12px;align-items:baseline;padding:14px 18px;border-right:0;border-bottom:1px solid var(--line)}.lg dl div:last-child{border-bottom:0}.lg dt{margin:0}main .lg dt{font-size:13.5px!important}main .lg dd{font-size:15.5px!important}.lg .go{flex-direction:column;align-items:flex-start;padding:14px 18px}}</style><div class="lg"><dl>${LPF_G.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="go"><span>BM(자재 내역)을 보내 주시면 빠르게 견적을 안내해 드립니다.</span><a href="${KAKAO}" target="_blank" rel="noopener">카카오톡 견적 문의 →</a></div></div>`;
// LPF 구조 설명: 용도별 패킹 카드 + 실사진 + 구조 그림 3개 (그림은 static/uploads/lpf-structure-0N.svg)
const LPF_FEAT = [
  ['플랜지 누설 3중 차단', '불연패킹과 내열실란트가 3중으로 막아,<br>기존 연도보다 훨씬 높은 기밀 성능을 발휘합니다.', 'LPF 플랜지 누설 3중 차단 구조'],
  ['강한 체결력과 강도', '플랜지 중간의 홈이 보강 역할을 해,<br>얇은 강판으로 만들어도 변형이 적고 튼튼합니다.<br>V밴드를 조이면 돌출부가 강하게 압착되어,<br>체결력이 높아집니다.', 'V밴드 체결 시 플랜지 돌출부 압착'],
  ['신축·팽창에도 견디는 구조', '온도 변화로 연도가 늘어나거나 휘어도,<br>플랜지 홈과 불연패킹이 이를 흡수하고 누설 경로를 끊어,<br>쉽게 새지 않습니다.', '신축·팽창으로 플랜지가 휘어도 누설 차단'],
];
const lpfStruct = `<style>.lst{margin:40px 0 0}.lst .ty{display:grid;grid-template-columns:1fr 1fr;gap:16px}.lst .ty>div{display:grid;grid-template-columns:1fr 40%;gap:20px;align-items:center;padding:16px 16px 16px 20px;border:1px solid var(--line);background:var(--bg-2)}.lst .ty h3{margin:0 0 6px;font-size:17px;font-weight:600}.lst .ty p{margin:0;font-size:14.5px;line-height:1.65;color:var(--muted);word-break:keep-all}.lst .ty b{display:block;margin-top:10px;font-size:14.5px;font-weight:600;color:var(--ink)}.lst .ty a{font-size:13.5px;color:var(--red)}.lst .ty img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}.lst .ph{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:32px}.lst figure{margin:0;min-width:0}.lst .ph img{width:100%;aspect-ratio:2/1;object-fit:cover;display:block;background:var(--bg-2)}.lst .ph .wide{grid-column:1/-1}.lst .ph .wide img{aspect-ratio:auto}.lst figcaption{margin-top:8px;font-size:14px;color:var(--muted);text-align:center}.lst h3.st{margin:56px 0 8px;font-size:22px;font-weight:600}.lst .ft{display:grid;grid-template-columns:1.05fr 1fr;gap:32px;align-items:center;padding:24px 0;border-top:1px solid var(--line)}.lst .ft img{width:100%;height:auto;display:block;background:#fff}.lst .ft h4{margin:0 0 10px;font-size:19px;font-weight:600}.lst .ft p{margin:0;font-size:15.5px;line-height:1.7;color:var(--muted);word-break:keep-all}@media (max-width:760px){.lst .ty,.lst .ph{grid-template-columns:1fr}.lst .ty>div{grid-template-columns:1fr 32%;gap:12px;padding:14px}.lst .ty img{aspect-ratio:1/1}.lst .ft{grid-template-columns:1fr;gap:14px}}main .lpf-story{grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 24px}main .lpf-story .wide{grid-column:auto}main .lpf-story img,main .lpf-story .wide img{aspect-ratio:4/3}main .lpf-story figcaption{font-size:15px!important;line-height:1.65}main .lpf-story figcaption b{font-size:17px}main .lpf-story figure,.lst .ph figure{cursor:zoom-in}@media (max-width:640px){main .lpf-story{grid-template-columns:1fr;gap:28px}}</style><div class="lst"><div class="ty"><div><img src="/uploads/lpf-packing-ceramic-01.jpg" alt="고온용 세라믹 패킹" loading="lazy" style="order:2"><div><h3>발전기용 LPF 연도</h3><p>플랜지에 불연 세라믹 패킹을 부착해,<br>고온의 배기가스 누설을 차단합니다.</p><b>800℃ 이상 24시간 가열 시험 통과</b><a href="/uploads/lpf-세라믹-패킹-시험성적서.pdf" target="_blank" rel="noopener">시험성적서 보기 →</a></div></div><div><img src="/uploads/lpf-packing-gray-01.jpg" alt="실란트 패킹" loading="lazy" style="order:2"><div><h3>보일러용 LPF 연도</h3><p>플랜지에 실란트 패킹을 부착해,<br>응축수의 누설을 차단합니다.</p><b>사용온도 230℃</b></div></div></div><div class="ph"><figure><img src="/uploads/lpf-silicone-ring-01.jpg" alt="내열 실리콘 패킹을 부착한 LPF 연도" loading="lazy"><figcaption>내열 실리콘 패킹을 부착한 LPF 연도</figcaption></figure><figure><img src="/uploads/lpf-section-01.jpg" alt="LPF 연도의 조립 단면" loading="lazy"><figcaption>LPF 연도의 조립 단면</figcaption></figure><figure class="wide"><img src="/uploads/lpf-vs-section-01.jpg" alt="일반 STS 연도와 LPF 연도의 단면 비교" loading="lazy"><figcaption>일반 STS 연도와 LPF 연도의 단면 비교</figcaption></figure></div><h3 class="st">LPF 연도의 구조</h3>${LPF_FEAT.map(([h, t, alt], i) => `<div class="ft"><img src="/uploads/lpf-structure-0${i + 1}.svg" alt="${esc(alt)}" width="480" height="340" loading="lazy"><div><h4>${esc(h)}</h4><p>${t}</p></div></div>`).join('')}</div>`;
const lpfSum = `<style>.lpfsum{margin-top:22px}.lpfsum .one{margin:0 0 14px;font-size:16px;font-weight:600;line-height:1.6}.lpfsum ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}.lpfsum li{padding:10px 14px;border-left:3px solid var(--red);background:var(--bg-2);font-size:14px;line-height:1.5;color:var(--muted)}.lpfsum li b{display:block;font-size:15px;font-weight:600;color:var(--ink)}</style><div class="lpfsum"><p class="one">패킹 홈 플랜지와 V밴드로 이음부를 밀착시켜 기밀성을 높인 특허 이중연도입니다.</p><ul><li><b>공장에서 패킹 장착 후 출하</b>관경에 맞춘 패킹을 끼운 상태로 납품됩니다.</li><li><b>현장은 V밴드 체결만</b>맞대고 V밴드만 조이면 이음부가 완성됩니다.</li><li><b>누설에 민감한 현장용</b>비상 발전기 · 콘덴싱 보일러 배기 라인</li></ul></div>`;
const lpfDev = prod.lpf_dev ? `<div style="margin:0 0 28px;padding:14px 16px;border-left:3px solid var(--red);background:var(--bg-2)"><span style="display:block;font-size:12px;color:var(--muted)">특허권 보유</span><b style="display:block;margin-top:2px;font-size:15px;line-height:1.5">${esc(prod.lpf_dev)}</b><a class="mlink" href="/projects/partners/" style="margin-top:10px;font-size:14px">시공 협력사 보기 →</a></div>` : '';
// 캐스케이드 연도 (보일러 여러 대를 메인 연도 하나에 묶는 연결관 NT75)
if (prod.cascade) {
  const C = prod.cascade;
  add('/product/cascade/', {
    title: '캐스케이드 연도', section: 'product', image: C.image || prod.banner,
    desc: C.desc || '',
    body: subPage({ en: 'Products', title: '캐스케이드 연도', banner: hasFile(C.banner) ? C.banner : (prod.stack_banner || prod.banner), section: 'product', current: '/product/cascade/', body:
      two('Cascade', esc(C.title || '캐스케이드 연도'), `${C.quote ? `<p class="quote" style="margin-bottom:20px">${br(C.quote)}</p>` : ''}<p class="lead" style="margin-top:0">${br(C.intro)}</p>${list(C.points).length ? `${lpfSum.slice(0, lpfSum.indexOf('</style>') + 8)}<div class="lpfsum"><ul>${list(C.points).map((p) => `<li><b>${esc(p.title)}</b>${br(p.text)}</li>`).join('')}</ul></div>` : ''}`) +
      (list(C.photos).some((p) => hasFile(p.image)) ? two('Gallery', '제작 · 설치 사진', `<div class="gal">${list(C.photos).filter((p) => hasFile(p.image)).map((p) => `<figure>${img(p.image, p.caption)}<figcaption>${esc(p.caption)}<span>${esc(p.year || '')}</span></figcaption></figure>`).join('')}</div>`) : '') }),
  });
}
add('/product/lpf/', {
  title: 'LPF 기밀연도 (발전기·콘덴싱 보일러용 특허 연도)', section: 'product', image: prod.banner,
  desc: 'LPF(Leakage Prevention Flange) 기밀연도 — 패킹 홈 플랜지와 V밴드로 이음부를 밀착시킨 특허 기밀단열연도. 비상 발전기·콘덴싱 보일러 배기 누설 방지용, STS304로 제작합니다.',
  body: subPage({ en: 'Products', title: 'LPF 기밀연도', banner: prod.lpf_banner || prod.banner, section: 'product', current: '/product/lpf/', body:
    two('Leakage Prevention Flange', 'LPF 기밀연도', `<p class="quote" style="margin-bottom:20px">${br(prod.lpf_quote)}</p><p class="lead" style="margin-top:0">패킹 홈 플랜지와 V밴드로 이음부를 밀착시킨 특허 이중연도입니다.<br>배기 누설에 민감한 현장에 사용합니다.</p>${lpfGlance}${lpfStruct}<div class="lpf-story"><figure class="wide"><img src="/uploads/lpf-flange-groove-01.jpg" alt="패킹 홈을 가공한 LPF 플랜지" loading="lazy" sizes="(max-width:640px) 50vw, 400px"><figcaption><b>플랜지 패킹 홈</b>플랜지 둘레에 홈을 성형해 패킹이 밀리지 않고 고르게 눌립니다.</figcaption></figure><figure><img src="/uploads/lpf-tee-01.jpg" alt="실란트 패킹을 부착한 LPF T분기관" loading="lazy" sizes="(max-width:640px) 50vw, 400px"><figcaption><b>이형관도 같은 방식</b>T분기관·엘보에도 홈과 패킹을 똑같이 적용합니다.</figcaption></figure><figure><img src="/uploads/lpf-sealant-02.jpg" alt="관경별로 실란트 패킹을 부착한 LPF 직관" loading="lazy" sizes="(max-width:640px) 50vw, 400px"><figcaption><b>공장에서 부착해 출하</b>현장에서는 맞대고 V밴드만 체결합니다.</figcaption></figure><figure class="wide"><img src="/uploads/lpf-shipped-gray-01.jpg" alt="회색 실란트 패킹을 부착해 출하 대기 중인 LPF 기밀연도" loading="lazy" sizes="(max-width:640px) 50vw, 400px"><figcaption><b>출하 대기 중인 LPF 기밀연도</b>회색 실란트 패킹을 부착한 상태입니다.</figcaption></figure></div>`) +
    (asmSec(prod.lpf_assembly, '조립 과정', 'assembly') || two('Assembly', '조립 순서', `<ol class="steps">${list(prod.steps).map((s) => `<li>${esc(s.text)}</li>`).join('')}</ol>`)) +
    two('Packing', '패킹 선택', `<div class="tw"><table class="tbl"><thead><tr><th>패킹</th><th>적용 조건</th><th>대표 장비</th></tr></thead><tbody>${list(prod.packing).map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.cond)}</td><td>${esc(r.equip)}</td></tr>`).join('')}</tbody></table></div><p class="note">${esc(prod.packing_note)}</p>`) +
    two('Manufacturing', '제작 기준', `<div class="tw"><table class="tbl"><thead><tr><th>연도 직경</th><th class="c">~ Ø900</th><th class="c">Ø1000 – 1500</th><th class="c">Ø1600 ~</th></tr></thead><tbody><tr><td>STS304 내부관 두께</td><td class="c num">${esc(prod.lpf_thickness?.a)}</td><td class="c num">${esc(prod.lpf_thickness?.b)}</td><td class="c num">${esc(prod.lpf_thickness?.c)}</td></tr></tbody></table></div><ul style="margin:32px 0 0;padding-left:20px;color:var(--muted);display:grid;gap:8px">${list(prod.mfg).map((m) => `<li>${esc(m.text)}</li>`).join('')}</ul>`) +
    two('Patent', '특허 · 상표', `${lpfIp()}${lpfDev}<p class="note">${esc(prod.lpf_note)}</p>`) }),
});

// ---------- PROJECTS ----------
const moreBtn = 'font:inherit;font-size:15px;width:100%;padding:14px 0;margin-top:-1px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);cursor:pointer';
  // 데이터센터(IDC) 실적: 현장 수 · 발전기 대수 · 연도 관경은 표에서 자동 계산
  // 해외 수출: content/projects.json의 exports — 대표 사진(cover)이 올라온 건만 납품실적에 카드로, 상세는 /projects/export/<slug>/
  // 단계(steps)마다 사진을 계속 추가하면 됨 (올라온 사진만 표시)
  const EXPS = list(proj.exports).filter((x) => x.slug && hasFile(x.cover));
  const expCss = '<style>.xcs{display:grid;gap:16px}.xc{display:grid;grid-template-columns:1.1fr 1fr;border:1px solid var(--line);color:inherit;transition:border-color .2s}a.xc:hover{border-color:var(--red)}.xc .ph{overflow:hidden}.xc .ph img{display:block;width:100%;height:100%;object-fit:cover;aspect-ratio:4/3;transition:transform .5s}a.xc:hover .ph img{transform:scale(1.03)}.xc .tx{padding:clamp(20px,3vw,36px);display:flex;flex-direction:column;gap:14px}.xc .bd{align-self:flex-start;font-size:12px;font-weight:700;color:#fff;background:var(--red);padding:3px 9px}.xc h3{margin:0;font-size:clamp(20px,2.2vw,26px);line-height:1.35}.xc dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;font-size:14.5px;line-height:1.55}.xc dt{color:var(--muted);font-size:13px}.xc dd{margin:0}.chain{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}.chain span{white-space:nowrap}.chain i{font-style:normal;color:var(--muted)}.chain .me{font-weight:700;color:var(--red)}.xc .go{margin-top:auto;font-weight:500;font-size:15px;color:var(--red)}.xs{counter-reset:s}.xs section{display:grid;grid-template-columns:minmax(0,300px) 1fr;gap:clamp(18px,3vw,40px);padding-block:clamp(28px,4vw,44px);border-top:1px solid var(--line)}.xs h3{margin:0;font-size:21px;line-height:1.35}.xs h3:before{counter-increment:s;content:counter(s,decimal-leading-zero);display:block;font-size:13px;color:var(--red);font-weight:700;margin-bottom:6px}.xs p{margin:10px 0 0;color:var(--muted);font-size:15px;line-height:1.7}.xs .gal{columns:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.xs .gal figure{margin:0}.xs .gal img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.xblog{display:inline-block;margin-top:28px;padding:12px 22px;border:1px solid var(--red);color:var(--red);font-weight:500;font-size:15px}@media (max-width:760px){.xc{grid-template-columns:1fr}.xc dl{font-size:13.5px}.xs section{grid-template-columns:1fr}.xs .gal{grid-template-columns:1fr 1fr}}</style>';
  const expDl = (x) => {
    const ch = String(x.chain || '').split(/\s*(?:→|->|>)\s*/).filter(Boolean);
    return `<dl>${x.client ? `<dt>발주처</dt><dd>${esc(x.client)}</dd>` : ''}${ch.length ? `<dt>발주 경로</dt><dd class="chain">${ch.map((c, i) => `<span${i === ch.length - 1 ? ' class="me"' : ''}>${esc(c)}</span>`).join('<i>→</i>')}</dd>` : ''}${x.dest ? `<dt>목적지</dt><dd>${esc(x.dest)}</dd>` : ''}${x.product ? `<dt>제품</dt><dd>${esc(x.product)}</dd>` : ''}${x.size ? `<dt>규격</dt><dd>${esc(x.size)}</dd>` : ''}${x.period ? `<dt>시기</dt><dd>${esc(x.period)}</dd>` : ''}${x.status ? `<dt>진행</dt><dd>${esc(x.status)}</dd>` : ''}</dl>`;
  };
  EXPS.forEach((x) => { if (x.title_en) EN_PAIR[`/en/references/export/${x.slug}/`] = `/projects/export/${x.slug}/`; });
  const exportCards = () => EXPS.length ? two('Export', '해외 수출', `${expCss}<div class="xcs">${EXPS.map((x) => `<a class="xc" href="/projects/export/${esc(x.slug)}/"><div class="ph">${img(x.cover, x.title)}</div><div class="tx"><span class="bd">해외 수출${x.dest ? ` · ${esc(x.dest)}` : ''}</span><h3>${esc(x.title)}</h3>${expDl(x)}<span class="go">수출 포장 과정 보기 →</span></div></a>`).join('')}</div>`) : '';
  EXPS.forEach((x) => {
    const steps = list(x.steps).map((s) => ({ ...s, ph: list(s.photos).map((p) => p.image || p).filter(hasFile) })).filter((s) => s.title && s.ph.length);
    add(`/projects/export/${x.slug}/`, {
      title: `해외 수출 · ${x.dest || x.title}`, section: 'projects', image: x.cover,
      desc: x.desc || `${site.short_name} 해외 수출 — ${x.title}. 수출 포장 과정을 소개합니다.`,
      body: subPage({ en: 'Export', title: '해외 수출', banner: x.cover, section: 'projects', current: '/projects/', body:
        two('Export', esc(x.title), `${expCss}${x.intro ? `<p class="lead" style="margin:0 0 22px">${br(x.intro)}</p>` : ''}<div class="xc" style="grid-template-columns:1fr;border:0"><div class="tx" style="padding:0">${expDl(x)}</div></div>`) +
        `<div class="xs">${steps.map((s) => `<section><div><h3>${esc(s.title)}</h3>${s.text ? `<p>${br(s.text)}</p>` : ''}</div><div class="gal">${s.ph.map((p) => `<figure>${img(p, s.title)}</figure>`).join('')}</div></section>`).join('')}</div>` +
        `<div style="padding-bottom:clamp(56px,7vw,96px)">${x.blog ? `<a class="xblog" href="${esc(x.blog)}" target="_blank" rel="noopener">블로그에서 자세히 보기 →</a> ` : ''}<a class="arrow" href="/projects/" style="margin-left:18px">납품실적으로</a></div>` }),
    });
  });
  const idcBlock = () => {
    const L = list(proj.idc); if (!L.length) return '';
    const gens = L.reduce((s, r) => s + [...String(r.scale || '').matchAll(/×\s*(\d+)\s*대/g)].reduce((a, m) => a + +m[1], 0), 0);
    const sizes = L.flatMap((r) => [...String(r.size || '').matchAll(/Ø\s*(\d+)|(\d+)\s*A/g)].map((m) => +(m[1] || m[2])));
    const lo = Math.min(...sizes), hi = Math.max(...sizes), fs = 'font-size:clamp(34px,4vw,52px)';
    const stat = (n, u, t) => `<div><b style="${fs}">${n}${u ? `<sup>${u}</sup>` : ''}</b><span>${t}</span></div>`;
    const SHOW = 4; // 처음엔 4곳만, 나머지는 '더보기'
    const rows = L.map((r, i) => `<tr${i >= SHOW ? ' hidden data-more' : ''}><td>${esc(r.name)}</td><td>${esc(r.scale)}</td><td style="white-space:nowrap">${esc(r.size)}</td><td style="color:var(--muted);white-space:nowrap">${esc(r.year)}</td></tr>`).join('');
    const more = L.length > SHOW ? `<button type="button" id="idcMore" aria-expanded="false" style="${moreBtn}">전체 ${L.length}곳 보기 ▾</button><script>(function(){var b=document.getElementById('idcMore');b.onclick=function(){var o=b.getAttribute('aria-expanded')!=='true';document.querySelectorAll('tr[data-more]').forEach(function(r){r.hidden=!o});b.setAttribute('aria-expanded',o);b.textContent=o?'접기 ▴':'전체 ${L.length}곳 보기 ▾';};})();</script>` : '';
    const credit = proj.idc_partner ? `<p class="note">설비 시공 ${esc(proj.idc_partner)}</p>` : '';
    return '<div id="idc">' + two('Data Center', esc(proj.idc_title || '데이터센터 비상발전기 연도'), `<div class="nums" style="margin-top:0;margin-bottom:36px">${stat(L.length, '곳', '데이터센터 현장')}${stat(gens, '대', '비상발전기')}${sizes.length ? stat('Ø' + hi, '', `연도 관경 Ø${lo}~Ø${hi}`) : ''}</div>
<div class="tw"><table class="tbl"><thead><tr><th>현장명</th><th>발전기 규모</th><th>연도 관경</th><th>연도</th></tr></thead><tbody>${rows}</tbody></table></div>${more}`, credit) + '</div>';
  };
{
  const items = list(proj.items);
  const cats = ['전체', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];
  const rows = items.map((r) => `<tr data-cat="${esc(r.category)}"><td>${esc(r.name)}</td><td style="color:var(--muted)">${esc(r.category)}</td><td>${esc(r.contractor) || '<span style="color:var(--muted)">—</span>'}</td></tr>`).join('');
  add('/projects/', {
    title: '납품실적', section: 'projects', image: proj.banner,
    desc: `${site.short_name} 연도 납품실적 — ${items.slice(0, 8).map((i) => i.name).join(', ')} 등 13,000곳 이상.`,
    body: subPage({ en: 'Projects', title: '납품실적', banner: proj.banner, section: 'projects', current: '/projects/', body:
      idcBlock() + two('Reference', '대표 납품 현장', `<div class="filters" id="filters" role="group" aria-label="분야 필터">${cats.map((c, i) => `<button type="button" aria-pressed="${i === 0}">${esc(c)}</button>`).join('')}</div>
<div class="searchrow"><span class="rcnt" id="countLine"><b>${items.length}</b> 개 현장</span><input id="q" type="search" placeholder="현장명 · 시공사 검색" aria-label="현장 검색"></div>
<div class="tw"><table class="tbl" id="rtable" data-show="9"><thead><tr><th>현장명</th><th>분야</th><th>시공사</th></tr></thead><tbody>${rows}</tbody></table></div>
<button type="button" id="refMore" aria-expanded="false" hidden style="${moreBtn}"></button>
<p class="note" id="noResult" hidden>검색 결과가 없습니다. 다른 이름으로 찾아보세요.</p>`, `<p class="note" style="margin-top:14px">${esc(proj.note)}</p>${list(proj.partners).length ? `<a href="/projects/partners/" style="display:inline-block;margin-top:22px;padding:12px 22px;border:1px solid var(--red);color:var(--red);font-weight:500;font-size:15px">시공 협력사 보기 →</a>` : ''}`) + exportCards() }),
  });
}
add('/projects/gallery/', {
  desc: '중앙연도 연도 납품 현장 사진 — 병원·공장·체육관 등 실제 설치 현장.',
  title: '현장 사진', section: 'projects', image: proj.banner,
  body: subPage({ en: 'Projects', title: '현장 사진', banner: proj.banner, section: 'projects', current: '/projects/gallery/', body:
    `<div style="padding-block:clamp(56px,7vw,96px)"><div class="gal">${list(proj.gallery).map((g) => `<figure>${img(g.image, g.caption)}<figcaption>${esc(g.caption)}<span>${esc(g.year)}</span></figcaption></figure>`).join('')}</div></div>` }),
});
// 블로그 자동 연동 안내 (최근 업데이트 = blogfeed.js가 마지막으로 블로그를 읽은 시각, 한국시간)
const syncAt = (() => { const d = new Date(feed.updated || ''); if (isNaN(d)) return ''; const k = new Date(d.getTime() + 9 * 3600e3); const p = (n) => String(n).padStart(2, '0'); return `${k.getUTCFullYear()}. ${p(k.getUTCMonth() + 1)}. ${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())}`; })();
// 반영 버튼: 통계 제외(?notrack=1)를 켠 브라우저(관리자 본인)에게만 보임 → 누르면 GitHub 배포를 바로 실행 (토큰은 그 브라우저에만 저장)
const syncBar = `<div class="bf-sync"><span class="live"><i></i>블로그 자동 연동</span><span>블로그 업로드 <b>즉시 반영</b></span><a class="bf-run" href="https://github.com/jungang-yeondo/jungang-yeondo.github.io/actions/workflows/pages.yml" target="_blank" rel="noopener" hidden>↻ Run workflow</a>${syncAt ? `<span class="at">최근 업데이트 ${syncAt}</span>` : ''}</div><script>(function(){var K='jy_gh_token',R='https://api.github.com/repos/jungang-yeondo/jungang-yeondo.github.io/actions/workflows/pages.yml/dispatches';try{if(localStorage.getItem('jy_notrack')!=='1')return}catch(e){return}document.querySelectorAll('.bf-run').forEach(function(a){a.hidden=false;a.addEventListener('click',function(ev){ev.preventDefault();if(a.dataset.busy)return;var t='';try{t=localStorage.getItem(K)||''}catch(e){}if(!t){t=(prompt('GitHub 토큰을 붙여 넣으세요 (이 브라우저에만 저장됩니다)')||'').trim();if(!t)return;try{localStorage.setItem(K,t)}catch(e){}}var old=a.textContent;a.dataset.busy=1;a.textContent='요청 중…';fetch(R,{method:'POST',headers:{'Authorization':'Bearer '+t,'Accept':'application/vnd.github+json'},body:JSON.stringify({ref:'main'})}).then(function(r){if(r.status===204){a.textContent='✓ 반영 시작 · 2분 뒤 새로고침';}else{if(r.status===401||r.status===403||r.status===404){try{localStorage.removeItem(K)}catch(e){}}a.textContent='실패('+r.status+') · 다시 누르기';}}).catch(function(){a.textContent='실패 · 다시 누르기'}).then(function(){setTimeout(function(){delete a.dataset.busy;a.textContent=old},8000)});});});})();</script>`;
const SB = hasFile('/uploads/banner-stories.jpg') ? '/uploads/banner-stories.jpg' : proj.banner;
add('/projects/stories/', {
  desc: '중앙연도 주문제작 사례 — 규격품으로 맞지 않는 연도·덕트·부속을 도면과 현장 조건에 맞춰 제작한 실제 사례입니다.',
  title: '주문제작', section: 'product', image: SB,
  body: subPage({ en: 'Products', title: '주문제작', banner: SB, section: 'product', current: '/projects/stories/', body:
    `<div style="padding-block:clamp(56px,7vw,96px)"><p class="bf-lead">규격품으로 맞지 않는 형태도 도면이나 스케치에 맞춰 제작합니다. 지금까지 주문제작한 연도와 부속을 소개합니다. 사진을 누르면 자세히 볼 수 있습니다.</p>${syncBar}${stories.length ? storyFilter(stories) + storyCards(stories) : '<p class="bf-lead">주문제작 사례를 준비 중입니다.</p>'}${kakaoBox}<p class="bf-more"><a class="arrow" href="${esc(BLOG_URL)}" target="_blank" rel="noopener">블로그에서 더 보기</a></p></div>` }),
});
// 시공 협력사: 대표 실적은 idc_partner와 items의 시공사 이름으로 자동 연결 ((주)·㈜·주식회사·공백 무시)
{
  const co = (s) => String(s || '').replace(/\(주\)|㈜|주식회사|\s/g, '');
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  const SHOW = 8; // 대표 실적은 8곳만 보이고 나머지는 더보기
  const card = (p) => {
    const n = co(p.name);
    const idc = n && co(proj.idc_partner) === n ? list(proj.idc).length : 0;
    const sites = n ? list(proj.items).filter((i) => co(i.contractor).includes(n)).map((i) => i.name) : [];
    const xs = n ? EXPS.filter((x) => co(x.client) === n) : [];
    const refs = idc || sites.length || xs.length ? `<div class="rf"><span>대표 실적</span>${idc ? `<div><a href="#idc" data-idc>데이터센터 비상발전기 연도 ${idc}곳 →</a></div>` : ''}${xs.map((x) => `<div><a href="/projects/export/${esc(x.slug)}/">해외 수출${x.dest ? ` · ${esc(x.dest)}` : ''} (${esc(x.title.replace(/^.*\((.+)\).*$/, '$1'))}) →</a></div>`).join('')}${sites.length ? `<p>${sites.slice(0, SHOW).map(esc).join(' · ')}</p>${sites.length > SHOW ? `<details class="more"><summary><span class="o">외 ${sites.length - SHOW}곳 더보기 ▾</span><span class="c">접기 ▴</span></summary><p>${sites.slice(SHOW).map(esc).join(' · ')}</p></details>` : ''}` : ''}</div>` : '';
    const ppl = list(p.contacts).map((c) => row(esc(c.role || '담당'), `${esc(c.name)}${c.phone ? ` <a class="ph" href="${esc(telHref(c.phone))}">${esc(c.phone)}</a>` : ''}`)).join('');
    return `<article><h3>${esc(p.name)}</h3>${p.tagline ? `<p class="tg">${esc(p.tagline)}</p>` : ''}${p.highlight ? `<div class="hl"><span class="bd">${esc(p.highlight)}</span>${p.highlight_text ? `<p>${esc(p.highlight_text)}</p>` : ''}${p.highlight_link ? `<a href="${esc(p.highlight_link)}">${esc(p.highlight_link_label || '자세히 보기')} →</a>` : ''}</div>` : ''}
<dl>${row('전화', p.tel && `<a href="${esc(telHref(p.tel))}">${esc(p.tel)}</a>`)}${row('팩스', esc(p.fax))}${row('이메일', p.email && `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`)}${ppl}${row('본사', esc(p.hq))}${row('공장', esc(p.factory))}</dl>${refs}</article>`;
  };
  // 협력사 카드: PC는 넓이에 맞춰, 휴대폰은 2장 나란히
  const ptnCss = '<style>.ptn .more{margin-top:8px}.ptn .more>p{margin-top:0}.ptn .more summary{list-style:none;cursor:pointer;display:inline-block;color:var(--muted);font-size:13px;border-bottom:1px solid currentColor;padding-bottom:1px}.ptn .more summary::-webkit-details-marker{display:none}.ptn .more summary:hover{color:var(--ink)}.ptn .more .c,.ptn .more[open] .o{display:none}.ptn .more[open] .c{display:inline}.ptn .more[open] summary{margin-top:8px}.ptn .more[open]{display:flex;flex-direction:column-reverse;align-items:flex-start}.ptn{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:14px}.ptn article{border:1px solid var(--line);padding:20px;min-width:0}.ptn h3{font-size:20px;margin:0;line-height:1.35}.ptn .tg{margin:4px 0 0;color:var(--muted);font-size:13.5px;line-height:1.5}.ptn dl{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:14px 0 0;font-size:13.5px;line-height:1.6}.ptn dt{color:var(--muted);font-size:12.5px}.ptn dd{margin:0}.ptn .ph{margin-left:6px;white-space:nowrap}.ptn .rf{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.ptn .rf span{display:block;font-size:12px;color:var(--muted)}.ptn .rf a{display:inline-block;margin-top:4px;color:color-mix(in srgb,var(--ink) 72%,#8fa3b8);font-weight:500;font-size:13.5px;padding-bottom:1px;border-bottom:1px solid color-mix(in srgb,var(--ink) 28%,transparent)}.ptn .rf p{margin:6px 0 0;font-size:13px;line-height:1.6}.ptn .hl{margin-top:12px;padding:10px 12px;border:1px solid var(--red)}.ptn .bd{display:inline-block;font-size:11px;font-weight:700;color:#fff;background:var(--red);padding:2px 7px}.ptn .hl p{margin:6px 0 0;font-size:13px;line-height:1.55}.ptn .hl a{display:inline-block;margin-top:4px;color:color-mix(in srgb,var(--ink) 72%,#8fa3b8);font-weight:500;font-size:13px;padding-bottom:1px;border-bottom:1px solid color-mix(in srgb,var(--ink) 28%,transparent)}@media (max-width:700px){.ptn{grid-template-columns:1fr 1fr;gap:8px}.ptn article{padding:14px 11px}.ptn h3{font-size:17px}.ptn .tg{font-size:12px}.ptn dl{display:block;margin-top:10px;font-size:12.5px;line-height:1.5}.ptn dt{font-size:11px;margin-top:8px}.ptn .rf{margin-top:12px;padding-top:10px}.ptn .rf span{font-size:12px}.ptn .rf a,.ptn .rf p{font-size:12px;line-height:1.5}.ptn .hl{margin-top:10px;padding:9px}.ptn .bd{font-size:12px;padding:2px 7px}.ptn .hl p,.ptn .hl a{font-size:12px;line-height:1.5}}</style>';
  add('/projects/partners/', {
    desc: '중앙연도 제품으로 현장을 시공하는 설비 협력사 안내 — 연락처와 대표 실적.',
    title: '시공 협력사', section: 'projects', image: hasFile(proj.partners_banner) ? proj.partners_banner : proj.banner,
    body: subPage({ en: 'Projects', title: '시공 협력사', banner: hasFile(proj.partners_banner) ? proj.partners_banner : proj.banner, section: 'projects', current: '/projects/partners/', body:
      two('Partners', '시공 협력사', `${ptnCss}<div class="ptn">${list(proj.partners).map(card).join('')}</div>`, proj.partners_note ? `<p class="note">${esc(proj.partners_note)}</p>` : '') + (list(proj.idc).length ? `<dialog id="idcDlg" aria-label="데이터센터 실적" style="width:min(1100px,94vw);max-height:88vh;padding:0 clamp(18px,3vw,40px);border:1px solid var(--line);background:var(--bg);color:var(--ink)"><button type="button" data-close aria-label="닫기" style="position:sticky;top:0;float:right;margin:14px -12px 0 0;width:44px;height:44px;font-size:26px;line-height:1;border:0;background:none;color:var(--ink);cursor:pointer;z-index:1">×</button>${idcBlock()}</dialog><style>#idcDlg::backdrop{background:rgba(5,9,16,.72)}#idcDlg .two{border-top:0;grid-template-columns:1fr;gap:28px;padding-block:40px 32px}</style><script>(function(){var d=document.getElementById('idcDlg');if(!d||!d.showModal)return;function open(e){e&&e.preventDefault();d.showModal();d.scrollTop=0;}document.querySelectorAll('[data-idc]').forEach(function(a){a.addEventListener('click',open)});d.querySelector('[data-close]').onclick=function(){d.close()};d.addEventListener('click',function(e){if(e.target===d)d.close()});if(location.hash==='#idc')open();})();</script>` : '') }),
  });
}
// 인증·특허 증서 이미지: static/uploads/cert/cert-<등록번호>.jpg (+ -s.jpg 썸네일)가 있으면 자동 표시
const certGrid = () => {
  const LPF = ['10-1648312', '40-2227790']; // LPF 특허·상표는 맨 위 강조 박스로 따로
  const L = list(proj.patents).filter((p) => !LPF.includes(p.number) && fs.existsSync(path.join(ROOT, 'static/uploads/cert', `cert-${p.number}-s.jpg`)));
  if (!L.length) return '';
  return lpfIp('<h3 style="margin:12px 0 0;font-size:20px;font-weight:600">LPF 기밀연도 핵심 특허 · 등록상표</h3>') + `<style>.certs{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(14px,2vw,24px);margin-bottom:48px}.certs a{display:block;color:inherit}.certs img{display:block;width:100%;height:auto;aspect-ratio:1/1.414;object-fit:cover;background:#fff;border:1px solid var(--line);transition:transform .3s}.certs a:hover img{transform:translateY(-4px)}.certs span{display:block;margin-top:10px;font-size:12px;color:var(--red)}.certs b{display:block;font-size:15px;font-weight:500;line-height:1.45}.certs small{display:block;font-size:13px;color:var(--muted)}@media (max-width:860px){.certs{grid-template-columns:repeat(2,1fr)}}</style><div class="certs">${L.map((p) => `<a href="/uploads/cert/cert-${esc(p.number)}.jpg" target="_blank" rel="noopener"><img src="/uploads/cert/cert-${esc(p.number)}-s.jpg" alt="${esc(p.type)} ${esc(p.title)} 증서" width="480" height="679" loading="lazy" decoding="async"><span>${esc(p.type)}</span><b>${esc(p.title)}</b><small>제 ${esc(p.number)} 호</small></a>`).join('')}</div>`;
};
// 기업 인증 (법무부 일자리 우수기업 등): 사진이 올라온 것만 표시, 누르면 크게 보기(.gal)
const awardSec = () => {
  const A = list(proj.awards).filter((a) => list(a.photos).some((p) => hasFile(p.image)));
  if (!A.length) return '';
  return two('Certification', '기업 인증', A.map((a) => `<div class="award"><div class="aw-tx"><span class="aw-k">${esc(a.issuer || '')}</span><b>${esc(a.title)}</b><dl>${a.number ? `<dt>인증번호</dt><dd>${esc(a.number)}</dd>` : ''}${a.period ? `<dt>인증기간</dt><dd class="num">${esc(a.period)}</dd>` : ''}</dl>${a.text ? `<p>${br(a.text)}</p>` : ''}</div><div class="gal aw-gal">${list(a.photos).filter((p) => hasFile(p.image)).map((p) => `<figure>${img(p.image, `${a.title} ${p.caption}`)}<figcaption>${esc(p.caption)}<span>${esc(p.year || '')}</span></figcaption></figure>`).join('')}</div></div>`).join(''));
};
const CB = hasFile('/uploads/banner-cert.jpg') ? '/uploads/banner-cert.jpg' : proj.banner; // 인증·특허 상단 사진 (사무실 증서 벽)
add('/projects/certification/', {
  desc: '중앙연도 특허·디자인·상표 등록 현황과 증서, 포스코 스테인리스 강판 등 원자재 인증.',
  title: '인증·특허', section: 'projects', image: CB,
  body: subPage({ en: 'Projects', title: '인증·특허', banner: CMQ, section: 'projects', current: '/projects/certification/', body:
    awardSec() +
    two('Patents', '특허 · 디자인 · 상표', certGrid() + `<div class="iprows" style="margin-top:0">${list(proj.patents).map((p) => `<div class="r"><span class="k">${esc(p.type)}</span><b>${esc(p.title)}</b><span class="n">${esc(p.number)}</span><span class="y">${esc(p.year)}</span></div>`).join('')}</div>`) +
    two('Material', '원자재 인증', `<div class="tw"><table class="tbl"><thead><tr><th>구분</th><th>발행</th><th>내용</th></tr></thead><tbody>${list(proj.materials).map((m) => `<tr><td>${esc(m.kind)}</td><td>${esc(m.issuer)}</td><td>${esc(m.content)}</td></tr>`).join('')}</tbody></table></div><p class="note">${esc(proj.materials_note)}</p>`) }),
});

// ---------- SUPPORT ----------
// 자주 묻는 질문 (content/support.json 의 faq)
if (list(sup.faq).length) {
  const F = list(sup.faq).filter((f) => f && f.question && f.answer);
  const cats = [...new Set(F.map((f) => f.category || '기타'))];
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: F.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer + (f.table && list(f.table.rows).length ? ' ' + list(f.table.rows).map((r) => `${r[0]}: ${list(f.table.head).slice(1).map((h, i) => `${h} ${r[i + 1]}`).join(', ')}`).join(' / ') + (f.table.unit ? ` (${f.table.unit})` : '') : '') } })) };
  add('/support/faq/', {
    desc: '중앙연도 자주 묻는 질문 — 견적 방법, 제작 기간, 배송, 재질(STS304), 이중관·삼중관, LPF 기밀연도, 주문제작 안내.',
    title: '자주 묻는 질문', section: 'support', image: sup.banner,
    body: subPage({ en: 'Customer', title: '자주 묻는 질문', banner: sup.banner, section: 'support', current: '/support/faq/', body:
      `<div style="padding-block:clamp(56px,7vw,96px)">${cats.map((c) => `<section class="faq"><h2>${esc(c)}</h2>${F.filter((f) => (f.category || '기타') === c).map((f) => `<details><summary>${esc(f.question)}</summary><div class="a"><p>${esc(f.answer)}</p>${f.table && list(f.table.rows).length ? `<div class="tw"><table class="ftbl">${f.table.caption ? `<caption>${esc(f.table.caption)}</caption>` : ''}<thead><tr>${list(f.table.head).map((h) => `<th scope="col">${esc(h).replace(/~/g, '~<wbr>')}</th>`).join('')}</tr></thead><tbody>${list(f.table.rows).map((r) => `<tr>${list(r).map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${f.link_url ? `<a class="arrow" href="${esc(f.link_url)}"${/^https?:/.test(f.link_url) ? ' target="_blank" rel="noopener"' : ''}>${esc(f.link_label || '바로가기')}</a>` : ''}</div></details>`).join('')}</section>`).join('')}<div class="faq-end"><p>찾으시는 답이 없으면 편하게 문의해 주세요.</p>${kakaoBox}</div></div><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }),
  });
}
add('/support/downloads/', {
  desc: '중앙연도 자료실 — 일반연도 카탈로그, LPF 기밀연도 카탈로그, LPF 패킹 시험성적서 PDF 내려받기.',
  title: '자료실', section: 'support', image: sup.banner,
  body: subPage({ en: 'Customer', title: '자료실', banner: sup.banner, section: 'support', current: '/support/downloads/', body:
    two('Download', '자료실', `<div class="dl">${list(sup.downloads).map((d) => {
      const ext = (String(d.file || '').split('.').pop() || 'PDF').toUpperCase();
      const right = d.file ? `<a class="get" href="${esc(d.file)}" download>내려받기 ↓</a>` : `<em>${esc(d.status || '준비 중')}</em>`;
      return `<div><span class="ext">${d.file ? esc(ext) : 'PDF'}</span><div><b>${esc(d.title)}</b><span>${esc(d.desc)}</span></div>${right}</div>`;
    }).join('')}</div>`) }),
});
add('/support/contact/', {
  desc: `연도 견적·기술 문의 — 온라인 문의 양식과 전화 ${site.tel}.`,
  title: '온라인 문의', section: 'support', image: sup.banner,
  body: subPage({ en: 'Customer', title: '온라인 문의', banner: sup.banner, section: 'support', current: '/support/contact/', body:
    two('Contact', '견적 · 기술 문의', `${kakaoBox}<form class="form" name="contact" method="POST" action="https://api.web3forms.com/submit">
<input type="hidden" name="access_key" value="f16da7f0-6f2c-494e-abbd-a1a7d74753d4">
<input type="hidden" name="subject" value="[중앙연도 홈페이지] 새 온라인 문의">
<input type="hidden" name="from_name" value="중앙연도 홈페이지">
<input type="hidden" name="redirect" value="${baseUrl}/support/contact/thanks/">
<input type="checkbox" name="botcheck" class="hidden" style="display:none" tabindex="-1" autocomplete="off">
<label>회사명 / 성함<input name="name" id="f-name" required></label>
<label>연락처<input name="phone" id="f-tel" type="tel" required placeholder="010-0000-0000"></label>
<label>이메일<input name="email" id="f-email" type="email" placeholder="선택"></label>
<label>문의 구분<select name="type" id="f-type">${list(sup.contact_types).map((t) => `<option>${esc(t.name)}</option>`).join('')}</select></label>
<label class="full">현장명<input name="site" id="f-site" placeholder="예) ○○병원 기계실"></label>
<label class="full">내용<textarea name="message" id="f-msg" required placeholder="장비 종류, 관경, 수량, 납기 등을 적어 주세요."></textarea></label>
<p class="full note" style="margin:0">도면·사양서는 ${esc(site.email)} 로 메일 보내 주시면 함께 검토합니다.</p>
<label class="agree full"><input type="checkbox" id="f-agree" name="agree" value="동의" required> 개인정보 수집·이용(문의 응대 목적)에 동의합니다. <a href="/privacy/" style="text-decoration:underline;white-space:nowrap">자세히</a></label>
<div class="full"><button class="btn" type="submit">문의 보내기 →</button></div>
</form>`, `<p class="note" style="margin-top:14px">${esc(sup.contact_intro)}</p><p class="num" style="font-size:30px;margin-top:28px;line-height:1.2"><a href="${telHref(site.tel)}">${esc(site.tel)}</a><button class="copy" data-copy="${esc(site.tel)}">복사</button></p><p style="color:var(--muted);margin-top:6px">${esc(site.email)}<button class="copy" data-copy="${esc(site.email)}">복사</button></p>`) }),
});
add('/support/contact/thanks/', {
  title: '문의 접수 완료', section: 'support', image: sup.banner,
  body: subPage({ en: 'Customer', title: '온라인 문의', banner: sup.banner, section: 'support', current: '/support/contact/', body:
    two('Thank you', '문의가 접수되었습니다', `<p class="lead" style="margin-top:0">${esc(sup.thanks_text)}</p><a class="arrow" href="/">홈으로</a>`) }),
});
add('/privacy/', {
  desc: '(주)중앙연도 개인정보처리방침 — 온라인 문의 시 수집 항목, 이용 목적, 보유 기간.',
  title: '개인정보처리방침', section: '', image: sup.banner,
  body: `<section class="subvis">${img(sup.banner, '', srcset(sup.banner)).replace(' loading="lazy"', '')}<div class="wrap"><div class="en">Privacy</div><h1>개인정보처리방침</h1></div></section><div class="wrap">${two('Privacy', '개인정보처리방침', `<div class="prose"><p>${esc(site.name)}(이하 "회사")는 온라인 문의 응대를 위해 아래와 같이 개인정보를 수집·이용합니다.</p>
<p><b>수집 항목</b><br>회사명/성함, 연락처, 이메일(선택), 현장명, 문의 내용</p>
<p><b>이용 목적</b><br>견적·기술 문의에 대한 회신 및 상담</p>
<p><b>보유 기간</b><br>문의 처리 완료 후 1년간 보관 후 파기합니다. 관계 법령에 따라 보존이 필요한 경우 해당 기간 동안 보관합니다.</p>
<p><b>파기 방법</b><br>보유 기간이 지나면 문의 메일과 관련 기록을 복구할 수 없도록 삭제합니다.</p>
<p><b>처리 위탁 및 국외 이전</b><br>온라인 문의 양식에 입력한 내용은 폼 전송 서비스 Web3Forms(web3forms.com)를 거쳐 회사 이메일로 전달됩니다. 이 과정에서 입력 내용이 국외에 있는 해당 서비스의 서버를 경유할 수 있습니다. 원하지 않으시면 전화·이메일로 문의해 주세요.</p>
${site.naver_analytics ? '<p><b>방문 기록 분석</b><br>방문 통계 확인을 위해 네이버 애널리틱스를 사용하며, 이 과정에서 쿠키가 사용될 수 있습니다. 브라우저 설정에서 쿠키 저장을 거부할 수 있습니다.</p>' : ''}
<p><b>문의처</b><br>${esc(site.name)} · ${esc(site.tel)} · ${esc(site.email)}</p>
<p>위 내용에 동의하지 않을 수 있으며, 동의하지 않을 경우 온라인 문의 이용이 제한될 수 있습니다. 전화·이메일 문의는 동의 없이 가능합니다.</p></div>`)}</div>`,
});


// ---------- ENGLISH (핵심 페이지 영문판 · 문구는 여기서 직접 고칩니다) ----------
{
  const L = list(proj.idc);
  const gens = L.reduce((s, r) => s + [...String(r.scale || '').matchAll(/×\s*(\d+)\s*대/g)].reduce((a, m) => a + +m[1], 0), 0);
  const sizes = L.flatMap((r) => [...String(r.size || '').matchAll(/Ø\s*(\d+)|(\d+)\s*A/g)].map((m) => +(m[1] || m[2])));
  const ipCount = list(proj.patents).length;
  const refs = ['Bank of Korea', 'Embassy of France in Korea', 'Asan Medical Center', 'Korea University Ansan Hospital', 'Inha University', 'Jamsil Indoor Stadium', 'SK hynix', 'Samsung Electronics Onyang Campus', 'Hyundai Motor Jeonju Plant', 'LG Energy Solution Ochang', 'NAVER Data Center GAK Sejong', 'Lotte World Busan'];
  const IP_EN = {
    '10-2955411': 'Insulated flue using rolling plates',
    '10-2917514': 'Flue with cooling channels',
    '10-2789643': 'Pipe connector for high-temperature exhaust gas',
    '10-2774048': 'Pipe assembly',
    '40-2227790': 'LPF · Leakage Prevention Flange',
    '10-2301203': 'Automated pipe pre-forming device and pipe manufacturing method',
    '30-1121362': 'Band for joining pipes',
    '10-1939190': 'Air duct assembly for flues',
    '10-1648312': 'Insulated flue assembly',
    '10-1457159': 'System for preventing condensation inside a flue',
  };
  const TYPE_EN = { 특허: 'Patent', 상표: 'Trademark', 디자인: 'Design' };
  const IDC_EN = {
    '김포 IDC 1단계': 'Gimpo data center, phase 1', '이퀴닉스 향동동 SLX2-3': 'Equinix Hyangdong SLX2-3', '가산 GAMMA PJ': 'Gasan GAMMA project',
    '경북 KT IDC': 'KT data center, Gyeongbuk', '강남 IDC': 'Gangnam data center', '가산동 IDC': 'Gasan-dong data center', '양주 SK B IDC': 'SK data center, Yangju',
    '이퀴닉스 향동동 SLX2-2': 'Equinix Hyangdong SLX2-2', '광주 NHN IDC': 'NHN data center, Gwangju', '이퀴닉스 향동동 SLX2-1': 'Equinix Hyangdong SLX2-1',
    '드림마크원 1·2차': 'Dream Mark One, phases 1–2', '상암동 IDC': 'Sangam-dong data center',
  };
  const scaleEn = (t) => String(t || '').replace(/디젤/g, 'Diesel').replace(/터빈/g, 'Turbine').replace(/kW\s*×\s*(\d+)\s*대/g, ' kW × $1');
  const card = (im, alt, t, p) => `<article>${im && hasFile(im) ? `<div class="im">${img(im, alt)}</div>` : ''}<h3>${t}</h3>${p}</article>`;
  const EN_LNB = [['About', '/en/about/'], ['Double-wall chimney', '/en/products/chimney/'], ['LPF gas-tight flue', '/en/products/lpf/'], ['References', '/en/references/'], ['Patents', '/en/certification/'], ['Contact', '/en/contact/']];
  const enSub = ({ label, title, banner, current, body }) => `<section class="subvis">${banner === CMQ ? certMq() : img(banner, '', ' fetchpriority="high"' + srcset(banner)).replace(' loading="lazy"', '')}<div class="wrap"><div class="en">${esc(label)}</div><h1>${esc(title)}</h1></div></section>
<nav class="lnb" aria-label="Section menu"><div class="wrap">${EN_LNB.map(([l, h]) => `<a href="${h}"${h === current ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div></nav>
<div class="wrap enpage">${body}</div>`;
  const enAdd = (url, key, { title, desc, image, label, banner, body }) => add(url, { en: true, section: key, image, title: `${title} | JUNGANG YEONDO`, desc, body: enSub({ label, title, banner, current: url, body }) });
  const more = (h, t) => `<p style="margin-top:22px"><a class="arrow" href="${h}">${t}</a></p>`;
  const stackBanner = hasFile(prod.stack_banner) ? prod.stack_banner : prod.banner;
  const lpfBanner = hasFile(prod.lpf_banner) ? prod.lpf_banner : prod.banner;
  const nums = `<div class="nums" style="margin-top:36px"><div><b>2008</b><span>Founded</span></div><div><b>13,000<sup>+</sup></b><span>Sites supplied</span></div><div><b>${ipCount}</b><span>Patents, design &amp; trademark registrations</span></div></div>`;
  const aboutText = `<div class="prose"><p>${esc(site.name_en)} manufactures prefabricated stainless steel chimney and flue systems for boilers, emergency generators and absorption chiller-heaters.</p><p>Our founder worked on chimney installation sites from 2000 before opening the workshop in 2008, and the company was incorporated in 2013. That hands-on experience still guides how we build: sections that go together quickly on site, with joints designed to stay gas-tight.</p><p>We fabricate to order from the contractor's drawings and have supplied more than 13,000 sites across Korea, as well as projects overseas.</p></div>`;
  const mfgList = `<ul class="enlist"><li><b>CNC fiber laser cutting</b><span>Parts are cut directly from CAD flat patterns, so even curved fittings come out to consistent dimensions.</span></li><li><b>Automatic seam welding</b><span>Pipe bodies are welded on an automatic seam welder for uniform quality along the whole seam.</span></li><li><b>Flange forming</b><span>Dedicated equipment forms the pipe ends for V-band assembly, with an even profile all the way around.</span></li><li><b>Laser and TIG welding</b><span>Fittings are assembled with laser welding, which keeps distortion and discoloration of thin stainless sheet low, and with TIG welding where it suits the part.</span></li></ul>`;
  const SPEC_EN = [['Material', 'STS304 · AL', 'POSCO stainless steel · aluminum-coated steel by POSCO Steeleon'], ['Diameter', 'Ø200 and up', 'Made to the sizes on your order'], ['Straight sections', '977 · 477 mm', 'Adjustable-length sections for exact fit'], ['Construction', 'Single · double · triple wall', '25 mm air gap · 25, 50 or 100 mm insulation'], ['Lead time', 'About 3 working days', 'Small diameters can be faster'], ['Delivery', 'Nationwide in Korea', 'Export shipments by arrangement']];
  const specEn = `<div class="spec"><h3><i></i>Specifications at a glance</h3><dl>${SPEC_EN.map(([k, v, n]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}<small>${esc(n)}</small></dd></div>`).join('')}</dl><div class="go"><span>Send us your bill of materials and we will reply with a quotation.</span><a href="/en/contact/">Request a quotation →</a></div></div>`;
  const thick = `<div class="tw"><table class="tbl"><thead><tr><th>Flue diameter</th><th class="c">up to Ø900</th><th class="c">Ø1000 – 1500</th><th class="c">Ø1600 and up</th></tr></thead><tbody><tr><td>STS304 inner pipe</td><td class="c num">0.8 mm</td><td class="c num">1.2 mm</td><td class="c num">1.5 mm</td></tr><tr><td>Outer casing, outdoor (STS304)</td><td class="c num">0.6 mm</td><td class="c num">0.8 mm</td><td class="c num">1.2 mm</td></tr><tr><td>Outer casing, indoor (aluminum-coated steel)</td><td class="c num">0.8 mm</td><td class="c num">0.8 mm</td><td class="c num">1.2 mm</td></tr></tbody></table></div><p class="note">Other lengths, materials and thicknesses are available on request.</p>`;
  const ASM_EN = [
    ['Apply sealant', 'Heat-resistant sealant is filled evenly along the groove inside the V-band.'],
    ['Hang the V-band', 'The V-band is first hung on the flange at the end of the lower section.'],
    ['Join the sections', 'The next section is lowered so the two flanges meet inside the V-band.'],
    ['Bolt the V-band', 'Bolts go through the two brackets at the ends of the V-band and are tightened to lock the inner pipes together.'],
    ['Fit the C-cover', 'A C-cover is hooked onto the grooves of the outer casing to cover the V-band completely, then bolted.'],
    ['Finished joint', 'The joint is neatly closed by the C-cover.'],
  ];
  const ASM_LPF_EN = ASM_EN.map((x, i) => i === 1 ? ['Hang the V-band', 'The V-band is first hung on the flange that carries the factory-bonded gasket.'] : i === 2 ? ['Join the sections', 'The grooved flange of the next section is lowered so the groove and gasket lock together.'] : x);
  const asmEn = (items, T, title) => asmSec(list(items).map((a, i) => ({ ...a, title: (T[i] || [])[0] || a.title, text: (T[i] || [])[1] || a.text })), title, 'assembly').replace(/ 조립 영상"/g, ' (assembly video)"');
  const certImg = (n) => hasFile(`/uploads/cert/cert-${n}-s.jpg`);

  // 1. 영문 첫 화면
  add('/en/', {
    en: true, section: 'en', image: home.about_image,
    title: 'Stainless Steel Chimney & Flue Systems | JUNGANG YEONDO',
    desc: 'JUNGANG YEONDO is a Korean manufacturer of prefabricated stainless steel double-wall chimney systems and LPF gas-tight flues for boilers, generators and absorption chiller-heaters.',
    body: `<section class="subvis">${img(stackBanner, 'Stainless steel chimney sections ready for shipment', ' fetchpriority="high"' + srcset(stackBanner)).replace(' loading="lazy"', '')}<div class="wrap"><div class="en">Stainless Steel Chimney · Since 2008</div><h1>Stainless steel chimney systems, built to order in Korea</h1></div></section>
<div class="wrap enpage">
${two('About', 'A manufacturer focused on one product', aboutText + nums + more('/en/about/', 'About the company'))}
${two('Products', 'Product range', `<div class="encards">
${card(home.product1_image, 'Prefabricated stainless steel double-wall chimney', 'Prefabricated double-wall chimney', `<p>A Type 304 stainless steel (STS304) inner pipe, a 25&nbsp;mm air gap for insulation, and an outer casing in stainless steel or aluminum-coated steel. Single, double and insulated triple wall.</p><p><a class="mlink" href="/en/products/chimney/">Specifications →</a></p>`)}
${card(home.product2_image, 'LPF gas-tight flue', 'LPF gas-tight flue', `<p>A patented flange joint: the gasket sits in a groove formed in the flange and a V-band clamp compresses it evenly. Gaskets are bonded at the factory.</p><p><a class="mlink" href="/en/products/lpf/">How it works →</a></p>`)}
${card('', '', 'Fittings and supports', `<p>Everything needed to complete a chimney line: elbows, tees and Y-junctions, reducers, adjustable-length sections, expansion bellows, dampers, drain sections, rain caps, and wall and floor supports.</p><p><a class="mlink" href="/product/parts/">View the parts in 3D →</a></p>`)}
</div>`)}
${two('Manufacturing', 'Made in our own plant', `<div class="prose"><p>All fabrication is done at our plant in Pocheon, Gyeonggi-do.</p></div>${mfgList}`)}
${two('References', 'Selected projects', `${L.length ? `<p class="lead" style="margin-top:0">Emergency generator exhaust systems for ${L.length} data centers: ${gens} generators in total, with flue diameters from Ø${Math.min(...sizes)} to Ø${Math.max(...sizes)}.</p>` : ''}<ul class="enrefs">${refs.slice(0, 6).map((r) => `<li>${r}</li>`).join('')}</ul>${more('/en/references/', 'All references')}`)}
</div>`,
  });

  // 2. 회사 소개
  const hist = [['2026', `Certified as an Excellent Employer by the Ministry of Justice (No. 105)`]].concat(
    list(proj.patents).map((p) => [p.year, `${TYPE_EN[p.type] || p.type} registered: ${IP_EN[p.number] || p.title} (No. ${p.number})`]),
    [['2013', `Incorporated as ${site.name_en}`], ['2008', 'Founded as Jungang Stack, a chimney fabrication workshop']]);
  enAdd('/en/about/', 'about', {
    title: 'About Us', label: 'Company', banner: home.cta_image, image: home.about_image,
    desc: 'JUNGANG YEONDO, founded in 2008 in Pocheon, Korea, fabricates prefabricated stainless steel chimney and flue systems to order and has supplied more than 13,000 sites.',
    body: two('About', 'A manufacturer focused on one product', aboutText + nums) +
      two('History', 'Milestones', `<div class="tw"><table class="tbl"><tbody>${hist.map(([y, t]) => `<tr><td class="num" style="width:90px">${esc(y)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div>`) +
      two('Manufacturing', 'Made in our own plant', `<div class="prose"><p>Cutting, forming, welding and assembly are all done at our plant in Pocheon, Gyeonggi-do, about an hour north of Seoul.</p></div>${mfgList}`) +
      two('Location', 'Head office and plant', `<table class="info"><tr><th>Company</th><td>${esc(site.name_en)}</td></tr><tr><th>Address</th><td>${esc(ADDR_EN)}</td></tr><tr><th>Tel / Fax</th><td class="num">${esc(intl(site.tel))} / ${esc(intl(site.fax))}</td></tr><tr><th>E-mail</th><td><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></td></tr></table>${more('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ADDR_EN), 'Open in Google Maps')}`),
  });

  // 3. 스테인리스 이중연도
  enAdd('/en/products/chimney/', 'products', {
    title: 'Double-wall Chimney', label: 'Products', banner: stackBanner, image: prod.stack_image,
    desc: 'Prefabricated stainless steel double-wall chimney: STS304 inner pipe, 25 mm air gap, single, double and insulated triple wall, Ø200 and up, 977 / 477 mm sections.',
    body: two('Double-wall Chimney', 'Prefabricated stainless steel chimney', `<p class="lead" style="margin-top:0">A Type 304 stainless steel (STS304) inner pipe and an outer casing are held 25&nbsp;mm apart by spacers. The air gap insulates the flue without any extra work on site, and the sections join with V-band clamps.</p>${specEn}<div class="duct-wide">${ductMotion('duct-motion', true)}</div>`) +
      two('Features', 'Why it works', `<div class="feat4"><div><span class="en">Economy</span><b>Compact and quick to install</b><p>Optimized outer diameters take less shaft space, and precise prefabricated sections cut installation time on site.</p></div><div><span class="en">Durability</span><b>Corrosion resistant</b><p>The STS304 inner pipe resists the chemicals in exhaust gas and acidic condensate for a long service life.</p></div><div><span class="en">Insulation</span><b>Insulated by design</b><p>The 25&nbsp;mm air gap provides basic insulation, with added insulation for hot or exposed runs.</p></div><div><span class="en">Safety</span><b>Gas-tight joints</b><p>Tight joints keep exhaust and harmful gases inside the flue.</p></div></div>`) +
      two('Line-up', 'Construction and outer diameter', `<div class="lineup2">${[['Single Wall', 'Single wall', 'One layer of STS304 pipe, for exposed runs inside a plant room where no insulation is needed.', 'Outer Ø = D'], ['Double Wall · Air Insulated', 'Air-insulated double wall', 'Inner pipe and casing held 25 mm apart. The standard construction, with no extra insulation work needed.', 'Outer Ø = D + 50'], ['Triple Wall · 50T', 'Insulated triple wall, 50 mm', '50 mm insulation and an outer jacket added outside the double wall, reducing heat loss and condensation outdoors.', 'Outer Ø = D + 150'], ['Triple Wall · 100T', 'Insulated triple wall, 100 mm', 'Two layers of 50 mm insulation for cold climates and long outdoor runs.', 'Outer Ø = D + 250']].map(([en, t, x, f], i) => { const im = (list(prod.lineup)[i] || {}).image; return `<div class="row">${im ? `<div class="ph">${img(im, t)}</div>` : ''}<div class="tx"><span class="en">${en}</span><b>${t}</b><p>${x}</p><span class="f">${f}</span></div></div>`; }).join('')}</div><p class="note">D = inner pipe diameter. A 25 mm insulation option that fills the air gap is also available.</p>`) +
      two('Thickness', 'Sheet thickness by diameter', thick) +
      asmEn(prod.assembly, ASM_EN, 'How the sections join') +
      two('Fittings', 'Fittings and supports', `<p class="lead" style="margin-top:0">45° and 90° elbows, tees and Y-junctions, reducers, adjustable-length sections, expansion bellows for generator lines, dampers, drain sections, inspection ports, rain caps, and wall and floor supports. Special fittings are made to drawings.</p>${more('/product/parts/', 'View the parts in 3D')}`),
  });

  // 4. LPF 기밀연도
  enAdd('/en/products/lpf/', 'products', {
    title: 'LPF Gas-tight Flue', label: 'Leakage Prevention Flange', banner: lpfBanner, image: prod.banner,
    desc: 'LPF (Leakage Prevention Flange) gas-tight flue: a patented grooved flange with a factory-bonded gasket, clamped by a V-band. For emergency generators and condensing boilers.',
    body: two('Leakage Prevention Flange', 'LPF gas-tight flue', `<p class="lead" style="margin-top:0">LPF is our patented joint for double-wall flues. A groove formed around the flange holds the gasket in place, and a V-band clamp compresses it evenly around the joint. Gaskets are bonded at the factory, so on site the sections are simply aligned and clamped.</p>`) +
      two('Design', 'How it is made', `<div class="encards">${card('/uploads/lpf-flange-groove-01.jpg', 'LPF flange with a gasket groove', 'Grooved flange', '<p>A groove is formed around the flange. The gasket sits in it, so it cannot slip or fall out during assembly.</p>')}${card('/uploads/lpf-tee-01.jpg', 'LPF tee with a bonded gasket', 'Fittings too', '<p>Tees, elbows and other fittings get the same groove and gasket, so every joint in the line is equally tight.</p>')}${card('/uploads/lpf-sealant-02.jpg', 'LPF sections with factory-bonded gaskets', 'Bonded at the factory', '<p>Each gasket is bonded to the flange with a thin bead of sealant before shipment. On site, the sections are aligned and clamped with the V-band.</p>')}</div>`) +
      two('Gaskets', 'Choosing the gasket', `<div class="tw"><table class="tbl"><thead><tr><th>Gasket</th><th>Use when</th><th>Typical equipment</th></tr></thead><tbody><tr><td>Ceramic (non-combustible)</td><td>Exhaust temperatures are high</td><td>Emergency generators</td></tr><tr><td>Heat-resistant silicone</td><td>Condensate leakage is a concern</td><td>Condensing boilers, equipment with economizers</td></tr></tbody></table></div><p class="note">The ceramic gasket has been heat-tested at over 800&nbsp;°C for 24 hours. For condensing equipment, a heat-resistant coating on the inside of the inner pipe is available as an option. Joints use a 260–300&nbsp;°C heat-resistant sealant.</p>`) +
      two('Patent', 'Patent and trademark', `<table class="info"><tr><th>Patent</th><td>Insulated flue assembly · No. 10-1648312</td></tr><tr><th>Trademark</th><td>LPF · Leakage Prevention Flange · No. 40-2227790</td></tr><tr><th>Rights</th><td>Held jointly by ${esc(site.name_en)} and Mirae Stack</td></tr></table>${more('/en/certification/', 'All patents and certificates')}`) +
      asmEn(prod.lpf_assembly, ASM_LPF_EN, 'Assembly'),
  });

  // 5. 납품실적
  const gal = list(proj.gallery).filter((g) => hasFile(g.image) && /^\/uploads\/gallery-/.test(g.image)).slice(0, 9);
  // 해외 수출 (영문): title_en이 있는 건만
  const EXPE = EXPS.filter((x) => x.title_en);
  const expDlEn = (x) => `<dl>${x.project_en ? `<dt>Project</dt><dd>${esc(x.project_en)}</dd>` : ''}${x.dest_en ? `<dt>Destination</dt><dd>${esc(x.dest_en)}</dd>` : ''}${x.product_en ? `<dt>Product</dt><dd>${esc(x.product_en)}</dd>` : ''}${x.size_en ? `<dt>Size</dt><dd>${esc(x.size_en)}</dd>` : ''}${x.period_en ? `<dt>Date</dt><dd>${esc(x.period_en)}</dd>` : ''}${x.status_en ? `<dt>Scope</dt><dd>${esc(x.status_en)}</dd>` : ''}</dl>`;
  const enExp = () => EXPE.length ? two('Export', 'Overseas projects', `${expCss}<div class="xcs">${EXPE.map((x) => `<a class="xc" href="/en/references/export/${esc(x.slug)}/"><div class="ph">${img(x.cover, x.title_en)}</div><div class="tx"><span class="bd">Export${x.dest_en ? ` · ${esc(x.dest_en)}` : ''}</span><h3>${esc(x.title_en)}</h3>${expDlEn(x)}<span class="go">See export packing →</span></div></a>`).join('')}</div>`) : '';
  EXPE.forEach((x) => {
    const steps = list(x.steps).map((s) => ({ t: s.title_en, d: s.text_en, ph: list(s.photos).map((p) => p.image || p).filter(hasFile) })).filter((s) => s.t && s.ph.length);
    enAdd(`/en/references/export/${x.slug}/`, 'references', {
      title: x.title_en, label: 'Export', banner: x.cover, image: x.cover,
      desc: x.desc_en || `JUNGANG YEONDO export: ${x.title_en}. How the chimney sections were packed for sea transport.`,
      body: two('Export', esc(x.title_en), `${expCss}${x.intro_en ? `<p class="lead" style="margin:0 0 22px">${br(x.intro_en)}</p>` : ''}<div class="xc" style="grid-template-columns:1fr;border:0"><div class="tx" style="padding:0">${expDlEn(x)}</div></div>`) +
        `<div class="xs">${steps.map((s) => `<section><div><h3>${esc(s.t)}</h3>${s.d ? `<p>${br(s.d)}</p>` : ''}</div><div class="gal">${s.ph.map((p) => `<figure>${img(p, s.t)}</figure>`).join('')}</div></section>`).join('')}</div>` +
        `<div style="padding-bottom:clamp(56px,7vw,96px)"><a class="arrow" href="/en/references/">Back to references</a></div>`,
    });
  });
  enAdd('/en/references/', 'references', {
    title: 'References', label: 'Projects', banner: hasFile(proj.banner) ? proj.banner : stackBanner, image: home.cta_image,
    desc: `JUNGANG YEONDO references: more than 13,000 sites in Korea, including emergency generator exhaust systems for ${L.length} data centers.`,
    body: two('References', 'More than 13,000 sites', `<p class="lead" style="margin-top:0">Hospitals, universities, factories, public buildings and data centers across Korea, supplied through mechanical contractors and installation partners.</p><ul class="enrefs">${refs.map((r) => `<li>${r}</li>`).join('')}</ul>`) + enExp() +
      (L.length ? two('Data centers', 'Emergency generator exhaust for data centers', `<p class="lead" style="margin-top:0">${L.length} data centers, ${gens} generators in total, flue diameters from Ø${Math.min(...sizes)} to Ø${Math.max(...sizes)}.</p><div class="tw"><table class="tbl"><thead><tr><th>Year</th><th>Project</th><th>Generators</th><th>Flue</th></tr></thead><tbody>${L.map((r) => `<tr><td class="num">${esc(r.year)}</td><td>${esc(IDC_EN[r.name] || r.name)}</td><td>${esc(scaleEn(r.scale))}</td><td class="num">${esc(r.size)}</td></tr>`).join('')}</tbody></table></div>`) : '') +
      (gal.length ? two('Gallery', 'Site photos', `<div class="gal">${gal.map((g) => `<figure>${img(g.image, 'Chimney installation site')}<figcaption><span>${esc(g.year || '')}</span></figcaption></figure>`).join('')}</div>`) : ''),
  });

  // 6. 인증·특허
  const aw = list(proj.awards)[0];
  const AW_CAP = { 인증서: 'Certificate', '인증패 전달': 'Presentation', '현판 제막': 'Unveiling', '기념 촬영': 'Group photo' };
  enAdd('/en/certification/', 'certification', {
    title: 'Patents & Certification', label: 'Certification', banner: CMQ, image: home.about_image,
    desc: `JUNGANG YEONDO holds ${ipCount} patent, design and trademark registrations in Korea, including the LPF gas-tight flue patent and trademark.`,
    body: (aw && list(aw.photos).some((p) => hasFile(p.image)) ? two('Certification', 'Excellent Employer certification', `<div class="award"><div class="aw-tx"><span class="aw-k">Ministry of Justice, Republic of Korea</span><b>Excellent Employer certification</b><dl><dt>No.</dt><dd>105</dd><dt>Valid</dt><dd class="num">${esc(aw.period || '')}</dd></dl><p>Certified by the Ministry of Justice in October 2026. The certification ceremony was held at our head office in November 2026.</p></div><div class="gal aw-gal">${list(aw.photos).filter((p) => hasFile(p.image)).map((p) => `<figure>${img(p.image, AW_CAP[p.caption] || p.caption)}<figcaption>${esc(AW_CAP[p.caption] || p.caption)}</figcaption></figure>`).join('')}</div></div>`) : '') +
      two('Patents', 'Patents, design and trademark', `<style>.certs{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(14px,2vw,24px);margin-bottom:40px}.certs a{display:block;color:inherit}.certs img{display:block;width:100%;height:auto;aspect-ratio:1/1.414;object-fit:cover;background:#fff;border:1px solid var(--line)}.certs span{display:block;margin-top:10px;font-size:12px;color:var(--red)}.certs b{display:block;font-size:15px;font-weight:500;line-height:1.45}.certs small{display:block;font-size:13px;color:var(--muted)}@media (max-width:860px){.certs{grid-template-columns:repeat(2,1fr)}}</style><div class="certs">${list(proj.patents).filter((p) => certImg(p.number)).map((p) => `<a href="/uploads/cert/cert-${esc(p.number)}.jpg" target="_blank" rel="noopener"><img src="/uploads/cert/cert-${esc(p.number)}-s.jpg" alt="${esc(TYPE_EN[p.type] || p.type)} certificate: ${esc(IP_EN[p.number] || p.title)}" width="480" height="679" loading="lazy" decoding="async"><span>${esc(TYPE_EN[p.type] || p.type)} · ${esc(p.year)}</span><b>${esc(IP_EN[p.number] || p.title)}</b><small>No. ${esc(p.number)}</small></a>`).join('')}</div><p class="note">Registered with the Korean Intellectual Property Office. Certificates are shown in Korean; click to enlarge.</p>`) +
      two('Material', 'Raw material certification', `<div class="tw"><table class="tbl"><thead><tr><th>Type</th><th>Issued by</th><th>Covers</th></tr></thead><tbody><tr><td>KS product certification</td><td>POSCO</td><td>Cold-rolled stainless steel sheet and strip · KS D 3698</td></tr><tr><td>KS product certification</td><td>POSCO</td><td>Hot-rolled stainless steel sheet and strip · KS D 3705</td></tr><tr><td>Product certification · test report</td><td>POSCO Steeleon</td><td>Coated steel sheet for outer casings</td></tr><tr><td>Test report</td><td>Daeheung Chemical</td><td>Flue accessories</td></tr></tbody></table></div><p class="note">Copies of the original certificates are available on request.</p>`),
  });

  // 7. 문의 (영문 양식 → 회사 메일)
  enAdd('/en/contact/', 'contact', {
    title: 'Contact', label: 'Contact', banner: sup.banner, image: home.cta_image,
    desc: 'Contact JUNGANG YEONDO for quotations on stainless steel chimney and LPF gas-tight flue systems.',
    body: two('Contact', 'Inquiries and quotations', `<form class="form" name="contact-en" method="POST" action="https://api.web3forms.com/submit">
<input type="hidden" name="access_key" value="f16da7f0-6f2c-494e-abbd-a1a7d74753d4">
<input type="hidden" name="subject" value="[중앙연도 홈페이지] 영문 문의 (English inquiry)">
<input type="hidden" name="from_name" value="JUNGANG YEONDO website (EN)">
<input type="hidden" name="redirect" value="${baseUrl}/en/contact/thanks/">
<input type="checkbox" name="botcheck" class="hidden" style="display:none" tabindex="-1" autocomplete="off">
<label>Company / Name<input name="name" required autocomplete="organization"></label>
<label>E-mail<input name="email" type="email" required autocomplete="email"></label>
<label>Phone<input name="phone" type="tel" placeholder="Optional" autocomplete="tel"></label>
<label>Country<input name="country" autocomplete="country-name"></label>
<label class="full">Message<textarea name="message" required placeholder="Equipment type, flue diameter, quantities, delivery schedule, etc."></textarea></label>
<p class="full note" style="margin:0">Drawings and specifications can be sent to ${esc(site.email)}.</p>
<label class="agree full"><input type="checkbox" name="agree" value="agreed" required> I agree that the information above may be used to reply to my inquiry.</label>
<div class="full"><button class="btn" type="submit">Send inquiry →</button></div>
</form>`, `<table class="info cinfo" style="margin-top:20px"><tr><th>E-mail</th><td><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></td></tr><tr><th>Tel</th><td class="num">${esc(intl(site.tel))}</td></tr><tr><th>Fax</th><td class="num">${esc(intl(site.fax))}</td></tr><tr><th>Hours</th><td style="white-space:normal">Mon–Fri 08:30–17:30 (KST)</td></tr></table><p class="note" style="margin-top:14px">${ADDR_EN.split(/,\s*/).reduce((r, w, i, A) => r + `<span style="white-space:nowrap">${esc(w)}${i < A.length - 1 ? ',' : ''}</span>${i < A.length - 1 ? ' ' : ''}`, '')}</p><p class="note">Catalogs (PDF, in Korean)${list(sup.downloads).filter((d) => d.file && /카탈로그/.test(d.title)).map((d) => `<br><a href="${esc(d.file)}" download style="text-decoration:underline;white-space:nowrap">${/LPF/.test(d.title) ? 'LPF gas-tight flue' : 'Double-wall chimney'}</a>`).join('')}</p>`),
  });
  add('/en/contact/thanks/', { en: true, section: 'contact', title: 'Thank you | JUNGANG YEONDO', image: home.cta_image, body: enSub({ label: 'Contact', title: 'Contact', banner: sup.banner, current: '/en/contact/', body: two('Thank you', 'Your inquiry has been sent', `<p class="lead" style="margin-top:0">Thank you for contacting us. We will review your inquiry and reply by e-mail.</p><a class="arrow" href="/en/">Back to home</a>`) }) });
}

function render() {
  // 404
  pages.push({ url: '/404.html', html: layout({ url: '/404.html', title: '페이지를 찾을 수 없습니다', section: '', body: `<section class="subvis">${img(home.cta_image, '', srcset(home.cta_image)).replace(' loading="lazy"', '')}<div class="wrap"><div class="en">404</div><h1>페이지를 찾을 수 없습니다</h1></div></section><div class="wrap">${two('Not found', '주소를 다시 확인해 주세요', '<p class="lead" style="margin-top:0">요청하신 페이지가 없거나 이동되었습니다.</p><a class="arrow" href="/">홈으로</a>')}</div>` }) });

  fs.rmSync(OUT, { recursive: true, force: true });
  copyDir(path.join(ROOT, 'static'), OUT);
  for (const p of pages) {
    const file = p.url.endsWith('.html') ? path.join(OUT, p.url) : path.join(OUT, p.url, 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, imgFix(yrs(p.html)).replace(/([^\s])<br>/g, '$1 <br>').replace(/(src|href|poster|data-anim|data-m|data-pm|data-am)="(\/(?:uploads|css|js)\/[^"?]+)"/g, (m, a, s) => a + '="' + s + '?v=' + ver(unesc(s)) + '"'));
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = pages.filter((p) => !p.url.endsWith('.html') && !p.url.includes('thanks')).map((p) => `<url><loc>${baseUrl}${p.url}</loc><lastmod>${today}</lastmod></url>`).join('');
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  // 블로그 연동 목록을 사이트에도 올려 둠 → 다음 배포 때 blogfeed.js가 예전 글을 이어 받음
  fs.writeFileSync(path.join(OUT, 'blogfeed.json'), JSON.stringify({ updated: feed.updated, posts: list(feed.posts) }));
  fs.writeFileSync(path.join(OUT, 'robots.txt'), PRIVATE ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${baseUrl}/sitemap.xml\n\n#DaumWebMasterTool:dd4ca0252c5582d77a4e4acd666a91b40ad9e5231877e2c559745a8f290baf75:upewRfgI5y6IkdBZlCoHBQ==\n`);
  console.log(`built ${pages.length} pages → _site/`);
}
// 모든 /uploads 사진에 가로·세로 크기(로딩 중 글 밀림 방지)와 휴대폰용 작은 버전(srcset)을 자동으로 붙임
function imgFix(html) {
  const un = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const m = /\ssrc="(\/uploads\/[^"?]+)"/.exec(tag);
    if (!m) return tag;
    const src = un(m[1]), d = DIMS[src];
    let add = '';
    if (d && !/\swidth=/.test(tag)) add += ` width="${d[0]}" height="${d[1]}"`;
    if (!/\ssrcset=/.test(tag)) add += /\ssizes=/.test(tag) ? srcset(src).replace(/ sizes="[^"]*"/, '') : srcset(src); // 크기를 따로 정한 사진은 그대로
    return add ? tag.slice(0, -1) + add + '>' : tag;
  });
}
function yrs(html) {
  const from = 2008; // 중앙스택 창업 연도 기준
  return html.replace(/\{년수\}/g, `<span class="years-since" data-from="${from}">${new Date().getFullYear() - from}</span>`);
}
// HTML 속성값(esc 처리됨)을 실제 파일 이름으로 되돌림: 'KT&amp;G' → 'KT&G'
function unesc(s) {
  return s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
}
function ver(s) {
  try { return require('crypto').createHash('md5').update(fs.readFileSync(path.join(ROOT, 'static', s))).digest('hex').slice(0, 8); }
  catch (e) { return Date.now().toString(36); }
}
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}
render();
