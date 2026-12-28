(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const TARGET = Date.parse('2026-12-29T00:00:00+01:00'); // Mitternacht Schweizer Zeit
  const COORDS = ['46.508', '9877, ', '8.80902'];             // ergeben zusammen "Breite, Länge"
  const HINTS = [
    'Du brauchst warme Socken.',
    'Es gibt Feuer, aber keinen Fernseher.',
    'Das Frühstück ist schon organisiert.'
  ];
  const KEEP = 30 * 60e3; // so lange bleibt der Zwischenstand erhalten
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ?vorschau spielt den Ablauf vor Mitternacht mit einem 8-Sekunden-Countdown durch
  const preview = new URLSearchParams(location.search).has('vorschau');
  const KEY = 'fuerdich-2';
  let target = TARGET, offset = 0;
  const now = () => Date.now() + offset;

  const store = {
    get() { if (preview) return null; try { const s = JSON.parse(localStorage.getItem(KEY)); return s && Date.now() - s.t < KEEP ? s : null; } catch { return null; } },
    set(stage, spot = false) { if (preview) return; try { localStorage.setItem(KEY, JSON.stringify({ stage, spot, t: Date.now() })); } catch {} },
    clear() { try { localStorage.removeItem(KEY); } catch {} }
  };

  function show(stage) {
    document.body.dataset.stage = stage;
    for (const id of ['countdown', 'party', 'hunt', 'gift']) $(id).hidden = id !== stage;
    scrollTo(0, 0);
  }

  /* Uhrzeit vom Server, damit eine falsch gestellte Geräteuhr nichts ausmacht */
  async function syncClock() {
    try {
      const c = new AbortController(); setTimeout(() => c.abort(), 3000);
      const r = await fetch('style.css?t=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: c.signal });
      const d = Date.parse(r.headers.get('date'));
      if (d && Math.abs(d - Date.now()) > 5000) offset = d - Date.now();
    } catch {}
  }

  /* Sternenhimmel */
  const sc = $('stars'), sx = sc.getContext('2d');
  function drawStars() {
    const r = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    sc.width = w * r; sc.height = h * r; sx.scale(r, r);
    let seed = 29121986;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h / 3200; i++) {
      sx.globalAlpha = .25 + rnd() * .7;
      sx.fillStyle = rnd() > .85 ? '#ffdca6' : '#fff';
      sx.beginPath(); sx.arc(rnd() * w, rnd() * h, .3 + rnd() ** 3 * 1.5, 0, 7); sx.fill();
    }
  }

  /* Feuerwerk */
  const fc = $('fw'), fx = fc.getContext('2d');
  const COLORS = ['#ffc46b', '#ff7a59', '#ff5d8f', '#8fb4ff', '#7ce0c3', '#fff3d6'];
  let rockets = [], sparks = [], raf = 0, firing = false, nextShot = 0, last = 0;
  function sizeFw() {
    const r = Math.min(devicePixelRatio || 1, 2);
    fc.width = innerWidth * r; fc.height = innerHeight * r; fx.setTransform(r, 0, 0, r, 0, 0);
  }
  function burst(x, y) {
    const n = innerWidth < 700 ? 70 : 110, ring = Math.random() < .3;
    const c = COLORS[Math.random() * COLORS.length | 0], c2 = COLORS[Math.random() * COLORS.length | 0];
    const power = Math.min(innerWidth, innerHeight) * (.45 + Math.random() * .3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = power * (ring ? 1 : Math.sqrt(Math.random()));
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: .45 + Math.random() * .4, c: i % 3 ? c : c2 });
    }
  }
  function frame(t) {
    const dt = Math.min((t - last) / 1000, .04); last = t;
    if (firing && t > nextShot) {
      const h = innerHeight, y = h * (.12 + Math.random() * .33);
      rockets.push({ x: innerWidth * (.12 + Math.random() * .76), y: h, to: y, c: '#ffe2b0' });
      nextShot = t + 260 + Math.random() * 520;
    }
    fx.globalCompositeOperation = 'destination-out';
    fx.fillStyle = 'rgba(0,0,0,.2)'; fx.fillRect(0, 0, innerWidth, innerHeight);
    fx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.y -= (r.y - r.to + 90) * 2.1 * dt;
      fx.globalAlpha = 1; fx.fillStyle = r.c; fx.fillRect(r.x - 1, r.y, 2.4, 9);
      if (r.y <= r.to) { burst(r.x, r.y); return false; }
      return true;
    });
    const drag = Math.exp(-1.9 * dt);
    sparks = sparks.filter(p => {
      const ox = p.x, oy = p.y;
      p.vx *= drag; p.vy = p.vy * drag + 95 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.d * dt;
      if (p.life <= 0) return false;
      fx.globalAlpha = p.life; fx.strokeStyle = p.c; fx.lineWidth = 2.1;
      fx.beginPath(); fx.moveTo(ox, oy); fx.lineTo(p.x, p.y); fx.stroke();
      return true;
    });
    fx.globalAlpha = 1;
    if (firing || rockets.length || sparks.length) raf = requestAnimationFrame(frame);
    else { raf = 0; fx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  function fireworks(on) {
    firing = on && !calm;
    if (firing && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  /* 1. Countdown */
  function tick() {
    const left = Math.max(0, Math.ceil((target - now()) / 1000));
    const p = n => String(n).padStart(2, '0');
    $('h').textContent = p(left / 3600 | 0);
    $('m').textContent = p((left % 3600) / 60 | 0);
    $('s').textContent = p(left % 60);
    return left;
  }
  async function countdown() {
    show('countdown');
    if (tick() === 0) $('waiting').textContent = 'Es ist so weit.';
    while (tick() > 0) await wait(200);
    $('waiting').textContent = 'Es ist so weit.';
    await wait(900);
    fireworks(true);
    await wait(3200);
    show('party');
    await wait(calm ? 0 : 3500);
    $('open').hidden = false;
  }

  /* 2a. Rucksack packen */
  const PACK = [
    ['🔦', 'Taschenlampe', 'Gute Wahl. Es wird richtig dunkel.', true],
    ['💻', 'Laptop', 'Der hat frei. Und du auch.', false],
    ['🪥', 'Zahnbürste', 'Unbedingt. Wir bleiben über Nacht.', true],
    ['⏰', 'Wecker', 'Bloss nicht. Wir schlafen aus.', false],
    ['👠', 'High Heels', 'Lieber Schuhe mit Profil.', false],
    ['🃏', 'Kartenspiel', 'Ja! Für einen langen Abend zu zweit.', true]
  ];
  const next = label => `<button class="btn wait" id="next" disabled>${label}</button>`;
  const unlock = async () => { await wait(700); $('next').disabled = false; $('next').classList.remove('wait'); };

  function pack() {
    $('hunt').innerHTML = `
      <h2>Pack deinen Rucksack</h2>
      <div class="items">${PACK.map(p => `<button class="item"><span aria-hidden="true">${p[0]}</span>${p[1]}</button>`).join('')}</div>
      <p class="say" id="say" aria-live="polite">Drei Dinge brauchst du. Welche?</p>
      <p class="bag"><span aria-hidden="true">🎒</span> <b id="count">0 von 3</b> eingepackt</p>
      ${next('Los geht’s')}`;
    let n = 0;
    document.querySelectorAll('.item').forEach((b, i) => b.onclick = () => {
      const [, , text, yes] = PACK[i];
      $('say').textContent = text;
      b.disabled = true;
      b.classList.add(yes ? 'in' : 'out');
      if (yes) { $('count').textContent = `${++n} von 3`; if (n === 3) unlock(); }
    });
    $('next').onclick = lights;
    show('hunt');
  }

  /* 2b. Alltag ausknipsen, dabei erscheinen die Sterne */
  const LIGHTS = ['E-Mails', 'Termine', 'Wäsche', 'Stau', 'Einkaufsliste', 'Nachrichten'];
  function lights() {
    $('hunt').innerHTML = `
      <h2>Knips den Alltag aus</h2>
      <div class="house">${LIGHTS.map(l => `<button class="win">${l}</button>`).join('')}</div>
      <p class="say" id="say" aria-live="polite">Viel zu hell hier. Tippe die Fenster an.</p>
      ${next('Weiter')}`;
    $('stars').style.opacity = .08;
    let n = 0;
    document.querySelectorAll('.win').forEach(b => b.onclick = () => {
      b.disabled = true;
      $('stars').style.opacity = .08 + .92 * (++n / LIGHTS.length) ** 1.5;
      if (n === 3) $('say').textContent = 'Es wird schon ruhiger.';
      if (n === LIGHTS.length) { $('say').textContent = 'Viel besser. Siehst du die Sterne?'; unlock(); }
    });
    $('next').onclick = climb;
    show('hunt');
  }

  /* 2c. Höher hinauf, dabei wachsen die Berge */
  const CLIMB = [
    'Hier unten rauscht noch die Autobahn.',
    'Hier hört man noch die Nachbarn.',
    'Hier hört man noch Kuhglocken.',
    'Hier hört man nur noch uns zwei.'
  ];
  const TRAIL = [[30, 190], [250, 150], [70, 105], [225, 62], [150, 18]];
  function climb() {
    $('hunt').innerHTML = `
      <h2>Höher hinauf</h2>
      <svg class="trail" viewBox="0 0 280 210" aria-hidden="true">
        <polyline points="${TRAIL.join(' ')}"/>
        ${TRAIL.map(t => `<circle cx="${t[0]}" cy="${t[1]}" r="5"/>`).join('')}
        <g id="lamp" style="transform:translate(${TRAIL[0][0]}px,${TRAIL[0][1]}px)"><circle class="halo" r="20"/><circle class="core" r="8"/></g>
      </svg>
      <p class="say" id="say" aria-live="polite">Unser Ziel liegt ein gutes Stück weiter oben.</p>
      <button class="btn" id="up">Weiter hinauf</button>`;
    let n = 0;
    $('up').onclick = () => {
      if (n === CLIMB.length) return hunt();
      $('say').textContent = CLIMB[n++];
      $('lamp').style.transform = `translate(${TRAIL[n][0]}px,${TRAIL[n][1]}px)`;
      document.body.style.setProperty('--up', 420 - n * 48 + 'px');
      if (n === CLIMB.length) $('up').textContent = 'In den Himmel schauen';
    };
    show('hunt');
  }

  /* 2d. Sternensuche mit Hinweisen */
  const STAR = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 1l3.700 11.300L31 16l-11.300 3.700L16 31l-3.700-11.300L1 16l11.300-3.700z"/></svg>';
  function hunt() {
    $('hunt').innerHTML = `
      <h2>Drei Sterne, drei Hinweise</h2>
      <div class="sky">${HINTS.map((_, i) => `<button class="star" aria-label="Stern ${i + 1}">${STAR}</button>`).join('')}</div>
      <p id="hint" aria-live="polite">Tippe die leuchtenden Sterne an.</p>
      <button class="btn wait" id="reveal" disabled>Geschenk enthüllen</button>`;
    const stars = [...document.querySelectorAll('.star')];
    stars.forEach((s, i) => s.onclick = async () => {
      s.classList.add('on');
      $('hint').textContent = HINTS[i];
      if (stars.every(x => x.classList.contains('on')) && $('reveal').disabled) {
        await wait(900);
        $('reveal').disabled = false;
        $('reveal').classList.remove('wait');
      }
    });
    $('reveal').onclick = () => { store.set('gift'); gift(); };
    show('hunt');
  }

  /* Koordinaten: drei Felder aufdecken, kopieren, in Google Maps einfügen */
  function locate(done) {
    const bits = [...$('coords').children];
    const open = i => { bits[i].classList.add('on'); bits[i].textContent = COORDS[i]; bits[i].disabled = true; };
    const finish = () => {
      $('spotHint').textContent = 'Kopiere die Koordinaten, öffne Google Maps und füge sie dort ins Suchfeld ein.';
      $('find').hidden = false;
      $('strada').hidden = false;
    };
    bits.forEach((b, i) => b.onclick = () => {
      open(i);
      if (bits.every(x => x.disabled)) { finish(); store.set('gift', true); }
    });
    $('copy').onclick = async e => {
      const text = COORDS.join('');
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch {
        const t = document.createElement('textarea');
        t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(t); t.select();
        try { ok = document.execCommand('copy'); } catch {}
        t.remove();
      }
      e.target.textContent = ok ? 'Kopiert' : 'Nicht geklappt, bitte abtippen';
      store.set('gift', true);
    };
    if (done) { bits.forEach((_, i) => open(i)); finish(); }
  }

  /* 3. Geschenk */
  const MOMENTS = [
    { img: 'feuer.jpg', alt: 'Lagerfeuer in der Nacht mit aufsteigenden Funken', title: 'Abends am Feuer',
      text: 'Bei der Ankunft bekommen wir einen Stapel Holz. Dann sitzen wir am Lagerfeuer, schmieden Pläne oder machen einfach mal nichts.' },
    { img: 'sterne.jpg', alt: 'Milchstrasse über verschneiten Bergen', title: 'Nachts unter den Sternen',
      text: 'Wenn es im Tal ruhig wird, kuscheln wir uns in die Jurte, das runde Zelt der Nomaden aus Holz und Stoff.' },
    { img: 'fruehstueck.jpg', alt: 'Rustikale Brotlaibe mit Weizenähren', title: 'Morgens ausschlafen',
      text: 'Das Frühstück kommt aus der Region: hausgemacht und bio.' },
    { img: 'strada-alta.jpg', alt: 'Fenster mit Holzläden und Kakteen in Calonico an der Strada Alta', title: 'Tagsüber auf die Strada Alta',
      text: 'Unsere Jurte steht oberhalb von Osco im Tessin. Der Panoramaweg führt direkt durchs Dorf und verbindet die alten Bergdörfer der Leventina. Zu Fuss oder mit dem Velo, wie wir Lust haben.' }
  ];
  const CREDITS = 'Fotos: Feuer, Sterne und Brot von <a href="https://unsplash.com" target="_blank" rel="noopener">Unsplash</a>. Fenster in Calonico: <a href="https://commons.wikimedia.org/wiki/File:Calonico-Strada-Alta.jpg" target="_blank" rel="noopener">GabrielleMerk</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, zugeschnitten.';
  const moment = m => `
          <article class="moment">
            <div class="pic"><img src="img/${m.img}" alt="${m.alt}" width="1200" height="900"></div>
            <div><h2>${m.title}</h2><p>${m.text}</p></div>
          </article>`;
  function gift(spot = false) {
    $('gift').innerHTML = `
      <section class="reveal">
        <h1>Eine Nacht in der Jurte</h1>
        <p>Nur wir zwei, oben in den Bergen.</p>
        <button class="btn more" id="more">Was uns erwartet</button>
      </section>
      <div class="sheet" id="sheet">
        <div class="wrap">${MOMENTS.slice(0, 3).map(moment).join('')}</div>
        <section class="spot wrap" id="spot">
          <h2>Und wo steht unsere Jurte?</h2>
          <p id="spotHint">Tippe die drei Felder an und decke den Ort auf.</p>
          <div class="coords" id="coords">${COORDS.map((_, i) => `<button aria-label="Feld ${i + 1} aufdecken">?</button>`).join('')}</div>
          <div class="row" id="find" hidden>
            <button class="btn" id="copy">Koordinaten kopieren</button>
            <a class="btn ghost" href="https://www.google.com/maps" target="_blank" rel="noopener">Google Maps öffnen</a>
          </div>
        </section>
        <div class="wrap" id="strada" hidden>${moment(MOMENTS[3])}</div>
        <section class="letter"><div class="wrap">
          <p class="hb">Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! Happy Birthday! 🥳🥳🥳🥳🥳</p>
          <p>Ich freue mich auf ein weiteres super Jahr mit dir! ❤️ Auf entspannte Zweisamkeit und tolle Abenteuer. Ich denk mit dem Geschenk können wir beides super kombinieren 😘</p>
        </div></section>
        <section class="next wrap">
          <h2>Wann gehen wir?</h2>
          <p>Wir suchen zusammen ein Datum aus, und ich buche dann alles.</p>
          <button class="btn ghost" id="again">Noch einmal von vorn</button>
        </section>
        <footer class="wrap">${CREDITS}</footer>
      </div>`;
    fireworks(false);
    show('gift');
    locate(spot);
    if (spot) $('spot').scrollIntoView();
    $('more').onclick = () => $('sheet').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    $('again').onclick = () => { store.clear(); location.reload(); };
  }

  $('open').onclick = () => { fireworks(false); pack(); };
  addEventListener('resize', () => { drawStars(); sizeFw(); });
  drawStars(); sizeFw();

  (async () => {
    if (preview) target = Date.now() + 8000;
    else await syncClock();
    const saved = store.get();
    if (saved && (preview || now() >= target)) return gift(saved.spot);
    countdown();
  })();
})();
