(function(){
  // 설립연도 기준 년수 자동 계산 ({년수})
  document.querySelectorAll('.years-since').forEach(function(e){var y=new Date().getFullYear()-parseInt(e.dataset.from,10);if(y>0)e.textContent=y;});
  var body=document.body;
  function setOver(){body.classList.toggle('over',window.scrollY<60)}
  window.addEventListener('scroll',setOver,{passive:true}); setOver();

  var mb=document.getElementById('menuBtn'), mn=document.getElementById('mnav');
  if(mb) mb.addEventListener('click',function(){var o=mn.classList.toggle('open');body.classList.toggle('menu-open',o);mb.setAttribute('aria-expanded',o)});
  if(mb&&mn) mn.addEventListener('click',function(e){if(e.target.closest('a')){mn.classList.remove('open');body.classList.remove('menu-open');mb.setAttribute('aria-expanded',false)}});

  // 메인 슬라이드
  var hero=document.getElementById('hero');
  if(hero){
    var slides=[].slice.call(hero.querySelectorAll('.slide')), si=0, prog=document.getElementById('prog');
    var sec=Number(hero.dataset.interval)||6;
    if(prog) prog.style.animationDuration=sec+'s';
    var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(slides.length>1 && !reduce) setInterval(function(){
      slides[si].classList.remove('on'); si=(si+1)%slides.length; slides[si].classList.add('on');
      document.getElementById('sIdx').textContent=(si+1<10?'0':'')+(si+1);
      document.getElementById('sCap').textContent=slides[si].dataset.cap||'';
      prog.classList.remove('run'); void prog.offsetWidth; prog.classList.add('run');
    },sec*1000);
  }

  // 시공실적 필터·검색
  var tb=document.querySelector('#rtable tbody');
  if(tb){
    var rows=[].slice.call(tb.rows), cur='전체', q=document.getElementById('q'), fbox=document.getElementById('filters');
    // 처음엔 data-show 개수만, 나머지는 '전체 보기'
    var more=document.getElementById('refMore'), show=Number(document.getElementById('rtable').dataset.show)||Infinity, open=false;
    function draw(){
      var k=q.value.trim().toLowerCase(), n=0;
      rows.forEach(function(r){var ok=(cur==='전체'||r.dataset.cat===cur)&&(!k||r.textContent.toLowerCase().indexOf(k)>-1);r.hidden=!ok||(!open&&n>=show);if(ok)n++});
      document.getElementById('countLine').innerHTML='<b>'+n+'</b> 개 현장';
      document.getElementById('noResult').hidden=n>0;
      if(more){more.hidden=n<=show;more.setAttribute('aria-expanded',open);more.textContent=open?'접기 ▴':'전체 '+n+'곳 보기 ▾';}
    }
    if(more) more.addEventListener('click',function(){open=!open;draw()});
    draw();
    fbox.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){cur=b.textContent;fbox.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});draw()})});
    q.addEventListener('input',draw);
    // 메인의 분야 칸에서 넘어온 경우(?cat=의료) 그 분야로 걸러서 표 위치로 이동
    try{var pc=new URLSearchParams(location.search).get('cat');if(pc){fbox.querySelectorAll('button').forEach(function(b){if(b.textContent===pc)b.click()});setTimeout(function(){fbox.scrollIntoView({block:'start'})},60);}}catch(e){}
  }

  // 복사 버튼
  document.querySelectorAll('.copy').forEach(function(b){b.addEventListener('click',function(){
    var t=b.dataset.copy, old=b.textContent;
    function done(){b.textContent='복사됨';setTimeout(function(){b.textContent=old},1500)}
    if(navigator.clipboard) navigator.clipboard.writeText(t).then(done,function(){});
  })});

  // 첨부파일 용량 확인 (Netlify Forms 한도 8MB)
  var f=document.getElementById('f-file');
  if(f) f.addEventListener('change',function(){ if(f.files[0]&&f.files[0].size>8*1024*1024){ f.setCustomValidity('8MB 이하 파일만 첨부할 수 있습니다. 큰 파일은 이메일로 보내 주세요.'); f.reportValidity(); } else f.setCustomValidity(''); });
  // 작업 영상: 화면에 보일 때만 재생, 벗어나면 멈춤 (소리 없음·반복)
  // 아이폰 저전력 모드 등 자동재생이 막히면 같은 장면의 움직이는 이미지(webp)로 바꿔 자동으로 움직이게 함 · 이미지를 누르면 고화질 영상으로 전환 · 일시적 중단(AbortError)은 무시, 다시 보이면 영상 재시도 (webp 없으면 재생 버튼 → 터치하면 재생)
  var vids=document.querySelectorAll('video[data-auto]');if(vids.length&&'IntersectionObserver' in window){var swapIn=function(v){var ph=v._ph,im=v._im;if(v.parentNode===ph&&v.paused){ph.replaceChild(im,v);ph.classList.add('hasanim');}};var showImg=function(v){var ph=v._ph,im=v._im;if(im){if(im.complete)swapIn(v);return;}im=v._im=new Image();im._v=v;if(v._vo)v._vo.observe(im);im.className='vanim';im.alt=v.getAttribute('aria-label')||'';im.onerror=function(){ph.classList.add('vpause')};im.onload=function(){swapIn(v)};im.addEventListener('click',function(){if(im.parentNode===ph){ph.replaceChild(v,im);ph.classList.remove('hasanim');tryPlay(v);}});im.src=v.dataset.anim;};var tryPlay=function(v){v.muted=true;var ph=v._ph,p=v.play();if(p&&p.then)p.then(function(){ph.classList.remove('vpause')},function(er){if(er&&er.name==='AbortError')return;if(v.dataset.anim)showImg(v);else ph.classList.add('vpause')});};var restore=function(v){var ph=v._ph,im=v._im;if(!im||im.parentNode!==ph)return;v.muted=true;var p=v.play();if(p&&p.then)p.then(function(){if(im.parentNode===ph){ph.replaceChild(v,im);ph.classList.remove('hasanim','vpause');}},function(){});};var mob=window.matchMedia&&matchMedia('(max-width:760px)').matches;var vo=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target._v||e.target;if(e.target!==v&&e.target.parentNode!==v._ph)return;if(e.target===v&&v.parentNode!==v._ph)return;var th=+(v.dataset.th||.25);if(e.isIntersecting&&e.intersectionRatio>=th-.01){if(!v._in){v._in=true;if(v._im&&v._im.parentNode===v._ph)restore(v);else tryPlay(v);}}else if(!e.isIntersecting||e.intersectionRatio<.05){v._in=false;v.pause();}});},{threshold:[0,.05,.25,.55]});[].forEach.call(vids,function(v){v._ph=v.parentNode;v._vo=vo;if(mob&&v.dataset.m){v.src=v.dataset.m;if(v.dataset.pm)v.poster=v.dataset.pm;if(v.dataset.am)v.dataset.anim=v.dataset.am;v._ph.classList.add('mob');}vo.observe(v);v._ph.addEventListener('click',function(){if(v.parentNode===v._ph)tryPlay(v)});});var wake=function(){[].forEach.call(vids,function(v){if(v.parentNode!==v._ph)restore(v);else if(v._in&&v.paused&&!v.ended)tryPlay(v)});};document.addEventListener('touchend',wake,{passive:true});document.addEventListener('click',wake);document.addEventListener('pointerdown',wake,{passive:true});document.addEventListener('keydown',wake);}
  // 하위 메뉴 페이지를 미리 받아두기 → 탭을 누르면 바로 뜨게 (아이폰 사파리 포함)
  var pf={};function pre(h){if(!h||pf[h]||h.charAt(0)!=='/'||h.charAt(1)==='/'||h===location.pathname||/\.(pdf|jpg|png|webp|mp4)$/i.test(h))return;pf[h]=1;try{fetch(h,{credentials:'same-origin'}).catch(function(){});}catch(e){}}
  (window.requestIdleCallback||function(fn){setTimeout(fn,1500)})(function(){[].forEach.call(document.querySelectorAll('.lnb a'),function(a){pre(a.getAttribute('href'))});});
  document.addEventListener('touchstart',function(e){var a=e.target.closest&&e.target.closest('a[href^="/"]');if(a)pre(a.getAttribute('href'));},{passive:true});
})();
// 현장 사진 · LPF 사진: 누르면 같은 화면 위에 크게 보기 (← → / 스와이프 / ESC·바깥 누르면 닫기)
(function(){
  var figs=[].slice.call(document.querySelectorAll('.gal figure, .lst .ph figure, .lpf-story figure'));if(!figs.length)return;
  var items=figs.map(function(f){var i=f.querySelector('img'),c=f.querySelector('figcaption');return {src:i.getAttribute('src'),alt:i.alt,cap:c?c.firstChild.textContent:'',yr:c&&c.querySelector('span')?c.querySelector('span').textContent:''};});
  var lb=document.createElement('div');lb.className='lb';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');lb.hidden=true;
  lb.innerHTML='<button class="lb-x" aria-label="닫기">×</button><button class="lb-p" aria-label="이전 사진">‹</button><figure><img alt=""><figcaption><b></b><span></span><i></i></figcaption></figure><button class="lb-n" aria-label="다음 사진">›</button>';
  document.body.appendChild(lb);
  var im=lb.querySelector('img'),cb=lb.querySelector('figcaption b'),cs=lb.querySelector('figcaption span'),ci=lb.querySelector('figcaption i'),cur=0,last=null;
  function show(k){cur=(k+items.length)%items.length;var it=items[cur];im.classList.add('ld');im.onload=function(){im.classList.remove('ld')};im.src=it.src;im.alt=it.alt;cb.textContent=it.cap;cs.textContent=it.yr;ci.textContent=(cur+1)+' / '+items.length;
    [cur-1,cur+1].forEach(function(j){var p=items[(j+items.length)%items.length];(new Image()).src=p.src;});}
  function open(k){last=document.activeElement;show(k);lb.hidden=false;document.documentElement.style.overflow='hidden';lb.querySelector('.lb-x').focus();}
  function close(){lb.hidden=true;document.documentElement.style.overflow='';if(last&&last.focus)last.focus();}
  figs.forEach(function(f,k){f.tabIndex=0;f.setAttribute('role','button');f.setAttribute('aria-label',items[k].cap+' 사진 크게 보기');
    f.addEventListener('click',function(e){if(e.target.closest('a'))return;open(k)});f.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open(k);}});});
  lb.querySelector('.lb-x').onclick=close;lb.querySelector('.lb-p').onclick=function(e){e.stopPropagation();show(cur-1)};lb.querySelector('.lb-n').onclick=function(e){e.stopPropagation();show(cur+1)};
  lb.addEventListener('click',function(e){if(e.target===lb||e.target.tagName==='FIGURE')close();});
  document.addEventListener('keydown',function(e){if(lb.hidden)return;if(e.key==='Escape')close();else if(e.key==='ArrowLeft')show(cur-1);else if(e.key==='ArrowRight')show(cur+1);});
  var sx=0,sy=0;lb.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
  lb.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))show(cur+(dx<0?1:-1));else if(dy>90&&Math.abs(dy)>Math.abs(dx))close();},{passive:true});
})();
// 하위 메뉴(lnb): 지금 보고 있는 메뉴가 휴대폰 화면 밖으로 잘리지 않게 가운데로 밀어 두기
(function(){var w=document.querySelector('.lnb .wrap'),a=w&&w.querySelector('a[aria-current="true"]');if(!a||w.scrollWidth<=w.clientWidth)return;w.scrollLeft=Math.max(0,a.offsetLeft-(w.clientWidth-a.offsetWidth)/2);})();
// 주문제작: 분류 버튼 · 검색 (블로그 제목의 한글 이름·코드 기준)
(function(){
  var box=document.getElementById('sfCats'),q=document.getElementById('sfQ');if(!box||!q)return;
  var cards=[].slice.call(document.querySelectorAll('.bf a[data-story]')),none=document.getElementById('sfNone'),cur='전체';
  function draw(){var k=q.value.trim().toLowerCase().replace(/\s+/g,''),n=0;cards.forEach(function(c){var t=c.textContent.toLowerCase().replace(/\s+/g,'');var ok=(cur==='전체'||(c.dataset.cat||'').split('|').indexOf(cur)>-1)&&(!k||t.indexOf(k)>-1);c.hidden=!ok;if(ok)n++;});none.hidden=n>0;}
  box.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){cur=b.dataset.c;box.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});draw();});});
  q.addEventListener('input',draw);
})();
// 메인 주문제작 슬라이드: 가만히 두면 왼쪽으로 천천히 흘러 전체를 다 보여줌 (transform 으로 부드럽게)
// PC: 마우스를 올리면 멈춤 / 끌어서 넘기기 · 휴대폰: 손가락으로 좌우로 넘기기, 놓으면 잠시 뒤 다시 흐름
(function(){
  var s=document.querySelector('[data-bfs]'),t=s&&s.querySelector('.bf');if(!t||t.children.length<2)return;
  var orig=[].slice.call(t.children);orig.forEach(function(a){var c=a.cloneNode(true);c.setAttribute('aria-hidden','true');c.tabIndex=-1;t.appendChild(c);});
  [].forEach.call(t.querySelectorAll('a,img'),function(i){i.draggable=false;});s.addEventListener('dragstart',function(e){e.preventDefault();});
  var off=0,H=0,hold=0,hover=false,seen=false,last=0,SP=40,drag=null,moved=false;
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function measure(){var a=orig[0],b=t.children[orig.length];H=b.offsetLeft-a.offsetLeft;}
  function put(){if(H>0){off%=H;if(off<0)off+=H;}t.style.transform='translate3d('+(-off).toFixed(2)+'px,0,0)';}
  measure();addEventListener('resize',function(){measure();put();});addEventListener('load',measure);
  s.addEventListener('mouseenter',function(){hover=true});s.addEventListener('mouseleave',function(){hover=false});
  s.addEventListener('pointerdown',function(e){if(e.button)return;drag={x:e.clientX,y:e.clientY,o:off,h:null};moved=false;hold=Date.now()+600000;});
  addEventListener('pointermove',function(e){if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.h===null){if(Math.abs(dx)<6&&Math.abs(dy)<6)return;drag.h=Math.abs(dx)>Math.abs(dy);if(!drag.h){drag=null;hold=Date.now()+2500;return;}}
    moved=true;off=drag.o-dx;put();},{passive:true});
  function up(){if(!drag)return;drag=null;hold=Date.now()+(matchMedia('(pointer: coarse)').matches?2500:800);}
  addEventListener('pointerup',up);addEventListener('pointercancel',up);
  s.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopImmediatePropagation();moved=false;}},true);
  s.addEventListener('focusin',function(e){hold=Date.now()+5000;var a=e.target.closest('a');if(a&&a.matches(':focus-visible')){off=a.offsetLeft-orig[0].offsetLeft;put();}});
  new IntersectionObserver(function(es){seen=es[0].isIntersecting;}).observe(s);
  if(still)return;
  (function step(now){requestAnimationFrame(step);var dt=last?Math.min(0.05,(now-last)/1000):0;last=now;
    if(!seen||hover||drag||Date.now()<hold||document.documentElement.style.overflow==='hidden')return;
    off+=SP*dt;put();})(0);
})();
// 주문제작 카드: 누르면 사이트 안 팝업 (사진 · 요약 · 견적 문의), 전체 글은 '블로그에서 전체 보기'
(function(){
  var cards=document.querySelectorAll('.bf a[data-story]');if(!cards.length)return;
  var m=document.createElement('div');m.className='sm';m.hidden=true;m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');
  m.innerHTML='<div class="sm-box"><button class="sm-x" type="button" aria-label="닫기">×</button><div class="sm-ph"><img alt=""><div class="sm-th"></div></div><div class="sm-tx"><span class="sm-c"></span><h3></h3><p></p><div class="sm-btn"><a class="sm-b" target="_blank" rel="noopener">블로그에서 전체 보기 →</a></div></div></div>';
  document.body.appendChild(m);
  var im=m.querySelector('.sm-ph img'),th=m.querySelector('.sm-th'),last=null;im.style.transition='opacity .2s';
  function close(){m.hidden=true;im.removeAttribute('src');th.innerHTML='';document.documentElement.style.overflow='';if(last&&last.focus)last.focus();}
  function open(a){last=a;var imgs=(a.dataset.imgs||'').split('|').filter(Boolean);im.style.opacity=0;im.onload=function(){im.style.opacity=1};im.removeAttribute('src');im.src=imgs[0]||'';im.alt=a.querySelector('b').textContent;th.innerHTML='';if(imgs.length>1)imgs.forEach(function(s,i){var t=new Image();t.src=s;t.alt='';if(!i)t.className='on';t.onclick=function(){im.src=s;th.querySelectorAll('img').forEach(function(x){x.className=x===t?'on':''})};th.appendChild(t);});
    m.querySelector('.sm-c').textContent=(a.dataset.cat||'').split('|').join(' · ')+(a.dataset.date?' · '+a.dataset.date.replace(/-/g,'. '):'');m.querySelector('h3').textContent=a.querySelector('b').textContent;var p=m.querySelector('.sm-tx p');var ex=(a.dataset.ex||'').split(/\(주\)중앙연도\s*\|/)[0].trim();p.textContent=ex?ex+(a.dataset.ex.length>=200&&ex.length===a.dataset.ex.length?'…':''):'';p.hidden=!ex;m.querySelector('.sm-b').href=a.href;
    m.hidden=false;document.documentElement.style.overflow='hidden';m.querySelector('.sm-x').focus();}
  [].forEach.call(cards,function(a){a.addEventListener('click',function(e){if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();open(a);});});
  m.querySelector('.sm-x').onclick=close;m.addEventListener('click',function(e){if(e.target===m)close();});document.addEventListener('keydown',function(e){if(!m.hidden&&e.key==='Escape')close();});
})();
