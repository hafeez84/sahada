// Store links: fill these in when the app is live. While empty, the buttons say "Yakında"
// and share links (/m/{code}) don't send anyone to a store.
//   ios:     'https://apps.apple.com/tr/app/id6836494878'
//   android: 'https://play.google.com/store/apps/details?id=app.sahada.mobile'
const STORE = { ios: '', android: '' };

for (const a of document.querySelectorAll('[data-store]')) {
  const url = STORE[a.dataset.store];
  if (url) a.href = url;
  else {
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
    a.querySelector('small').textContent = 'Yakında';
  }
}

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The phones and the hero stage turn toward the pointer: --mx / --my run from -1 (left, top) to 1 (right, bottom).
if (!calm) {
  addEventListener('pointermove', (e) => {
    document.documentElement.style.setProperty('--mx', (e.clientX / innerWidth) * 2 - 1);
    document.documentElement.style.setProperty('--my', (e.clientY / innerHeight) * 2 - 1);
  });
}

// Player card: tap to flip.
const flip = document.querySelector('.flip');
flip?.addEventListener('click', () => flip.setAttribute('aria-pressed', flip.classList.toggle('on')));

// Reels coverflow: the middle one plays, a side one comes to the middle when tapped.
const reels = [...document.querySelectorAll('.reel')];
if (reels.length) {
  let active = 0;
  let visible = false;
  const place = () =>
    reels.forEach((r, i) => {
      const pos = ((i - active + reels.length + 1) % reels.length) - 1;
      r.dataset.pos = pos;
      const v = r.querySelector('video');
      if (pos === 0 && visible && !calm) v.play().catch(() => {});
      else v.pause();
    });
  reels.forEach((r, i) =>
    r.addEventListener('click', () => {
      if (i === active) {
        const v = r.querySelector('video');
        v.paused ? v.play() : v.pause();
      } else {
        active = i;
        place();
      }
    }),
  );
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; place(); }, { threshold: 0.4 }).observe(reels[0].parentElement);
  place();
}

// Share link (/m/{code}): open the match in the app; someone without the app goes to their store.
// iPhones with the app never see this page (universal link), so on iOS landing here means "not installed".
const openBtn = document.getElementById('open');
const code = location.pathname.split('/')[2] || '';
if (openBtn && /^[A-Za-z0-9_-]{1,32}$/.test(code)) {
  const ua = navigator.userAgent;
  openBtn.href = `sahada://m/${code}`;
  if (/Android/i.test(ua) && STORE.android) {
    // Chrome opens the app if it is installed, otherwise the Play page.
    openBtn.href = `intent://m/${code}#Intent;scheme=sahada;package=app.sahada.mobile;S.browser_fallback_url=${encodeURIComponent(STORE.android)};end`;
    location.href = openBtn.href;
  } else if (/iPhone|iPad|iPod/i.test(ua) && STORE.ios) {
    location.replace(STORE.ios);
  }
}
