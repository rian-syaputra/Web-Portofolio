(() => {
  // Set current year in footer
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Mobile menu toggle
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const isOpen = !mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', isOpen);
      menuBtn.setAttribute('aria-expanded', String(!isOpen));
    });

    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Modal open/close helpers
  const openModal = (id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  };

  const closeAllModals = () => {
    document.querySelectorAll('[role="dialog"]').forEach((modal) => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    });
    document.body.style.overflow = '';
  };

  document.querySelectorAll('[data-open-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openModal(btn.getAttribute('data-open-modal'));
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  document.querySelectorAll('[role="dialog"]').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAllModals();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllModals();
  });

  // Modal tabs switcher
  document.querySelectorAll('[data-tab-target]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const group = tabBtn.getAttribute('data-tab-group');
      const target = tabBtn.getAttribute('data-tab-target');

      document.querySelectorAll(`[data-tab-group="${group}"]`).forEach((btn) => {
        const isActive = btn === tabBtn;
        btn.classList.toggle('bg-blue-600', isActive);
        btn.classList.toggle('text-white', isActive);
        btn.classList.toggle('bg-slate-100', !isActive);
        btn.classList.toggle('text-slate-700', !isActive);
      });

      document.querySelectorAll(`[data-tab-panel="${group}"]`).forEach((panel) => {
        panel.classList.toggle('hidden', panel.id !== target);
      });
    });
  });

  // Copy email button
  const copyBtn = document.getElementById('copy-email-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.getAttribute('data-email') || '';
      try {
        await navigator.clipboard.writeText(email);
        copyBtn.textContent = 'Tersalin';
        setTimeout(() => {
          copyBtn.textContent = 'Salin';
        }, 2000);
      } catch {
        copyBtn.textContent = 'Salin manual';
      }
    });
  }

  // GaestroCare Demo 1: GerdQ 4-Stage Simulator
  const gerdqForm = document.getElementById('gerdq-form');
  const gerdqResult = document.getElementById('gerdq-result');
  if (gerdqForm && gerdqResult) {
    gerdqForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const heartburn = Number(document.getElementById('q-heartburn').value);
      const regurg = Number(document.getElementById('q-regurg').value);
      const sleep = Number(document.getElementById('q-sleep').value);
      const alarm = Number(document.getElementById('q-alarm').value);
      const score = heartburn + regurg + sleep;

      let category = 'Risiko Rendah';
      let advice = 'Pertahankan pola makan teratur dan catat pemicu harian di modul pemantauan.';
      if (alarm === 1) {
        category = 'Perlu Evaluasi Dokter Segera (Alarm Feature ACG 2022)';
        advice = 'Ditemukan tanda bahaya klinis. Sistem menyarankan konsultasi medis langsung sebelum penyesuaian mandiri.';
      } else if (score >= 6) {
        category = 'Kemungkinan Tinggi GERD';
        advice = 'Skor indikasi tinggi. Gemini AI menyiapkan ringkasan gejala 7 hari terakhir untuk dibawa saat konsultasi.';
      } else if (score >= 3) {
        category = 'Risiko Sedang';
        advice = 'Terapkan jeda makan minimal 3 jam sebelum tidur dan pantau gejala selama 14 hari.';
      }

      gerdqResult.classList.remove('hidden');
      gerdqResult.innerHTML = `
        <p class="font-bold text-slate-900">Hasil Simulasi: ${category}</p>
        <p class="mt-1 text-slate-700">Total Skor Gejala: <span class="font-mono font-semibold">${score}/9</span></p>
        <p class="mt-1.5 text-slate-700">${advice}</p>
      `;
    });
  }

  // GaestroCare Demo 2: Gemini AI Function Calling Simulator
  const aiOutput = document.getElementById('gemini-demo-output');
  const aiPresets = {
    summary: {
      function_call: 'get_daily_gerd_summary',
      args: { user_id: 14, window_days: 7 },
      structured_output: {
        risk_trend: 'menurun',
        top_trigger: 'makan larut > 21:00',
        recommendation: 'Majukan makan malam minimal 3 jam sebelum tidur.',
      },
    },
    insight: {
      function_call: 'generate_proactive_insight',
      args: { recent_logs: 5, sleep_disruption: true },
      structured_output: {
        alert_level: 'perhatian',
        pattern: 'Gejala malam muncul 2 hari setelah konsumsi kopi.',
        action: 'Kurangi kafein setelah pukul 14:00.',
      },
    },
    menu: {
      function_call: 'suggest_gerd_friendly_menu',
      args: { meal_time: 'malam', avoid: ['pedas', 'asam'] },
      structured_output: {
        menu: ['Nasi tim ayam kukus', 'Sayur bayam bening', 'Pisang matang'],
        note: 'Porsi kecil, rendah lemak.',
      },
    },
    chatbot: {
      function_call: 'answer_with_user_context',
      args: { query: 'Boleh minum teh hangat malam ini?', gerdq_score: 6 },
      structured_output: {
        answer: 'Pilih teh chamomile tanpa kafein; hindari teh hitam atau peppermint karena dapat melemahkan katup esofagus.',
      },
    },
  };

  document.querySelectorAll('[data-ai-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!aiOutput) return;
      const key = btn.getAttribute('data-ai-preset');
      const payload = aiPresets[key];
      if (payload) {
        aiOutput.textContent = JSON.stringify(payload, null, 2);
      }
    });
  });

  // GaestroCare Video Switcher (App vs Backend)
  const gcVideo = document.getElementById('gc-demo-video');
  document.querySelectorAll('[data-gc-video]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!gcVideo) return;
      const src = btn.getAttribute('data-gc-video');
      if (!src) return;
      gcVideo.src = src;
      gcVideo.load();
      document.querySelectorAll('[data-gc-video]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('bg-white', active);
        b.classList.toggle('text-blue-700', active);
        b.classList.toggle('shadow-xs', active);
        b.classList.toggle('text-slate-600', !active);
      });
    });
  });

  // GaestroCare Demo 3: Backend & Admin Panel API Inspector
  const gcBackendOut = document.getElementById('gc-backend-output');
  const gcBackendPresets = {
    dashboard: {
      endpoint: 'GET /api/v1/patient/dashboard',
      middleware: ['auth:sanctum', 'role:pasien', 'verified.email'],
      response: {
        latest_gerdq_score: 4,
        daily_streak: 7,
        unlocked_badges: ['Konsisten 7 Hari', 'Bebas Trigger Malam'],
        ai_coach_service: 'AiCoachInsightService',
      },
    },
    videos: {
      endpoint: 'GET /api/v1/education-videos',
      controller: 'API\\EducationVideoController',
      managed_by: 'Admin\\EducationVideoWebController (Bootstrap 5 CMS)',
      response: [
        { id: 1, title: 'Posisi Tidur Aman untuk GERD', views: 142, published: true },
        { id: 2, title: 'Mengenali Makanan Pemicu Asam Lambung', views: 98, published: true },
      ],
    },
    adherence: {
      route: 'GET /admin/adherence',
      controller: 'Admin\\AdherenceWebController',
      purpose: 'Evaluasi efektivitas Action Plan terhadap penurunan skor GerdQ pasien',
      metrics: { patients_evaluated: 21, sus_category: 'Excellent' },
    },
    habits: {
      route: 'GET /admin/habits?view=pencapaian',
      controller: 'Admin\\HabitWebController',
      service: 'HabitAchievementService',
      tabs: ['Catatan & Refleksi', 'Pencapaian Badge'],
    },
  };

  document.querySelectorAll('[data-gc-api]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!gcBackendOut) return;
      const payload = gcBackendPresets[btn.getAttribute('data-gc-api')];
      if (payload) {
        gcBackendOut.textContent = JSON.stringify(payload, null, 2);
      }
    });
  });

  // SoilMatch iframe auto-resize (from soilmatch-demo.html)
  const soilFrame = document.getElementById('soilmatch-demo-frame');
  if (soilFrame) {
    window.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'soilmatch-height' && e.source === soilFrame.contentWindow) {
        soilFrame.style.height = `${e.data.height + 8}px`;
      }
    });
  }

  // Safety Reading Live Camera Detection & Alarm Simulator
  const thresholdSlider = document.getElementById('alarm-threshold');
  const thresholdVal = document.getElementById('threshold-val');
  const camSelect = document.getElementById('cam-select');
  const safetyLogList = document.getElementById('safety-log-list');

  if (thresholdSlider && thresholdVal) {
    thresholdSlider.addEventListener('input', () => {
      thresholdVal.textContent = Number(thresholdSlider.value).toFixed(2);
    });
  }

  document.querySelectorAll('[data-detect-event]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!safetyLogList || !thresholdSlider || !camSelect) return;
      const [label, confStr] = (btn.getAttribute('data-detect-event') || '').split('|');
      const conf = Number(confStr);
      const minConf = Number(thresholdSlider.value);
      const alarmTriggered = conf >= minConf;
      const time = new Date().toLocaleTimeString('id-ID', { hour12: false });

      const item = document.createElement('li');
      item.className = `rounded-lg p-2.5 border ${
        alarmTriggered ? 'bg-red-50 border-red-200 text-red-900' : 'bg-white border-slate-200 text-slate-700'
      }`;
      item.textContent = `[${time}] ${camSelect.value} | ${label} | conf=${conf.toFixed(2)} | ${
        alarmTriggered ? 'ALARM TRIGGERED (>= ' + minConf.toFixed(2) + ')' : 'LOGGED ONLY (< ' + minConf.toFixed(2) + ')'
      }`;

      if (safetyLogList.firstElementChild && safetyLogList.firstElementChild.textContent.includes('[READY]')) {
        safetyLogList.innerHTML = '';
      }
      safetyLogList.prepend(item);
      if (safetyLogList.children.length > 5) {
        safetyLogList.removeChild(safetyLogList.lastElementChild);
      }
    });
  });
})();
