(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ===== 手機選單 =====
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  const items = menu.querySelectorAll('li');
  items.forEach((li, i) => { li.style.transitionDelay = Math.min(i * 60, 400) + 'ms'; });

  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
    } else {
      menu.classList.remove('is-open');
      setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 300);
    }
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', () => { if (window.innerWidth > 960) setMenu(false); });

  // ===== 捲動進場 =====
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); revealObs.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));

  // ===== 目前所在區塊 =====
  const navLinks = document.querySelectorAll('[data-nav]');
  const sectionObs = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navLinks.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  navLinks.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) sectionObs.observe(s); });

  // ===== Tagline 逐字亮起 =====
  const tag = document.querySelector('[data-words]');
  if (tag) {
    // 中文以字為單位，英文以詞為單位
    const html = tag.innerHTML.split(/(<br>)/).map(part => {
      if (part === '<br>') return part;
      return Array.from(part.trim()).map(ch => `<span class="w">${ch}</span>`).join('');
    }).join('');
    tag.innerHTML = html;
    const words = tag.querySelectorAll('.w');
    if (reduce) {
      words.forEach(w => w.classList.add('on'));
    } else {
      let ticking = false;
      const update = () => {
        const trigger = window.innerHeight * 0.7;
        const rect = tag.getBoundingClientRect();
        const progress = (trigger - rect.top) / (rect.height + window.innerHeight * 0.2);
        const n = Math.floor(Math.max(0, Math.min(1, progress)) * words.length);
        words.forEach((w, i) => w.classList.toggle('on', i < n));
        ticking = false;
      };
      window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
      update();
    }
  }

  // ===== 作品：有 works.js 的真實案例就用它取代示意卡片 =====
  const data = Array.isArray(window.WORKS) ? window.WORKS : [];
  const grid = document.getElementById('works-grid');
  const filterBar = document.querySelector('.filters');
  if (data.length && grid) {
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    grid.textContent = '';
    data.forEach(w => {
      const card = el('article', 'work reveal');
      card.dataset.type = w.type || '';
      const link = el('a', 'work-link');
      link.href = 'work.html#' + w.id;
      const media = el('div', 'work-media');
      const img = el('img');
      img.src = w.thumb; img.loading = 'lazy';
      img.alt = w.name + (w.style ? '，' + w.style + '風格' : '') + '的空間照片';
      media.appendChild(img);
      const info = el('div', 'work-info');
      info.appendChild(el('h3', 'title-2', w.name + (w.subtitle ? '｜' + w.subtitle : '')));
      const meta = [w.type, w.region, w.size ? w.size + ' 坪' : '', w.style].filter(Boolean).join(' · ');
      if (meta) info.appendChild(el('p', 'caption-5 muted', meta));
      link.append(media, info);
      card.appendChild(link);
      grid.appendChild(card);
      revealObs.observe(card);
    });
    // 依實際有的類型產生篩選按鈕
    const order = ['新成屋', '老屋翻新', '中古屋翻新', '預售屋客變', '住宅', '商業空間'];
    const types = [...new Set(data.map(w => w.type).filter(Boolean))]
      .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    filterBar.textContent = '';
    if (types.length > 1) {
      ['all', ...types].forEach((t, i) => {
        const b = el('button', 'chip button-sm' + (i === 0 ? ' is-active' : ''), t === 'all' ? '全部' : t);
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === 0)); b.dataset.filter = t;
        filterBar.appendChild(b);
      });
    }
  }

  // ===== 作品篩選 =====
  const chips = document.querySelectorAll('.chip');
  const works = document.querySelectorAll('.work');
  const empty = document.getElementById('works-empty');
  chips.forEach(chip => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach(c => { const on = c === chip; c.classList.toggle('is-active', on); c.setAttribute('aria-selected', String(on)); });
    let shown = 0;
    works.forEach(w => {
      const show = f === 'all' || w.dataset.type === f;
      w.hidden = !show;
      if (show) { shown++; w.classList.add('is-in'); }
    });
    empty.hidden = shown > 0;
  }));

  // 圖片載入失敗時保留底色，不顯示破圖
  document.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.style.visibility = 'hidden'; }));

  // ===== 表單驗證 =====
  const form = document.getElementById('contact-form');
  const rules = {
    name: v => v.trim() ? '' : '請填寫姓名。',
    phone: v => {
      const d = v.replace(/[\s()+-]/g, '');
      if (!d) return '請填寫聯絡電話，方便設計師與你聯繫。';
      return /^\d{8,12}$/.test(d) ? '' : '電話格式不正確，請輸入 8 到 12 位數字，例如 0912345678。';
    },
    email: v => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Email 格式不正確，例如 name@example.com。',
    type: v => v ? '' : '請選擇空間類型。',
    size: v => !v || Number(v) > 0 ? '' : '坪數請輸入大於 0 的數字。'
  };
  const check = (name) => {
    const el = form.elements[name];
    const msg = rules[name](el.value);
    const field = el.closest('.field');
    field.classList.toggle('has-error', !!msg);
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    document.getElementById(name + '-error').textContent = msg;
    return !msg;
  };
  Object.keys(rules).forEach(name => {
    const el = form.elements[name];
    el.setAttribute('aria-describedby', name + '-error');
    el.addEventListener('blur', () => check(name));
    el.addEventListener('input', () => { if (el.closest('.field').classList.contains('has-error')) check(name); });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const results = Object.keys(rules).map(check);
    if (results.includes(false)) {
      const first = form.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.classList.add('is-loading');
    btn.textContent = '送出中';
    // TODO: 串接實際的表單收件服務（例如 Formspree、Google 表單或自家後台）
    setTimeout(() => {
      document.getElementById('form-success').hidden = false;
      form.reset();
      btn.classList.remove('is-loading');
      btn.textContent = '送出預約';
    }, 900);
  });

  document.getElementById('year').textContent = new Date().getFullYear();
})();

// =====================================================
// 動畫強化：開場、熱點、視差、窗景展開、游標
// =====================================================
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);

  // --- 開場 ---
  const start = () => requestAnimationFrame(() => document.body.classList.add('is-loaded'));
  const heroImg = document.querySelector('.hero-media img');
  if (heroImg && !heroImg.complete) { heroImg.addEventListener('load', start, { once: true }); setTimeout(start, 1200); } else { start(); }

  // --- 作品照片依序揭開 ---
  document.querySelectorAll('.works-grid .work').forEach((w, i) => w.style.setProperty('--d', (i % 3) * 0.12 + 's'));

  // --- 空間熱點：依照圖片「填滿裁切」後的位置擺放 ---
  const media = document.getElementById('hero-media');
  const spots = [...document.querySelectorAll('.hotspot')];
  const heroCopy = document.getElementById('hero-copy');
  const placeSpots = () => {
    if (!media || !heroImg) return;
    const W = media.clientWidth, H = media.clientHeight;
    const iw = +heroImg.dataset.w || heroImg.naturalWidth, ih = +heroImg.dataset.h || heroImg.naturalHeight;
    const s = Math.max(W / iw, H / ih);
    // 依照 object-position 計算裁切偏移（手機版會往右偏）
    const pos = getComputedStyle(heroImg).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const px = isNaN(pos[0]) ? 0.5 : pos[0], py = isNaN(pos[1]) ? 0.5 : pos[1];
    const ox = (W - iw * s) * px, oy = (H - ih * s) * py;
    const mr = media.getBoundingClientRect();
    const cr = heroCopy ? heroCopy.getBoundingClientRect() : null;
    // 文字區塊範圍（只隱藏真的被文字蓋到的熱點）
    const copy = cr ? { l: cr.left - mr.left - 24, r: cr.right - mr.left + 24, t: cr.top - mr.top - 24 } : null;
    spots.forEach(b => {
      const x = ox + iw * s * (+b.dataset.x / 100), y = oy + ih * s * (+b.dataset.y / 100);
      b.style.transform = `translate(${x}px, ${y}px)`;
      // 被文字蓋住、或超出畫面的熱點就隱藏
      const underCopy = copy && x > copy.l && x < copy.r && y > copy.t;
      const hidden = x < 24 || x > W - 24 || y < 96 || y > H - 48 || underCopy;
      b.classList.toggle('is-hidden', hidden);
      b.classList.add('is-placed');
      b.classList.toggle('flip-x', x > W - 130);
      b.classList.toggle('flip-x2', x < 130);
    });
  };
  spots.forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const open = !b.classList.contains('is-open');
    spots.forEach(o => { o.classList.remove('is-open'); o.setAttribute('aria-expanded', 'false'); });
    b.classList.toggle('is-open', open); b.setAttribute('aria-expanded', String(open));
  }));
  document.addEventListener('click', () => spots.forEach(o => { o.classList.remove('is-open'); o.setAttribute('aria-expanded', 'false'); }));
  placeSpots();
  window.addEventListener('resize', placeSpots);
  if (heroImg) heroImg.addEventListener('load', placeSpots);

  if (reduce) return;

  // --- 捲動效果（以 requestAnimationFrame 節流） ---
  const hero = document.querySelector('.hero');
  const zoom = document.getElementById('window-zoom');
  const frame = document.getElementById('window-frame');
  const textA = document.getElementById('window-text-a');
  const textB = document.getElementById('window-text-b');
  let ticking = false;

  const onScroll = () => {
    const vh = window.innerHeight;
    // Hero 視差：圖片慢慢下沉放大，文字往上淡出
    if (hero && media) {
      const p = clamp(window.scrollY / hero.offsetHeight);
      media.style.transform = `translate3d(0, ${p * hero.offsetHeight * 0.35}px, 0) scale(${1 + p * 0.08})`;
      if (heroCopy) { heroCopy.style.opacity = String(1 - clamp(p * 1.6)); heroCopy.style.transform = `translate3d(0, ${-p * 80}px, 0)`; }
    }
    // 窗景展開
    if (zoom && frame) {
      const r = zoom.getBoundingClientRect();
      const total = r.height - vh;
      const p = clamp(-r.top / total);
      const e = ease(clamp(p / 0.7));
      const narrow = window.innerWidth < 600;
      const side = (narrow ? 14 : 32) * (1 - e), tb = (narrow ? 20 : 18) * (1 - e);
      frame.style.setProperty('--s', side + '%');
      frame.style.setProperty('--t', tb + '%');
      frame.style.setProperty('--b', tb + '%');
      frame.style.setProperty('--r', (narrow ? 200 : 400) * (1 - e) + 'px');
      frame.style.setProperty('--z', String(1.35 - 0.35 * e));
      frame.style.setProperty('--dim', String(0.35 * clamp((p - 0.55) / 0.3)));
      textA.style.opacity = String(1 - clamp(p / 0.35));
      textA.style.transform = `translate3d(0, ${-p * 120}px, 0)`;
      const b = clamp((p - 0.6) / 0.25);
      textB.style.opacity = String(b);
      textB.style.transform = `translate3d(0, ${(1 - b) * 40}px, 0)`;
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if (!finePointer) return;

  // --- 桌機游標：墨點即時跟隨、圓環延遲追隨並依速度拉伸、墨跡拖尾 ---
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const cur = document.getElementById('cursor');
    const dot = cur.querySelector('.cur-dot');
    const ring = cur.querySelector('.cur-ring');
    const tc = document.getElementById('cur-trail');
    const tx = tc.getContext('2d');
    document.documentElement.classList.add('has-cur');
    let mx = -200, my = -200, rx = -200, ry = -200, px = -200, py = -200, vx = 0, vy = 0, running = false, drops = [];
    let dpr = 1;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); tc.width = innerWidth * dpr; tc.height = innerHeight * dpr; };
    size(); window.addEventListener('resize', size);
    const loop = () => {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      vx += ((mx - px) - vx) * 0.25; vy += ((my - py) - vy) * 0.25; px = mx; py = my;
      const sp = Math.min(Math.hypot(vx, vy), 60);
      const ang = Math.atan2(vy, vx) * 180 / Math.PI;
      const st = cur.classList.contains('is-view') || cur.classList.contains('is-text') ? 0 : sp / 120;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${ang}deg) scale(${1 + st}, ${1 - st * 0.6})`;
      ring.firstElementChild.style.rotate = `${-ang}deg`;
      ring.lastElementChild.style.rotate = `${-ang}deg`;
      // 墨跡：移動越快，墨滴越多越大
      if (sp > 1.5 && !cur.classList.contains('is-view')) {
        const n = sp > 20 ? 2 : 1;
        for (let i = 0; i < n; i++) drops.push({ x: mx - vx * Math.random(), y: my - vy * Math.random(), r: 1.5 + Math.min(sp, 40) / 9 * Math.random(), life: 1 });
      }
      tx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tx.clearRect(0, 0, innerWidth, innerHeight);
      tx.fillStyle = '#fff';
      drops = drops.filter(d => (d.life -= 0.035) > 0);
      for (const d of drops) { tx.globalAlpha = d.life * 0.55; tx.beginPath(); tx.arc(d.x, d.y, d.r * (0.4 + d.life * 0.6), 0, 6.283); tx.fill(); }
      tx.globalAlpha = 1;
      if (Math.abs(mx - rx) > 0.1 || Math.abs(my - ry) > 0.1 || sp > 0.05 || drops.length) requestAnimationFrame(loop); else running = false;
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      if (mx < -100) { rx = px = e.clientX; ry = py = e.clientY; }
      mx = e.clientX; my = e.clientY; cur.classList.remove('is-out'); kick();
    }, { passive: true });
    document.addEventListener('pointerover', e => {
      const t = e.target;
      const view = !!t.closest('.work-link, .work');
      const text = !view && !!t.closest('input:not([type=checkbox]):not([type=radio]), textarea');
      const link = !view && !text && !!t.closest('a, button, summary, label, select, [role=button]');
      cur.classList.toggle('is-view', view);
      cur.classList.toggle('is-text', text);
      cur.classList.toggle('is-link', link);
      kick();
    });
    document.documentElement.addEventListener('pointerleave', () => cur.classList.add('is-out'));
    window.addEventListener('pointerdown', () => cur.classList.add('is-down'));
    window.addEventListener('pointerup', () => cur.classList.remove('is-down'));
  }

  // --- 桌機：磁吸按鈕 ---
  document.querySelectorAll('.magnetic, .final-cta .btn').forEach(btn => {
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.transition = 'transform .5s cubic-bezier(0.22,1,0.36,1)'; btn.style.transform = ''; setTimeout(() => { btn.style.transition = ''; }, 500); });
  });
})();

// =====================================================
// 招牌效果一：碎玻璃歸位（Hero）
// 招牌效果二：墨塵聚成「硯序」（理念區）
// =====================================================
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 固定亂數，讓每次碎裂的形狀一樣
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // ---------- 碎玻璃 ----------
  const media = document.getElementById('hero-media');
  const img = media && media.querySelector('img');
  const hero = document.querySelector('.hero');
  if (media && img) {
    const narrow = window.innerWidth < 600;
    const cols = narrow ? 3 : 5, rows = narrow ? 5 : 3;
    // 抖動網格頂點（邊框上的點保持在邊上，碎片才會剛好拼滿）
    const P = [];
    for (let i = 0; i <= rows; i++) {
      P[i] = [];
      for (let j = 0; j <= cols; j++) {
        const jx = (j === 0 || j === cols) ? 0 : (rand() - 0.5) * (70 / cols);
        const jy = (i === 0 || i === rows) ? 0 : (rand() - 0.5) * (70 / rows);
        P[i][j] = [j / cols * 100 + jx, i / rows * 100 + jy];
      }
    }
    const tris = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = P[i][j], b = P[i][j + 1], c = P[i + 1][j + 1], d = P[i + 1][j];
      if (rand() > 0.5) { tris.push([a, b, c], [a, c, d]); } else { tris.push([a, b, d], [b, c, d]); }
    }
    const wrap = document.createElement('div');
    wrap.className = 'shards';
    wrap.setAttribute('aria-hidden', 'true');
    const src = `url("${img.currentSrc || img.src}")`;
    const shards = tris.map(t => {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      // 每個頂點往外推 1px，避免碎片之間出現細縫
      const pts = t.map(([x, y]) => {
        const sx = Math.sign(x - cx) || 0, sy = Math.sign(y - cy) || 0;
        return `calc(${x}% + ${sx}px) calc(${y}% + ${sy}px)`;
      }).join(',');
      const el = document.createElement('div');
      el.className = 'shard';
      el.style.clipPath = `polygon(${pts})`;
      el.style.setProperty('--src', src);
      let dx = cx - 50, dy = cy - 50; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const s = { el, dx, dy, dist: len / 70, rot: (rand() - 0.5) * 2, depth: 0.4 + rand() * 1.2, far: 120 + rand() * 260 };
      // 開場：碎片從四周飛散的位置開始
      el.style.transform = `translate3d(${dx * s.far}px, ${dy * s.far}px, 0) rotate(${s.rot * 35}deg) scale(.86)`;
      el.style.opacity = '0';
      wrap.appendChild(el);
      return s;
    });
    media.insertBefore(wrap, media.querySelector('.hotspots'));
    document.body.classList.add('has-shards');

    let introDone = false, mx = 0, my = 0, tmx = 0, tmy = 0;
    const assemble = () => {
      shards.forEach(s => {
        const d = (0.15 + s.dist * 0.55 + rand() * 0.15).toFixed(2);
        s.el.style.transition = `transform 1.6s cubic-bezier(0.22,1,0.36,1) ${d}s, opacity .7s cubic-bezier(0.22,1,0.36,1) ${d}s`;
        s.el.style.transform = 'translate3d(0,0,0) rotate(0deg) scale(1)';
        s.el.style.opacity = '1';
        s.el.style.setProperty('--g', '0.18');
      });
      setTimeout(() => { shards.forEach(s => { s.el.style.transition = 'none'; }); introDone = true; frame(); }, 2600);
    };
    const go = () => requestAnimationFrame(() => requestAnimationFrame(assemble));
    if (img.complete) go(); else { img.addEventListener('load', go, { once: true }); setTimeout(go, 1500); }

    // 捲動時再度裂開、桌機滑鼠微微偏移
    let raf = 0;
    const frame = () => {
      raf = 0;
      if (!introDone) return;
      const p = clamp(window.scrollY / (hero.offsetHeight * 0.9));
      const A = ease(p);
      mx += (tmx - mx) * 0.12; my += (tmy - my) * 0.12;
      wrap.classList.toggle('is-scattered', A > 0.04);
      // 完全歸位時蓋上完整原圖，消除碎片接縫
      media.classList.toggle('is-whole', A < 0.005 && Math.abs(mx) + Math.abs(my) < 0.02);
      shards.forEach(s => {
        const tx = s.dx * A * 180 + mx * s.depth * 14, ty = s.dy * A * 180 + my * s.depth * 14;
        s.el.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${s.rot * A * 14}deg)`;
        s.el.style.setProperty('--g', (A * 0.28 + (Math.abs(mx) + Math.abs(my)) * 0.06).toFixed(3));
      });
      if (Math.abs(tmx - mx) > 0.002 || Math.abs(tmy - my) > 0.002) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    window.addEventListener('scroll', kick, { passive: true });
    if (fine) hero.addEventListener('pointermove', e => {
      tmx = e.clientX / window.innerWidth * 2 - 1; tmy = e.clientY / window.innerHeight * 2 - 1; kick();
    });
    if (fine) hero.addEventListener('pointerleave', () => { tmx = 0; tmy = 0; kick(); });
  }

  // ---------- 墨塵聚字 ----------
  const canvas = document.getElementById('ink-canvas');
  const section = document.getElementById('tagline');
  if (!canvas || !section) return;
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, parts = [], visible = false, running = false;
  let px = -9999, py = -9999;

  const build = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 在隱藏畫布寫出「硯序」，取樣字形上的點
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    const size = Math.min(H * 0.82, W * 0.4);
    o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `700 ${size}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
    o.fillText('硯序', W / 2, H / 2 + size * 0.04);
    const data = o.getImageData(0, 0, W, H).data;
    // 在點數上限內，用最密的間距取樣，字形才會清楚
    const max = W < 600 ? 2600 : 5000;
    let homes = [], used = 2;
    for (let gap = 2; gap <= 8; gap++) {
      homes = []; used = gap;
      for (let y = 0; y < H; y += gap) for (let x = 0; x < W; x += gap) if (data[(y * W + x) * 4 + 3] > 128) homes.push([x, y]);
      if (homes.length <= max) break;
    }
    for (let i = homes.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [homes[i], homes[j]] = [homes[j], homes[i]]; }
    homes = homes.slice(0, max);
    const old = parts;
    parts = homes.map(([hx, hy], i) => {
      const p0 = old[i];
      return {
        hx, hy,
        x: p0 ? p0.x : Math.random() * W, y: p0 ? p0.y : Math.random() * H,
        vx: 0, vy: 0, ph: Math.random() * Math.PI * 2,
        r: used * (0.6 + Math.random() * 0.35),
        c: Math.random() < 0.12 ? '214,170,110' : '236,226,210'
      };
    });
  };

  const progress = () => {
    const r = section.getBoundingClientRect(), vh = window.innerHeight;
    return ease(clamp((vh - r.top) / (vh * 0.85)));
  };

  let t = 0;
  const tick = () => {
    if (!visible) { running = false; return; }
    t += 0.016;
    const q = progress();
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      // 漂浮的墨塵：還沒聚合時隨意飄動
      const fx = Math.cos(p.ph + t * 0.6) * 0.06, fy = Math.sin(p.ph * 1.3 + t * 0.5) * 0.06;
      p.vx += (p.hx - p.x) * 0.012 * q + fx * (1 - q * 0.8);
      p.vy += (p.hy - p.y) * 0.012 * q + fy * (1 - q * 0.8);
      // 手指或滑鼠靠近時把墨塵撥開
      const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
      if (d2 < 6400) { const d = Math.sqrt(d2) || 1, f = (80 - d) / 80 * 2.2; p.vx += dx / d * f; p.vy += dy / d * f; }
      p.vx *= 0.88; p.vy *= 0.88;
      p.x += p.vx; p.y += p.vy;
      if (q < 0.05) { if (p.x < 0) p.x += W; if (p.x > W) p.x -= W; if (p.y < 0) p.y += H; if (p.y > H) p.y -= H; }
      const a = 0.25 + 0.55 * q;
      ctx.fillStyle = `rgba(${p.c},${a})`;
      ctx.fillRect(p.x, p.y, p.r, p.r);
    }
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !running) { running = true; requestAnimationFrame(tick); }
  }, { rootMargin: '100px 0px' });

  const setPointer = e => { const r = canvas.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; };
  canvas.addEventListener('pointermove', setPointer, { passive: true });
  canvas.addEventListener('pointerdown', setPointer, { passive: true });
  canvas.addEventListener('pointerleave', () => { px = py = -9999; });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') px = py = -9999; });

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (canvas.clientWidth !== W) build(); }, 200); });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { build(); io.observe(section); });
})();
