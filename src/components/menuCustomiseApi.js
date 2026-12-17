export const OPEN_EVENT = 'fgsb:customise-menu';
export const openCustomiseMenu = () => window.dispatchEvent(new Event(OPEN_EVENT));
export const onOpenCustomiseMenu = (fn) => {
  window.addEventListener(OPEN_EVENT, fn);
  return () => window.removeEventListener(OPEN_EVENT, fn);
};

