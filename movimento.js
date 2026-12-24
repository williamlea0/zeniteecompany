(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const root = document.documentElement;
  // Não invalida a árvore de estilos se a cena não avançou.
  const set = (el, prop, value) => {
    const key = '--'+prop;
    const v = typeof value === 'number' ? String(+value.toFixed(4)) : value;
    if (el.style.getPropertyValue(key) !== v) el.style.setProperty(key, v);
  };
  const limit = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
  const remap = (n, a, b) => limit((n - a) / (b - a));
  const smooth = n => n * n * (3 - 2 * n);
  const pad = n => String(n).padStart(2, '0');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  // Mesma condição do modo de toque em estilo.css, inclusive em paisagem.
  const touchLayout = matchMedia('(max-width: 960px), (pointer: coarse)');
  let mobile = touchLayout.matches;
  const hero = $('#inicio'), agenda = $('#agenda'), method = $('#metodo');
  const head = $('header'), nav = $('nav'), menu = $('.menu');
  const bar = $('.progress'), gate = $('.portal'), heroContent = $('.hero-content');
  const caseAction = $('.case-action'), stack = $('.stack'), planner = $('.planner');
  const steps = all('.steps button'), slides = all('.slides article'), lenses = all('.lens');
  const scenes = [hero, agenda, method];
  const links = all('nav a'), sections = links.map(a => $(a.hash));
  const card = all('.case'), photos = all('.case-photo img');
  const founder = $('.paper'), ink = $('.ink'), end = $('.final'), float = $('.float');
  let compact = false, quiet = reduce.matches, y = window.scrollY, priorY = y, navY = y;
  let xTarget = 0, yTarget = 0, mx = 0, my = 0, idle = true;
  let active = -1, stage = -1, cached = [], screen, last = 0;
  let anchors, endY, actionY, pageHeight, pendingUpdate = 0, needsMeasure = false;
  let sceneTime = 0, frame, progress = 0, lastDraw = -100;
  let paperTop, inkTop, foldTop, minuteTimer, lastReel, lastInk, lastFold;
  let previousLayout, calendarClearance;
  let previousMinute = 0, phase = 0, previousProgress = -1;
  const bubble = $('.message');
  const chat = [
    ['Posso marcar para amanhã?', 'Nova mensagem'],
    ['Temos um horário às 10h.', 'Resposta da clínica'],
    ['Perfeito! Pode reservar.', 'Resposta do paciente'],
    ['Consulta confirmada', 'Amanhã às 10h']
  ];
  let speech = 0;
  function fillSchedule(fraction) {
    if (fraction === previousProgress) return;
    previousProgress = fraction;
    let booked = 4;
    cells.forEach((el,i) => {
      const u = (i/cells.length)*.68;
      const f = smooth(remap(fraction,u,u+.24));
      if (f>=.82) booked++;
      if (el.fraction !== f) {
        el.fraction = f;
        set(el,'f',f.toFixed(3));
      }
    });
    if (countText.textContent !== pad(booked)) countText.textContent = pad(booked);
    const index = Math.min(3, Math.floor(fraction*4));
    if (index === speech) return;
    speech = index;
    bubble.querySelector('b').textContent = chat[index][0];
    bubble.querySelector('small').textContent = chat[index][1];
    if (!quiet && fraction > 0 && fraction < 1 && bubble.animate) bubble.animate([
      {opacity:.2,scale:'.90'},
      {opacity:1,scale:'1'}
    ],{duration:420,easing:'cubic-bezier(.2,.9,.3,1)'});
  }
  const enableCopy = conteudoZenite.usarDadosValidadosNaWeb ||
    location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  all('a[href^="https://wa.me/"]').forEach(a => a.href = conteudoZenite.whatsapp);
  if (enableCopy) {
    $('#historia').textContent = conteudoZenite.historia;
  }

  // Os valores completos já estão no HTML. Anime o par quando entrar em cena.
  all('.stats').forEach(group => {
    const items = [...group.querySelectorAll('[data-valor]')].map(el => ({
      el, total: Number(el.textContent)
    }));
    let started = false, start, id;
    function draw(progress) {
      const eased = 1 - (1-progress)**3;
      for (const { el, total } of items) {
        const value = String(Math.round(total * eased));
        if (el.textContent !== value) el.textContent = value;
      }
    }
    function tick(now) {
      const p = quiet ? 1 : limit((now-start)/1200);
      draw(p);
      id = p < 1 ? requestAnimationFrame(tick) : 0;
    }
    const counts = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          if (id) {
            cancelAnimationFrame(id);
            id = 0;
            draw(1);
          }
          started = false;
        } else if (!started && entry.intersectionRatio >= .25) {
          started = true;
          if (quiet) continue;
          start = performance.now();
          tick(start);
        }
      }
    }, {threshold:[0,.25]});
    counts.observe(group);
  });
  const observer = new IntersectionObserver(items => {
    for (const { target, isIntersecting } of items) {
      if (!isIntersecting) continue;
      target.classList.add('in');
      observer.unobserve(target);
    }
  }, {threshold:.12});
  all('.reveal,.faq').forEach(el=>observer.observe(el));
  const presence = new IntersectionObserver(items => {
    items.forEach(({target, isIntersecting}) => target.classList.toggle('onstage',isIntersecting));
  }, {rootMargin:'90px'});
  all('main section,.portal').forEach(el=>presence.observe(el));
  let idx = 0;
  all('h1>span').forEach(word => {
    word.setAttribute('aria-hidden','true');
    word.replaceChildren(...[...word.textContent].map(c => {
      const b = document.createElement('b');
      b.textContent = c;
      set(b, 'idx', idx++);
      return b;
    }));
  });
  const words = [];
  // Separa as palavras sem perder o destaque semântico original.
  for (const node of [...ink.childNodes]) {
    const isText = node.nodeType === 3;
    const dest = isText ? document.createDocumentFragment() : node;
    const parts = node.textContent.split(/(\s+)/);
    dest.replaceChildren(...parts.map(word => {
      if (!word.trim()) return word;
      const span = document.createElement('span');
      span.textContent = word;
      words.push(span);
      return span;
    }));
    if (isText) node.replaceWith(dest);
  }
  const grid = $('.grid'), countText = $('.cal-bottom strong'), cells = [];
  ['Seg','Ter','Qua','Qui','Sex'].forEach(day => {
    const label = document.createElement('small');
    label.textContent = day;
    grid.append(label);
  });
  for (let i = 0; i < 25; i++) {
    const slot = document.createElement('span');
    slot.textContent = slot.dataset.time = pad([8,10,13,15,17][Math.floor(i/5)]) + ':00';
    if (![2,5,14,21].includes(i)) {
      set(slot,'dx', ((i%5)-2)*91 + 'px');
      set(slot,'dy', ((i%7)-3)*96 + 'px');
      cells.push(slot);
    }
    grid.append(slot);
  }
  const order = cells.map(el => ({el, pos:el.offsetLeft + el.offsetTop*.6}));
  order.sort((a,b)=>a.pos-b.pos).forEach(({el},i)=>cells[i]=el);
  let renderTunnel;
  const times = ['14:30','15:00','16:30','17:00'];
  const notice = $('.notice');
  function notify(t) {
    const i = Math.floor(t / 5) % times.length;
    if (i === previousMinute) return;
    notice.querySelector('small span').textContent = times[i];
    if (!quiet && notice.animate) notice.animate([
      {transform:'perspective(600px) rotateX(-24deg) translateY(16px)', opacity:.35,filter:'blur(3px)'},
      {transform:'perspective(600px) rotateX(0) translateY(0)', opacity:1,filter:'blur(0)'}
    ], {duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});
    previousMinute = i;
  }

  function menuState(open) {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',open);
    menu.setAttribute('aria-label',open ? 'Fechar menu' : 'Abrir menu');
    if (open) head.classList.remove('away','in-scene');
  }
  menu.onclick = () => menuState(!nav.classList.contains('open'));
  document.addEventListener('keydown',e => {
    if (e.key==='Escape' && nav.classList.contains('open')) {
      menuState(false);
      menu.focus();
    }
  });
  document.addEventListener('click',e => {
    if (!menu.contains(e.target)) menuState(false);
  });
  document.addEventListener('focusin', e => {
    if (!head.contains(e.target)) menuState(false);
  });
  all('.faq button').forEach(button => button.addEventListener('click', () => {
    const opened = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', !opened);
    button.closest('.faq').classList.toggle('open',!opened);
  }));
  for (const el of all('[data-magnet],[data-tilt]')) {
    const tilt = el.hasAttribute('data-tilt');
    function effect(x,y) {
      if (tilt) {
        set(el,'tx',x*8+'deg');
        set(el,'ty',-y*8+'deg');
      } else {
        set(el,'mx',x*12+'px');
        set(el,'my',y*12+'px');
      }
    }
    function respond(e) {
      if (quiet || !e.isPrimary) return;
      const r = el.getBoundingClientRect();
      effect((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);
    }
    el.addEventListener('pointermove',e => {
      if (e.pointerType==='mouse' && fine.matches) respond(e);
    },{passive:true});
    el.addEventListener('pointerdown',respond,{passive:true});
    for (const event of ['pointerleave','pointerup','pointercancel']) {
      el.addEventListener(event,()=>effect(0,0),{passive:true});
    }
  }
  function setStage(i) {
    if (i === stage) return;
    stage = i;
    slides.forEach((slide,k) => {
      slide.classList.toggle('active',k===i);
      slide.classList.toggle('past',k<i);
      slide.setAttribute('aria-hidden', k!==i);
      steps[k].setAttribute('aria-pressed', k===i);
      lenses[k].classList.toggle('active',k===i);
    });
  }
  function reel(value) {
    phase = value;
    setStage(Math.round(value));
    set(method,'pct',(value+1)/4);
    const key = [value.toFixed(4),mx.toFixed(3),my.toFixed(3)].join('/');
    if (key === lastReel) return;
    lastReel = key;
    lenses.forEach((el,k) => {
      const delta = k-value, d = Math.abs(delta);
      el.classList.toggle('live',d < .90);
      el.style.opacity = limit(1-d*1.12).toFixed(3);
      if (d >= .90) return;
      el.style.transform = 'translate3d('+ (mx*2+delta*12) +'%, '+ (delta*86+my*2) +'%, '+ (-d*220) +'px) rotateX('+(-delta*61-my*6)+'deg) rotateY('+(mx*9+delta*20)+'deg) rotateZ('+(delta*12)+'deg)';
    });
  }
  function goTo(i) {
    i = limit(i,0,3);
    if (quiet || compact || !cached[2]) reel(i);
    else {
      const r = cached[2];
      window.scrollTo({top:r.start + (.08+i*.28)*r.travel,behavior:'smooth'});
    }
  }
  steps.forEach((btn,i) => {
    btn.onclick = () => goTo(i);
    btn.onkeydown = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const next = limit(i + (e.key === 'ArrowLeft' ? -1 : 1),0,3);
      steps[next].focus({preventScroll:true});
      goTo(next);
    };
  });
  let swipe;
  const wheel = $('.wheel');
  wheel.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    swipe = {id:e.pointerId, x:e.clientX, y:e.clientY};
    wheel.setPointerCapture(e.pointerId);
  });
  wheel.addEventListener('pointerup', e => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = swipe.x - e.clientX, dy = swipe.y - e.clientY;
    swipe = null;
    if (Math.abs(dx)>38 && Math.abs(dx)>Math.abs(dy)) goTo(stage+Math.sign(dx));
  });
  wheel.addEventListener('pointercancel', () => { swipe = null; });
  function indicate(i) {
    if (i === active) return;
    active = i;
    links.forEach((a,index) => index===i ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    if (mobile) return;
    set(nav,'nx',links[i].offsetLeft+'px');
    set(nav,'nw',links[i].offsetWidth+'px');
  }
  function documentTop(el) {
    let top = 0;
    for (; el; el=el.offsetParent) top += el.offsetTop;
    return top;
  }
  // Na rotação, a mesma distância em pixels pode cair duas seções adiante.
  // Preserva a fração percorrida entre as marcas de cada animação.
  function preservePosition() {
    const width = window.innerWidth;
    const [intro,cal,steps] = cached;
    const marks = [intro.top,cal.start,cal.start+cal.travel,steps.start,steps.start+steps.travel,
      anchors[2],anchors[3],foldTop,anchors[4],endY,Math.max(1,pageHeight-window.innerHeight)];
    const before = previousLayout;
    previousLayout = {mobile,quiet,width,landscape:width>screen,marks};
    if (!before || !mobile || !before.mobile) return;
    const rotated = before.width !== width && before.landscape !== previousLayout.landscape;
    if (!rotated && quiet === before.quiet) return;
    const old = before.marks;
    let index = 1;
    while (index<old.length-1 && old[index]<y) index++;
    const pct = limit((y-old[index-1])/Math.max(1,old[index]-old[index-1]));
    const top = marks[index-1]+(marks[index]-marks[index-1])*pct;
    window.scrollTo({top,behavior:'instant'});
  }
  function measure() {
    // A altura de 100svh não oscila quando o navegador recolhe a barra.
    screen = (mobile && gate.offsetHeight) || window.innerHeight;
    compact = !mobile && screen <= 640;
    anchors = sections.map(documentTop);
    pageHeight = root.scrollHeight;
    endY = documentTop(end);
    actionY = documentTop(caseAction);
    paperTop = documentTop(founder);
    inkTop = documentTop(ink);
    const heights = card.map(el=>el.offsetHeight);
    foldTop = documentTop(stack) + heights[0] + parseFloat(getComputedStyle(stack).rowGap);
    cached = scenes.map(el => {
      const top = documentTop(el), height = el.offsetHeight;
      const inner = el.firstElementChild.offsetHeight;
      // Uma cena mais alta que a tela só fixa depois de exibir a última linha.
      const excess = mobile ? Math.max(0,inner-screen) : 0;
      const closeToBar = mobile && el !== hero && el.querySelector('.frame').offsetTop-excess<86;
      return {top, height, start:top+excess, excess, closeToBar, travel:Math.max(1,height-inner)};
    });
    calendarClearance = screen + cached[1].excess - planner.offsetParent.offsetTop - planner.offsetTop - planner.offsetHeight;
    preservePosition();
    scenes.forEach((el,i) => {
      el.firstElementChild.style.top = mobile && !quiet ? -cached[i].excess + 'px' : '';
    });
    card.forEach((el,i) => {
      // Deixa a última linha legível antes que o próximo cartão a cubra.
      const bottom = i === 0 ? Math.min(88,screen*.10) : 18;
      const top = Math.min(screen*(.07+i*.03),screen-heights[i]-bottom);
      set(el,'pin',Math.round(top)+'px');
    });
    active = -1;
    if (quiet || compact) reel(Math.max(0, stage));
  }
  function navigation() {
    const pos = y + screen*.4;
    const nextActive = anchors.reduce((s,top,i) => top <= pos ? i : s,0);
    indicate(nextActive);
    bar.style.transform='scaleX('+limit(y/Math.max(1,pageHeight-screen)).toFixed(4)+')';
    head.classList.toggle('scrolled',y>50);
    // Ao voltar, a barra não pode encobrir o título de uma cena fixada.
    const pinned = !quiet && mobile && cached.some(r =>
      r.closeToBar && y>=r.top-84 && y<=r.start+r.travel+12);
    head.classList.toggle('in-scene',pinned && !nav.classList.contains('open'));
    if (y<=60 || (y-priorY)*(priorY-navY)<0) navY=priorY;
    if (Math.abs(y-navY)>30 || y<=60) {
      head.classList.toggle('away', y>80 && y>navY && !nav.classList.contains('open'));
      navY=y;
    }
    priorY=y;
    if (mobile && (previousLayout.width <= 760 || screen < 540)) {
      // Exibe o atalho quando a agenda deixa uma faixa livre para o WhatsApp.
      const cal = cached[1];
      const space = !quiet && calendarClearance>=88 && y>=cal.start && y<cal.start+cal.travel+screen*.14;
      float.classList.toggle('show',space && !nav.classList.contains('open'));
      return;
    }
    const caseActionY = actionY-y;
    float.classList.toggle('show',y>screen*.83 && endY-y>screen*.53 && nextActive!==1 &&
      (caseActionY < 0 || caseActionY > screen));
  }
  // A abertura, a órbita e as três cenas usam a mesma linha do tempo
  // no desktop e no toque. A rolagem nunca é bloqueada pelo script.
  function openingScene() {
    const h = quiet || compact ? 0 : remap(y,cached[0].excess,cached[0].travel+cached[0].excess+screen*.55);
    set(hero,'s',smooth(h));
    if (heroContent.inert !== (h>.48)) heroContent.inert = h>.48;
    const flight = quiet || compact ? 0 : remap(y-cached[0].excess,screen*.18,screen*1.06);
    const opacity = smooth(remap(flight,0,.37)) * (1-smooth(remap(flight,.61,1)));
    const show = opacity > .001;
    if (show !== (gate.style.visibility==='visible')) gate.style.visibility = show ? 'visible' : 'hidden';
    if (show) {
      gate.style.opacity = opacity.toFixed(3);
      set(gate,'zoom',.18+.86*smooth(remap(flight,0,.6))+4.2*remap(flight,.55,1)**2);
      set(gate,'spin',((flight-.44)*125).toFixed(2)+'deg');
      set(gate,'bank',((flight-.48)*-48).toFixed(2)+'deg');
      set(gate,'lift',((1-smooth(remap(flight,0,.46)))*30).toFixed(2)+'svh');
    }
    if (!quiet && y<cached[0].height && !minuteTimer) {
      minuteTimer = setInterval(() => {
        if (!document.hidden && y<cached[0].height) notify((previousMinute+1)*5);
      },5000);
    } else if ((quiet || y>=cached[0].height) && minuteTimer) {
      clearInterval(minuteTimer);
      minuteTimer = 0;
    }
  }
  function calendarScene() {
    const a = cached[1];
    const opening = quiet || compact ? 1 : smooth(remap(y,a.top-screen*.77,a.top+screen*.06));
    progress = quiet ? 1 : compact ? remap(y,a.top-screen*.68,a.top+a.height*.28) : limit((y-a.start)/a.travel);
    set(agenda,'a',opening);
    fillSchedule(progress);
  }
  function methodScene() {
    const r = cached[2];
    if (quiet || compact) {
      set(method,'bend',0);
      return;
    }
    const v = 3*remap((y-r.start)/r.travel,.08,.92);
    const base = Math.floor(v);
    // A mesma pausa de leitura nas quatro etapas e nos dois sentidos.
    const next = base+smooth(remap(v-base,.18,.82));
    if (stage < 0 || next !== phase) reel(next);
    set(method,'bend',1-smooth(remap(y,r.top-screen*.8,r.top)));
  }
  function details() {
    const wipe = quiet ? 1 : smooth(remap(y+screen-paperTop,.05*screen,.66*screen));
    set(founder,'wipe',((1-wipe)*100).toFixed(2)+'%');
    const amount = quiet ? 1 : remap(y+screen-inkTop,.11*screen,.61*screen);
    if (amount!==lastInk) {
      words.forEach((word,i)=>set(word,'ink',.22+.78*limit(amount*words.length-i)));
      lastInk=amount;
    }
    const fold = quiet || compact ? 0 : remap(y+screen-foldTop,0,screen*.87);
    if (fold!==lastFold) {
      set(card[0],'size',1-.066*fold);
      set(card[1],'pitch',(quiet || compact?0:10*(1-fold)).toFixed(2)+'deg');
      photos.forEach(photo=>set(photo,'displace',quiet?'0%':(3-6*fold).toFixed(2)+'%'));
      lastFold=fold;
    }
    set(end,'dy',quiet?'0%':(limit((endY-y)/screen,-1,1)*-2.4).toFixed(2)+'%');
  }
  function refresh() {
    pendingUpdate = 0;
    const measuring = needsMeasure;
    if (measuring) {
      lastFold = undefined;
      needsMeasure = false;
      measure();
    }
    y = Math.max(0,window.scrollY);
    const from = Math.min(priorY,y), to = Math.max(priorY,y)+screen;
    navigation();
    // Inclui o trecho atravessado num salto de âncora para fechar cada efeito.
    if (measuring || from<=cached[0].height) openingScene();
    if (measuring || (to>=cached[1].top && from<=cached[2].top)) calendarScene();
    if (measuring || (to>=cached[2].top && from<=cached[2].top+cached[2].height)) methodScene();
    if (measuring || to>=paperTop) details();
    schedule();
  }
  function queueUpdate() {
    if (!pendingUpdate) pendingUpdate = requestAnimationFrame(refresh);
  }
  function resize() {
    needsMeasure = true;
    queueUpdate();
  }
  function schedule() {
    if (frame || quiet || document.hidden || !cached.length) return;
    if (!idle || (y+screen>cached[1].top && y<cached[2].top)) {
      frame=requestAnimationFrame(loop);
    }
  }
  function loop(now) {
    frame=0;
    if (quiet || document.hidden) return;
    const dt = Math.min(50,now-last)*.001;
    last=now;
    if (!idle) {
      mx+=(xTarget-mx)*Math.min(1,dt*6);
      my+=(yTarget-my)*Math.min(1,dt*6);
      idle = Math.abs(mx-xTarget)+Math.abs(my-yTarget)<.001;
      if (y<cached[0].height) {
        set(hero,'px',mx);
        set(hero,'py',my);
      }
      if (!compact && y+screen>cached[2].top && y<cached[2].top+cached[2].height) reel(phase);
    }
    if (y+screen>cached[1].top && y<cached[2].top) {
      sceneTime+=dt;
      if (now-lastDraw>31) {
        if (!renderTunnel) renderTunnel = typeof criarTunel === 'function' ? criarTunel($('.tunnel'),mobile) : () => {};
        renderTunnel(sceneTime,progress,mx);
        lastDraw=now;
      }
    }
    schedule();
  }
  function motion(paused) {
    quiet=paused;
    root.classList.toggle('quiet',paused);
    root.classList.toggle('opt-in',!paused);
    $('.motion span').textContent = paused?'Ativar movimento':'Pausar movimento';
    $('.motion use').setAttribute('href',paused?'#play':'#pause');
    mx=my=xTarget=yTarget=0;
    idle=true;
    set(hero,'px',0);
    set(hero,'py',0);
    renderTunnel?.dispose?.();
    renderTunnel=null;
    lastFold=lastReel=undefined;
    resize();
  }
  function layout() {
    mobile=touchLayout.matches;
    menuState(false);
    if (mobile) float.classList.remove('show');
    motion(quiet);
  }
  $('.motion').onclick=()=>motion(!quiet);
  reduce.addEventListener('change',()=>motion(reduce.matches));
  touchLayout.addEventListener('change',layout);
  function followPointer(e) {
    if (quiet || !e.isPrimary || !screen) return;
    if (mobile && y>=cached[0].height && (y+screen<=cached[2].top || y>=cached[2].top+cached[2].height)) return;
    idle=false;
    xTarget=limit(e.clientX/window.innerWidth)*2-1;
    yTarget=limit(e.clientY/screen)*2-1;
    schedule();
  }
  window.addEventListener('pointermove',e=>{
    if (e.pointerType==='mouse' && fine.matches) followPointer(e);
  },{passive:true});
  window.addEventListener('pointerdown',followPointer,{passive:true});
  for (const event of ['pointerup','pointercancel']) {
    window.addEventListener(event,e=>{
      if (e.pointerType==='mouse' || quiet || (!xTarget && !yTarget)) return;
      xTarget=yTarget=0;
      idle=false;
      schedule();
    },{passive:true});
  }
  let measuredWidth = window.innerWidth;
  window.addEventListener('resize',() => {
    // Na tela de toque, o ResizeObserver detecta as mudanças reais de formato.
    if (!mobile || measuredWidth !== window.innerWidth) resize();
    measuredWidth = window.innerWidth;
  });
  window.addEventListener('scroll',queueUpdate,{passive:true});
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) resize(); });
  new ResizeObserver(resize).observe(document.body);
  document.fonts.ready.then(resize);
  root.classList.add('ready');
  layout();
})();
