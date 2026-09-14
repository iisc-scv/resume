const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#nav-links');
if (menuButton && navigation) {
  document.documentElement.classList.add('js');
  menuButton.hidden = false;
  const closeMenu = () => {
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  };
  menuButton.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navigation.classList.contains('open')) {
      closeMenu();
      menuButton.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.navigation')) closeMenu();
  });
  window.matchMedia('(min-width: 1001px)').addEventListener('change', closeMenu);
}
// Preserve older section URLs and reveal an archived section when linked directly.
function revealLinkedArchive() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details')) target.open = true;
}
revealLinkedArchive();
window.addEventListener('hashchange', revealLinkedArchive);

// Keep the navigation aligned with the section currently being read.
const sectionLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
const linkedSections = sectionLinks.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
if (linkedSections.length && 'IntersectionObserver' in window) {
  const sectionObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting);
    if (!visible.length) return;
    const activeId = visible[0].target.id;
    sectionLinks.forEach(link => {
      if (link.getAttribute('href') === `#${activeId}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-15% 0px -65% 0px', threshold: 0 });
  linkedSections.forEach(section => sectionObserver.observe(section));
}

const contactForm = document.querySelector('#contact-form');
if (contactForm) {
  const endpoint = window.PORTFOLIO_CONTACT_ENDPOINT || '';
  const ready = /^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(endpoint);
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const status = document.querySelector('#contact-status');
  if (ready) {
    submitButton.disabled = false;
    status.textContent = 'Your contact details will be used to respond to your inquiry. This form is processed by Formspree.';
  }
  let sending = false;
  contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!ready || sending || !contactForm.reportValidity()) return;
    sending = true;
    submitButton.disabled = true;
    contactForm.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending your message…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', body: new FormData(contactForm),
        headers: { Accept: 'application/json' }, signal: controller.signal
      });
      if (!response.ok) throw new Error('Submission failed');
      status.textContent = 'Thank you. Your message has been submitted successfully.';
      contactForm.reset();
    } catch {
      status.textContent = 'We could not confirm your submission. Your message is still here; please try again or connect on LinkedIn.';
    } finally {
      clearTimeout(timeout);
      sending = false;
      submitButton.disabled = false;
      contactForm.removeAttribute('aria-busy');
    }
  });
}
