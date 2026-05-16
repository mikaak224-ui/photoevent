(function() {
  'use strict';

  // 1. NAVBAR SCROLL
  const navbar = document.getElementById('navbar');
  if (navbar) {
    const onScroll = () => {
      navbar.classList.toggle('scrolled', window.scrollY > 60);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 2. HAMBURGER MENU
  const hamburger = document.getElementById('hamburger');
  const navMenu = document.getElementById('navMenu');
  if (hamburger && navMenu) {
    hamburger.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMenu.classList.contains('open')) {
        navMenu.classList.remove('open');
        document.body.style.overflow = '';
      }
    });
  }

  // 3. SCROLL REVEAL
  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
  }

  // 4. COUNTER ANIMATION
  function easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }
  function animateCounter(el) {
    const target = parseInt(el.dataset.target, 10);
    if (isNaN(target)) return;
    const duration = 2000;
    const start = performance.now();
    function update(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const value = Math.floor(easeOutQuart(progress) * target);
      el.textContent = value.toLocaleString('fr-FR');
      if (progress < 1) requestAnimationFrame(update);
      else el.textContent = target.toLocaleString('fr-FR');
    }
    requestAnimationFrame(update);
  }
  if ('IntersectionObserver' in window) {
    const counterObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !entry.target.dataset.counted) {
          entry.target.dataset.counted = '1';
          animateCounter(entry.target);
          counterObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('.stat-number').forEach(el => counterObs.observe(el));
  }

  // 5. GALLERY FILTER
  const filterBtns = document.querySelectorAll('.filter-btn');
  const galleryItems = document.querySelectorAll('.gallery-item');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      galleryItems.forEach(item => {
        const show = filter === 'all' || item.dataset.cat === filter;
        item.style.opacity = '0';
        item.style.transform = 'scale(0.95)';
        setTimeout(() => {
          item.style.display = show ? 'block' : 'none';
          if (show) {
            requestAnimationFrame(() => {
              item.style.opacity = '1';
              item.style.transform = 'scale(1)';
            });
          }
        }, 200);
        item.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      });
    });
  });

  // 6. PHOTO SELECTION (client gallery)
  const selectedPhotos = new Set();
  const photoItems = document.querySelectorAll('.photo-item');
  if (photoItems.length > 0) {
    photoItems.forEach(item => {
      item.addEventListener('click', () => {
        const id = item.dataset.id;
        if (selectedPhotos.has(id)) {
          selectedPhotos.delete(id);
          item.classList.remove('selected');
        } else {
          selectedPhotos.add(id);
          item.classList.add('selected');
        }
        updateCount();
      });
    });
    function updateCount() {
      const n = selectedPhotos.size;
      const selCountEl = document.getElementById('selCount');
      const selectedCountEl = document.getElementById('selectedCount');
      const validateBtn = document.getElementById('validateBtn');
      if (selCountEl) selCountEl.textContent = n;
      if (selectedCountEl) selectedCountEl.textContent = n + ' sélectionnée' + (n > 1 ? 's' : '');
      if (validateBtn) validateBtn.disabled = n === 0;
    }
    const selectAllBtn = document.getElementById('selectAll');
    if (selectAllBtn) {
      let allSelected = false;
      selectAllBtn.addEventListener('click', () => {
        allSelected = !allSelected;
        photoItems.forEach(item => {
          if (allSelected) {
            item.classList.add('selected');
            selectedPhotos.add(item.dataset.id);
          } else {
            item.classList.remove('selected');
            selectedPhotos.delete(item.dataset.id);
          }
        });
        selectAllBtn.textContent = allSelected ? 'Tout désélectionner' : 'Tout sélectionner';
        updateCount();
      });
    }
  }

  // 7. SMOOTH SCROLL
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        const navH = navbar ? navbar.offsetHeight : 0;
        const top = target.getBoundingClientRect().top + window.scrollY - navH - 20;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // 8. COPIER LIEN (pour events list)
  document.querySelectorAll('.btn-copy-link').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      if (url && navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => {
          const orig = btn.textContent;
          btn.textContent = '✅ Copié !';
          setTimeout(() => { btn.textContent = orig; }, 2000);
        });
      }
    });
  });

})();
