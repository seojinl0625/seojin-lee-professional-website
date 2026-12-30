// Keep the city label if the browser cannot reliably show Philadelphia time.
const clock = document.querySelector('.place time');
function updateClock(formatter) {
  try {
    if (!formatter) {
      const timeZone = 'America/New_York';
      formatter = new Intl.DateTimeFormat('en-US', {timeZone, hour:'numeric', minute:'2-digit'});
      if (formatter.resolvedOptions().timeZone !== timeZone) throw new RangeError('Unsupported time zone');
    }
    const now = new Date();
    clock.textContent = formatter.format(now);
    clock.dateTime = now.toISOString();
  } catch {
    clock.parentElement.querySelector('svg')?.remove();
    clock.remove();
    return;
  }
  setTimeout(updateClock, 10000, formatter);
}
if (clock) updateClock();

const menu = document.querySelector('#menu');
const header = document.querySelector('header');
const nav = document.querySelector('#pages');
const menuHint = document.querySelector('.menu-hint');

// Overlay scrollbars can leave just one link visible with no sign of the others.
function updateMenuHint() {
  if (!nav.classList.contains('open')) return;
  // Scrolling through the panel padding alone doesn't hide any links.
  const style = getComputedStyle(nav);
  const above = nav.scrollTop > parseFloat(style.paddingTop);
  const below = nav.scrollHeight - nav.clientHeight - nav.scrollTop > parseFloat(style.paddingBottom);
  menuHint.hidden = !above && !below;
  if (!menuHint.hidden) menuHint.dataset.direction = above ? (below ? 'both' : 'up') : 'down';
}
nav.addEventListener('scroll', updateMenuHint, {passive:true});

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
  if (!open) menuHint.hidden = true;
}
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  setMenu(open);
  if (open) {
    // Start at the first row even after scrolling to the résumé and closing.
    nav.scrollTop = 0;
    nav.querySelector('a').focus();
    updateMenuHint();
  }
});
function restoreMenuFocus() {
  menu.focus({preventScroll:true});
  // The button may already have focus but be above the visible rows.
  menu.scrollIntoView({block:'nearest', behavior:'instant'});
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    const inset = stripHeight();
    const panelVisible = nav.getBoundingClientRect().bottom > inset;
    setMenu(false);
    if (panelVisible) {
      restoreMenuFocus();
      return;
    }
    // The reader scrolled past the menu. Resume keyboard navigation here.
    const controls = document.querySelectorAll('main a, main summary, main button, footer a');
    const visible = [...controls].find(el => {
      const box = el.getBoundingClientRect();
      return box.height && box.top >= inset + 8 && box.bottom <= innerHeight - 8;
    });
    const middle = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    focusWithoutScroll(visible || middle?.closest('p, section, footer') || document.body);
  }
});
document.addEventListener('click', e => {
  const link = e.target.closest('a');
  // Saving the PDF can leave keyboard users on this page with the link hidden.
  const resume = !e.detail && nav.classList.contains('open') && link?.matches('#pages a[href$=".pdf"]');
  if (!header.contains(e.target) || link) setMenu(false);
  if (resume) restoreMenuFocus();
});
// Tab should follow the visual order, with the mobile links after their trigger.
const compact = matchMedia('(max-width: 800px)');
function transferHeaderFocus(control) {
  // A reader may have scrolled away from the menu before rotating the phone.
  control.focus({preventScroll:header.getBoundingClientRect().bottom <= 0});
}
header.addEventListener('focusout', e => {
  // Some browsers blur the link without focusing the button. Let click handle that tap.
  if (e.relatedTarget && e.relatedTarget !== menu && !nav.contains(e.relatedTarget)) setMenu(false);
  // CSS may hide the focused control before the browser fires the layout change.
  if (e.relatedTarget) return;
  if (!compact.matches && e.target === menu) transferHeaderFocus(nav.querySelector('a'));
  if (compact.matches && nav.contains(e.target) && nav.previousElementSibling !== menu) transferHeaderFocus(menu);
});
function arrangeNavigation() {
  const focused = document.activeElement;
  setMenu(false);
  if (compact.matches) {
    menu.after(nav);
    if (nav.contains(focused)) transferHeaderFocus(menu);
  } else {
    menu.before(nav);
    if (nav.contains(focused)) transferHeaderFocus(focused);
  }
}
compact.addEventListener('change', arrangeNavigation);
if (compact.matches) arrangeNavigation();
header.classList.add('menu-ready');

// Rotation can shrink the open menu without crossing the desktop breakpoint.
function revealMenuFocus() {
  const link = nav.querySelector(':scope.open a:focus-visible');
  link?.scrollIntoView({block:'nearest', container:'nearest', behavior:'instant'});
  updateMenuHint();
}
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(revealMenuFocus);
  observer.observe(nav);
  // Enlarged text can wrap without changing the height of the scrollable panel.
  for (const link of nav.querySelectorAll('a')) observer.observe(link);
} else {
  window.addEventListener('resize', revealMenuFocus);
}

// Hiding a focused menu link alone leaves Tab starting in the old header.
function closeMenuForHistory(saved) {
  if (!nav.classList.contains('open')) return;
  const restoreKeyboard = saved && document.activeElement.matches(':focus-visible');
  setMenu(false);
  if (restoreKeyboard) {
    // Keep keyboard focus visible to the restoration handler until scrolling ends.
    menu.focus({preventScroll:true});
    return;
  }
  focusHistoryTarget();
}
function focusHistoryTarget() {
  focusWithoutScroll(document.getElementById(location.hash.slice(1)) || document.body);
}
function focusWithoutScroll(target) {
  const temporary = !target.hasAttribute('tabindex');
  if (temporary) target.tabIndex = -1;
  target.focus({preventScroll:true});
  if (temporary) target.removeAttribute('tabindex');
}

// A fresh document after Back loses the keyboard position saved in memory.
// Use the link position so repeated profile URLs return to the right section.
const outboundLinks = document.querySelectorAll('main a[href^="https://"], footer a[href^="https://"]');
outboundLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.detail || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !link.matches(':focus-visible') || history.state !== null) return;
    // Don't pull a reader back to a link they had already scrolled past.
    const box = link.getBoundingClientRect();
    if (box.bottom <= stripHeight() || box.top >= innerHeight) return;
    const atEnd = !!link.closest('footer') && document.documentElement.scrollHeight - innerHeight - scrollY < 1;
    history.replaceState({portfolioLink:index, atEnd, width:innerWidth, height:innerHeight}, '');
  });
});
window.addEventListener('pageshow', event => {
  const index = history.state?.portfolioLink;
  if (!Number.isInteger(index)) return;
  const link = outboundLinks[index];
  const {atEnd, width, height} = history.state;
  history.replaceState(null, '');
  if (!link || (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward')) return;
  const initialY = scrollY;
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body && document.activeElement !== link) return;
    const fits = () => {
      const box = link.getBoundingClientRect();
      return box.top >= satelliteHeight() + 8 && box.bottom <= innerHeight - 8;
    };
    // A saved pixel offset may point to another section after rotation.
    // The browser may apply the old scroll position after pageshow.
    if (!fits()) {
      if (atEnd && scrollY === initialY) scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'});
      else if (width !== innerWidth || height !== innerHeight) {
        link.scrollIntoView({block:'center', behavior:'instant'});
      }
    }
    if (fits()) link.focus({preventScroll:true});
  });
});

// Back and Forward can restore the scroll position but leave keyboard focus offscreen.
if (window.navigation?.currentEntry) {
  const lastFocus = new WeakMap();
  const inView = element => {
    const rect = element.getBoundingClientRect();
    return rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
  };
  document.addEventListener('focusin', event => {
    if (navigation.currentEntry) lastFocus.set(navigation.currentEntry, {element:event.target});
  });
  // Only follow a keyboard control across reflow if it was still in view when leaving.
  navigation.addEventListener('navigate', () => {
    const saved = lastFocus.get(navigation.currentEntry);
    if (!saved) return;
    const el = saved.element;
    saved.viewport = el === document.activeElement && el.matches(':focus-visible') && inView(el)
      ? {width:innerWidth, height:innerHeight} : null;
  });
  navigation.addEventListener('currententrychange', event => {
    if (event.navigationType !== 'traverse') return;
    const entry = navigation.currentEntry;
    const saved = lastFocus.get(entry);
    closeMenuForHistory(saved);
    const active = document.activeElement;
    if (!saved || !active.matches(':focus-visible')) return;
    // Return false while the scroll has not yet brought the destination into view.
    const restore = () => {
      if (entry !== navigation.currentEntry || active !== document.activeElement) return true;
      if (inView(active)) return false;
      const {element, viewport} = saved;
      const target = nav.contains(element) && compact.matches ? menu : element;
      // History restores pixel offsets, which may point at another section after rotation.
      if (viewport && (innerWidth !== viewport.width || innerHeight !== viewport.height)) {
        const rect = target.getBoundingClientRect();
        if (rect.top < 8 || rect.bottom > innerHeight - 8) {
          target.scrollIntoView({block:'center', behavior:'instant'});
        }
      }
      if (!inView(target)) return false;
      target.focus({preventScroll:true});
      return true;
    };
    if (getComputedStyle(document.documentElement).scrollBehavior !== 'smooth') {
      requestAnimationFrame(restore);
      return;
    }
    // An interrupted jump can emit scrollend even after the first history frame.
    const startY = scrollY;
    const cleanup = () => {
      clearTimeout(timer);
      document.removeEventListener('scrollend', onEnd);
    };
    const onEnd = () => {
      if (scrollY !== startY && restore()) cleanup();
    };
    // Clean up even when no scroll occurs or scrollend is unsupported.
    const timer = setTimeout(() => {
      cleanup();
      restore();
    }, 2000);
    document.addEventListener('scrollend', onEnd);
  });
}

const progress = document.querySelector('.pro .progress');
if (progress) {
  const satellite = progress.querySelector('img');
  const updateProgress = () => {
    const range = document.documentElement.scrollHeight - innerHeight;
    const pct = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
    progress.classList.toggle('reading', satellite.naturalWidth > 0 && header.getBoundingClientRect().bottom <= 0);
    progress.style.setProperty('--progress', (pct * 100) + '%');
  };
  satellite.addEventListener('load', updateProgress);
  addEventListener('scroll', updateProgress, {passive:true});
  addEventListener('resize', updateProgress);
  addEventListener('pageshow', updateProgress);
  if ('ResizeObserver' in window) {
    new ResizeObserver(updateProgress).observe(document.body);
  } else {
    // Opening or closing a role changes the scroll range without moving the window.
    for (const role of document.querySelectorAll('#work details')) {
      role.addEventListener('toggle', updateProgress);
    }
  }
  updateProgress();
  progress.hidden = false;
}

// Keep a keyboard user's place across rotation unless they scrolled away.
// Allow for the satellite strip and the full focus outline.
const satelliteHeight = () => compact.matches ? 32 : 39;
const stripHeight = () => progress.classList.contains('reading') ? satelliteHeight() : 0;
let visibleControl;
function rememberVisibleControl() {
  const control = document.activeElement;
  visibleControl = null;
  if (!control?.matches(':is(#intro, #work summary, main a, footer a, .show-photos):focus-visible')) return;
  const rect = control.getBoundingClientRect();
  if (rect.bottom > stripHeight() && rect.top < innerHeight) visibleControl = control;
}
document.addEventListener('focusin', rememberVisibleControl);
document.addEventListener('scroll', rememberVisibleControl, {passive:true});
window.addEventListener('resize', () => {
  if (!visibleControl?.matches(':focus-visible')) return;
  if (visibleControl === showPhotos) return revealCover('instant');
  const rect = visibleControl.getBoundingClientRect();
  if (rect.top < stripHeight() + 8 || rect.bottom > innerHeight - 8) {
    // Use the skip link's landing position so the introduction follows the heading.
    const block = visibleControl.id === 'intro' ? 'start' : 'center';
    visibleControl.scrollIntoView({block, behavior:'instant'});
  }
});

// Keep a newly opened role and the start of its description together.
for (const summary of document.querySelectorAll('#work summary')) {
  summary.addEventListener('click', () => requestAnimationFrame(() => {
    const entry = summary.parentElement;
    if (!entry.open) return;
    const text = entry.querySelector('p');
    const line = parseFloat(getComputedStyle(text).lineHeight);
    const start = text.getBoundingClientRect().top;
    const needed = start + 2 * line + 8 - innerHeight;
    const row = summary.getBoundingClientRect();
    const inset = stripHeight();
    const room = row.top - inset - 6;
    // Reveal a clipped title only if the reader can still see a full line below it.
    if (room < 0 && row.bottom > inset && start + line - room <= innerHeight) {
      scrollBy(0, room);
    } else if (needed > 0 && room > 0) {
      scrollBy(0, Math.min(needed, room));
    }
  }));
}

// The photos stay on this site. The Instagram credit works without JavaScript.
const gallery = document.querySelector('#photos');
const photoContent = gallery.querySelector('[aria-live]');
// Implicit scroll focus can disappear while the next image is loading.
function updatePhotoTabStop() {
  if (gallery.open) photoContent.tabIndex = photoContent.scrollHeight > photoContent.clientHeight ? 0 : -1;
}
const showPhotos = document.querySelector('.show-photos');
let closingForHistory = false;
function revealCover(behavior) {
  if (closingForHistory || document.activeElement !== showPhotos) return;
  const rect = showPhotos.getBoundingClientRect();
  // A keyboard jump can reach the gallery before the first scroll event shows the strip.
  const inset = satelliteHeight();
  if (rect.top < inset || rect.bottom > innerHeight) {
    // Center the whole control when it fits. Keep the badge visible on shorter screens.
    const gap = Math.max(0, (innerHeight - inset - rect.height) / 2);
    scrollBy({top:rect.bottom - innerHeight + gap, behavior});
  }
}
for (const image of document.querySelectorAll('.books img, #photos img')) {
  function describePhoto() {
    const fallback = document.createElement('span');
    fallback.className = 'photo-fallback';
    fallback.textContent = 'Photo unavailable';
    if (gallery.contains(image)) fallback.textContent += '. ' + image.alt;
    image.replaceWith(fallback);
    if (gallery.contains(fallback)) updatePhotoTabStop();
  }
  if (image.complete && !image.naturalWidth) describePhoto();
  else image.addEventListener('error', describePhoto, {once:true});
}
if (typeof gallery.showModal === 'function') {
  const slides = [...gallery.querySelectorAll('figure')];
  const counter = gallery.querySelector('.photo-number');
  // A reader may enlarge the counter independently of the page's default font.
  function fitPhotoCounter() {
    if (!gallery.open) return;
    gallery.style.setProperty('--counter-width', counter.offsetWidth + 'px');
    updatePhotoTabStop();
  }
  if ('ResizeObserver' in window) new ResizeObserver(fitPhotoCounter).observe(counter);
  // Include the position in the live region alongside the image and caption.
  slides.forEach((slide, i) => slide.setAttribute('aria-label', `Photo ${i + 1} of ${slides.length}`));
  let index = 0;
  function showSlide(position) {
    index = (position + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== index; });
    photoContent.scrollTop = 0;
    counter.textContent = (index + 1) + ' / ' + slides.length;
    fitPhotoCounter();
  }
  showPhotos.addEventListener('click', () => {
    // Give the dialog a return target even when tapping a button skips focus.
    showPhotos.focus({preventScroll:true});
    gallery.showModal();
    // The slide can only reset its scroll position while the dialog is visible.
    showSlide(0);
  });
  // An open modal hides the page from the accessibility tree used for tagged PDFs.
  window.addEventListener('beforeprint', () => {
    if (!gallery.open) return;
    const focused = document.activeElement;
    gallery.close();
    window.addEventListener('afterprint', () => {
      gallery.showModal();
      if (gallery.contains(focused)) focused.focus({preventScroll:true});
    }, {once:true});
  });
  // Let Back and Forward restore their own scroll position, even on a tall cover.
  function dismissForHistory() {
    if (!gallery.open) return;
    closingForHistory = true;
    gallery.close();
  }
  if (window.navigation?.currentEntry) {
    // Return focus to the opener before the history handler saves this entry.
    navigation.addEventListener('navigate', event => {
      if (event.navigationType === 'traverse' && event.destination.sameDocument) dismissForHistory();
    }, {capture:true});
  } else {
    window.addEventListener('popstate', dismissForHistory);
  }
  // Tab can center a tall cover with its photo count below the viewport.
  showPhotos.addEventListener('focus', () => {
    if (!showPhotos.matches(':focus-visible')) return;
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    if (showPhotos.offsetHeight + inset > innerHeight) revealCover('auto');
  });
  // Print preview or a resize can move the focused opener offscreen.
  gallery.addEventListener('close', () => {
    revealCover('instant');
    closingForHistory = false;
  });
  gallery.querySelector('.previous').addEventListener('click', () => showSlide(index - 1));
  gallery.querySelector('.next').addEventListener('click', () => showSlide(index + 1));
  gallery.querySelector('.close').addEventListener('click', () => gallery.close());
  window.addEventListener('resize', fitPhotoCounter);
  gallery.addEventListener('keydown', event => {
    // Recheck in case a font or text spacing change affected the caption.
    if (event.key === 'Tab') updatePhotoTabStop();
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowRight') showSlide(index + 1);
    if (event.key === 'ArrowLeft') showSlide(index - 1);
  });
  // A drag from the photo or its padding can end on the backdrop.
  function onBackdrop(event) {
    if (event.target !== gallery) return false;
    const rect = gallery.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
           event.clientY < rect.top || event.clientY > rect.bottom;
  }
  let startedOutside = false;
  gallery.addEventListener('pointerdown', event => {
    startedOutside = onBackdrop(event);
  });
  gallery.addEventListener('click', event => {
    if (startedOutside && onBackdrop(event)) gallery.close();
  });
  showPhotos.hidden = false;
  // Replace the direct image links only once the gallery is ready.
  document.querySelector('.photo-links')?.remove();
}

if (!window.navigation?.currentEntry) {
  // Run after the gallery closes so it cannot return focus to an offscreen button.
  window.addEventListener('popstate', () => {
    setMenu(false);
    focusHistoryTarget();
  });
}
