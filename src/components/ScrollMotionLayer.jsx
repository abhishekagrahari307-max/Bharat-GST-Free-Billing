import { useEffect, useRef } from 'react';

/**
 * Subtle scroll choreography for the app shell.
 * - The top rail reports how far the current document has been read.
 * - Important panels/cards reveal once as they enter the viewport.
 *
 * The effect is intentionally progressive-enhancement only: without
 * IntersectionObserver (or with reduced motion enabled), the app remains
 * fully visible and usable without waiting for an animation.
 */
export default function ScrollMotionLayer() {
  const progressRef = useRef(null);

  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return undefined;

    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const candidates = [document.scrollingElement, document.querySelector('.main-content')].filter(Boolean);
      const progress = candidates.reduce((furthest, element) => {
        const range = element.scrollHeight - element.clientHeight;
        if (range <= 0) return furthest;
        return Math.max(furthest, Math.min(1, element.scrollTop / range));
      }, 0);
      bar.style.transform = `scaleX(${progress})`;
    };
    const scheduleProgress = () => {
      if (!frame) frame = window.requestAnimationFrame(updateProgress);
    };

    document.addEventListener('scroll', scheduleProgress, { passive: true, capture: true });
    window.addEventListener('resize', scheduleProgress, { passive: true });
    scheduleProgress();

    return () => {
      document.removeEventListener('scroll', scheduleProgress, true);
      window.removeEventListener('resize', scheduleProgress);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const main = document.querySelector('.main-content');
    if (!main) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('motion-in-view');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' });

    const observeNewContent = () => {
      const targets = main.querySelectorAll(
        '.page-container .glass-panel, .main-content .function-card, .main-content .owner-stat-card, .main-content .owner-action-card, .main-content .owner-panel, .main-content .owner-help-card, .main-content .pro-card',
      );
      targets.forEach((target) => {
        if (target.classList.contains('motion-reveal')) return;
        target.classList.add('motion-reveal');
        observer.observe(target);
      });
      main.querySelectorAll('.function-card').forEach((card, index) => {
        card.style.setProperty('--motion-delay', `${Math.min(index % 4, 3) * 55}ms`);
      });
    };

    document.documentElement.setAttribute('data-scroll-motion', 'on');
    observeNewContent();
    let scanFrame = 0;
    const mutations = new MutationObserver(() => {
      if (scanFrame) return;
      scanFrame = window.requestAnimationFrame(() => {
        scanFrame = 0;
        observeNewContent();
      });
    });
    mutations.observe(main, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
      if (scanFrame) window.cancelAnimationFrame(scanFrame);
      document.documentElement.removeAttribute('data-scroll-motion');
    };
  }, []);

  return <div className="scroll-progress-rail" ref={progressRef} aria-hidden="true" />;
}
