// Efek & interaksi tambahan: scroll-reveal, efek ketik, progress bar, pratinjau sertifikat, toggle avatar/foto.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Scroll-reveal ----------
  const items = [];
  const add = (el, delay = 0) => {
    el.setAttribute('data-reveal', '');
    el.style.setProperty('--d', `${delay}ms`);
    items.push(el);
  };

  // Hero: muncul berurutan saat halaman dimuat
  const heroLeft = document.querySelector('#hero .lg\\:col-span-7');
  const heroRight = document.querySelector('#hero .lg\\:col-span-5');
  const heroEls = [];
  if (heroLeft) [...heroLeft.children].forEach((c, i) => { add(c, i * 90); heroEls.push(c); });
  if (heroRight) [...heroRight.children].forEach((c, i) => { add(c, 200 + i * 120); heroEls.push(c); });

  // Section lain: muncul saat masuk viewport
  const lazy = [];
  document.querySelectorAll('main section:not(#hero) > div').forEach((container) => {
    [...container.children].forEach((child) => {
      const isGroup = child.matches('.grid') || child.classList.contains('space-y-10');
      if (isGroup) {
        [...child.children].forEach((c, i) => { add(c, (i % 3) * 90); lazy.push(c); });
      } else {
        add(child, 0);
        lazy.push(child);
      }
    });
  });

  const settle = (el, delay) => {
    // Lepas atribut setelah transisi selesai agar tidak bentrok dengan efek hover elemen itu.
    window.setTimeout(() => {
      el.removeAttribute('data-reveal');
      el.classList.remove('is-visible');
      el.style.removeProperty('--d');
    }, 900 + delay);
  };
  const show = (el) => {
    el.classList.add('is-visible');
    settle(el, parseInt(el.style.getPropertyValue('--d'), 10) || 0);
  };

  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.removeAttribute('data-reveal'));
  } else {
    requestAnimationFrame(() => requestAnimationFrame(() => heroEls.forEach(show)));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            show(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
    );
    lazy.forEach((el) => io.observe(el));
  }

  // ---------- Efek ketik ----------
  const typed = document.getElementById('typed-role');
  if (typed && !reduce) {
    const phrases = [
      'aplikasi Flutter',
      'REST API Laravel + Sanctum',
      'integrasi Gemini AI',
      'model machine learning Python',
      'panel admin web',
    ];
    let p = 0;
    let n = phrases[0].length;
    let deleting = true;
    const tick = () => {
      const text = phrases[p];
      typed.textContent = text.slice(0, n);
      let wait = deleting ? 28 : 55;
      if (!deleting && n === text.length) {
        deleting = true;
        wait = 1800;
      } else if (deleting && n === 0) {
        deleting = false;
        p = (p + 1) % phrases.length;
        wait = 320;
      } else {
        n += deleting ? -1 : 1;
      }
      window.setTimeout(tick, wait);
    };
    window.setTimeout(tick, 2200);
  }

  // ---------- Progress scroll ----------
  const bar = document.getElementById('scroll-progress');
  if (bar) {
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  // ---------- Pratinjau sertifikat ----------
  const certModal = document.getElementById('modal-cert');
  const certImg = document.getElementById('modal-cert-img');
  const certTitle = document.getElementById('modal-cert-title');
  document.querySelectorAll('[data-cert-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!certModal || !certImg) return;
      const title = btn.getAttribute('data-cert-title') || 'Sertifikat';
      certImg.src = btn.getAttribute('data-cert-img') || '';
      certImg.alt = `Sertifikat ${title}`;
      if (certTitle) certTitle.textContent = title;
      certModal.classList.remove('hidden');
      certModal.classList.add('flex');
      document.body.style.overflow = 'hidden';
      certModal.querySelector('[data-close-modal]')?.focus();
    });
  });

  // ---------- Toggle avatar 3D / foto ----------
  const stage = document.getElementById('avatar-stage');
  const toggle = document.getElementById('avatar-toggle');
  const hint = document.getElementById('avatar-hint');
  if (hint && window.matchMedia('(pointer: coarse)').matches) {
    hint.textContent = 'Geser layar ke bawah, Rian loncat keluar jendela';
  }
  if (stage && toggle) {
    const hintAvatar = hint ? hint.textContent : '';
    toggle.addEventListener('click', () => {
      const showPhoto = stage.dataset.view !== 'photo';
      stage.dataset.view = showPhoto ? 'photo' : 'avatar';
      toggle.textContent = showPhoto ? 'Lihat avatar 3D' : 'Lihat foto';
      toggle.setAttribute('aria-pressed', String(showPhoto));
      if (hint) hint.textContent = showPhoto ? 'Foto profil' : hintAvatar;
    });
  }
})();
