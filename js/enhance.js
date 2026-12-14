/* Interactive layer for the main site. Everything here is progressive:
   without JavaScript the page reads exactly as before. */
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  /* 1. Reading-progress bar under the header */
  const bar = el('div', 'progress-bar');
  bar.setAttribute('aria-hidden', 'true');
  document.body.prepend(bar);

  /* 2. Back-to-top button */
  const top = el('button', 'to-top', '↑');
  top.type = 'button';
  top.setAttribute('aria-label', 'Back to top');
  top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));
  document.body.append(top);

  const header = $('.site-header');
  const onScroll = () => {
    const h = document.documentElement;
    const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    bar.style.transform = `scaleX(${p})`;
    top.classList.toggle('show', h.scrollTop > 900);
    header?.classList.toggle('scrolled', h.scrollTop > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 3. "Currently exploring" rotator, fed from the Research interests list */
  const interests = $$('.interests li').map(li => li.textContent.trim()).filter(Boolean);
  const statement = $('.hero-statement');
  if (interests.length && statement) {
    const line = el('p', 'hero-rotator');
    const label = el('span', 'rot-label', 'Currently exploring');
    const word = el('span', 'rot-word', interests[0]);
    line.append(label, word);
    statement.after(line);
    if (!reduced) {
      let i = 0;
      let timer = setInterval(next, 2800);
      function next() {
        word.classList.add('out');
        setTimeout(() => {
          i = (i + 1) % interests.length;
          word.textContent = interests[i];
          word.classList.remove('out');
        }, 320);
      }
      line.addEventListener('mouseenter', () => clearInterval(timer));
      line.addEventListener('mouseleave', () => { clearInterval(timer); timer = setInterval(next, 2800); });
    }
  }

  /* 4. Filter chips for the earlier-projects archive */
  const grid = $('#projects .archive-grid');
  if (grid) {
    const cards = $$('.archive-project[data-category]', grid);
    const cats = new Map();
    cards.forEach(c => {
      const key = c.dataset.category;
      if (!cats.has(key)) cats.set(key, { label: $('.eyebrow', c)?.textContent.trim() || key, n: 0 });
      cats.get(key).n++;
    });
    const bar = el('div', 'filter-chips');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter earlier projects');
    const status = el('p', 'filter-status');
    status.setAttribute('aria-live', 'polite');
    const chip = (key, label, n) => {
      const b = el('button', 'chip');
      b.type = 'button';
      b.dataset.key = key;
      b.innerHTML = `${label} <span>${n}</span>`;
      b.setAttribute('aria-pressed', String(key === 'all'));
      b.addEventListener('click', () => {
        $$('.chip', bar).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        let shown = 0;
        cards.forEach(c => {
          const on = key === 'all' || c.dataset.category === key;
          c.hidden = !on;
          if (on) { shown++; if (!reduced) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }
        });
        status.textContent = key === 'all' ? '' : `Showing ${shown} of ${cards.length} projects`;
      });
      return b;
    };
    bar.append(chip('all', 'All', cards.length));
    cats.forEach((v, k) => bar.append(chip(k, v.label, v.n)));
    grid.before(bar, status);
  }

  /* 5. Count-up for headline numbers (quick links and research figures) */
  const numbers = [
    ...$$('.quick-links strong'),
    ...$$('.research-card strong').filter(s => /^\s*[\d,.]+\s*\w*\s*$/.test(s.textContent) && /\d/.test(s.textContent)),
  ];
  const countUp = node => {
    const raw = node.textContent.trim();
    const m = raw.match(/^([\d,]*\.?\d+)(.*)$/);
    if (!m) return;
    const [, num, rest] = m;
    const target = parseFloat(num.replace(/,/g, ''));
    const dec = (num.split('.')[1] || '').length;
    const pad = !num.includes(',') && !num.includes('.') && num.startsWith('0') ? num.length : 0;
    const fmt = v => {
      let t = num.includes(',') ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec);
      if (pad) t = t.padStart(pad, '0');
      return t + rest;
    };
    node.setAttribute('aria-label', raw);
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 1300);
      node.textContent = fmt(target * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step); else node.textContent = raw;
    };
    requestAnimationFrame(step);
  };

  /* 6. Reveal-on-scroll for cards and records */
  const revealables = $$('.about-card, .interests, .research-card, .archive-project, .record, .education-entry, .leadership-grid article, .advisor, .cv-layout, .contact-layout');
  if ('IntersectionObserver' in window && !reduced) {
    document.documentElement.classList.add('enhance-motion');
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealables.forEach((r, i) => { r.classList.add('reveal'); r.style.setProperty('--d', `${(i % 2) * 70}ms`); io.observe(r); });

    const nio = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { countUp(e.target); nio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    numbers.forEach(n => nio.observe(n));
  }

  /* 7. Cursor spotlight on cards (pointer devices only) */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced) {
    $$('.about-card, .research-card, .archive-project').forEach(card => {
      const tilt = !card.matches('.about-card');
      card.classList.add('spot');
      if (tilt) card.classList.add('tilt');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
        if (tilt) {
          card.classList.add('tilting');
          card.style.setProperty('--rx', `${((0.5 - y) * 5).toFixed(2)}deg`);
          card.style.setProperty('--ry', `${((x - 0.5) * 7).toFixed(2)}deg`);
        }
      });
      card.addEventListener('pointerleave', () => card.classList.remove('tilting'));
    });

    /* gentle parallax tilt on the portrait */
    const portrait = $('.profile-circle');
    if (portrait) {
      portrait.addEventListener('pointermove', e => {
        const r = portrait.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        portrait.style.transform = `perspective(700px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      portrait.addEventListener('pointerleave', () => { portrait.style.transform = ''; });
    }
  }

  /* 9. Living 3D name: the extrusion follows the cursor like a light, nearby letters lift */
  const name = $('.hero .name-3d');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (name && !reduced) {
    const text = name.textContent.trim();
    name.setAttribute('aria-label', text);
    name.textContent = '';
    const letters = [...text].map(ch => {
      const sp = el('span', 'nl', ch === ' ' ? ' ' : ch);
      sp.setAttribute('aria-hidden', 'true');
      name.append(sp);
      return sp;
    });
    // entrance: letters drop in one by one
    letters.forEach((sp, i) => { sp.style.animationDelay = `${i * 45}ms`; sp.classList.add('drop'); });
    const shadow = (dx, dy) => {
      const layers = [];
      for (let i = 1; i <= 6; i++) layers.push(`${(dx * i).toFixed(2)}px ${(dy * i).toFixed(2)}px 0 ${i < 3 ? '#64231e' : i < 5 ? '#59231d' : '#4d241d'}`);
      layers.push(`${(dx * 8).toFixed(1)}px ${(dy * 10).toFixed(1)}px 3px #50311d30`, `${(dx * 12).toFixed(1)}px ${(dy * 16).toFixed(1)}px 14px #50311d28`);
      return layers.join(',');
    };
    let tx = 1, ty = 1, cx = 1, cy = 1, mx = -1e4, my = -1e4, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
      name.style.textShadow = shadow(cx, cy);
      name.style.setProperty('--ax', `${(cx * 11).toFixed(1)}px`); name.style.setProperty('--ay', `${(cy * 9).toFixed(1)}px`);
      letters.forEach(sp => {
        const r = sp.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - mx, r.top + r.height / 2 - my);
        const k = Math.max(0, 1 - d / 140);
        sp.style.transform = k ? `translateY(${(-k * 10).toFixed(1)}px) rotate(${((r.left + r.width / 2 - mx) / 140 * k * 8).toFixed(1)}deg)` : '';
      });
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 || mx > -1e3 ? requestAnimationFrame(tick) : 0;
    };
    const hero = $('.hero');
    if (finePointer && hero) {
      hero.addEventListener('pointermove', e => {
        const r = name.getBoundingClientRect();
        const dx = (r.left + r.width / 2 - e.clientX) / window.innerWidth, dy = (r.top + r.height / 2 - e.clientY) / window.innerHeight;
        tx = Math.max(-1.4, Math.min(1.4, dx * 3)); ty = Math.max(-1.4, Math.min(1.4, dy * 3));
        mx = e.clientX; my = e.clientY;
        if (!raf) raf = requestAnimationFrame(tick);
      });
      hero.addEventListener('pointerleave', () => { tx = 1; ty = 1; mx = -1e4; my = -1e4; if (!raf) raf = requestAnimationFrame(tick); });
    }
  }

  /* 10. Timeline rails for Experience and Education: fill as you scroll, light each entry */
  const rails = ['#experience', '#education > .container'].map(sel => $(sel)).filter(Boolean);
  if (rails.length) {
    rails.forEach(sec => sec.classList.add('has-rail'));
    const entries = $$('#experience > .record, #education > .container > .record');
    const onRail = () => {
      const mid = window.innerHeight * 0.6;
      rails.forEach(sec => {
        const items = $$(':scope > .record', sec);
        if (!items.length) return;
        const top = items[0].getBoundingClientRect().top, bottom = items[items.length - 1].getBoundingClientRect().bottom;
        const p = Math.max(0, Math.min(1, (mid - top) / Math.max(1, bottom - top)));
        sec.style.setProperty('--rail', p.toFixed(3));
        sec.style.setProperty('--rail-top', `${items[0].offsetTop}px`);
        sec.style.setProperty('--rail-h', `${items[items.length - 1].offsetTop + items[items.length - 1].offsetHeight - items[0].offsetTop}px`);
      });
      entries.forEach(e => e.classList.toggle('lit', e.getBoundingClientRect().top < mid));
    };
    window.addEventListener('scroll', onRail, { passive: true });
    window.addEventListener('resize', onRail);
    onRail();
  }

  /* 11. Magnetic buttons */
  if (finePointer && !reduced) {
    $$('.social-links a, .nav-mit, .play-go, .button, .chip').forEach(b => {
      b.classList.add('magnet');
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* 8. Demo tabs + size the embedded sandbox to its content */
  $$('.play-tabs [role=tab]').forEach(tab => tab.addEventListener('click', () => {
    $$('.play-tabs [role=tab]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    const f = $('.play-frame iframe');
    const demo = tab.dataset.demo;
    if (f) f.src = 'mit/sandbox.html' + (demo === 'drive' ? '' : `?demo=${demo}`);
  }));
  const frame = $('.play-frame iframe');
  if (frame) {
    window.addEventListener('message', e => {
      if (e.source !== frame.contentWindow || e.data?.type !== 'robot-sandbox-height') return;
      const h = Number(e.data.h);
      if (h > 200 && h < 4000) frame.style.height = `${h}px`;
    });
  }
})();
