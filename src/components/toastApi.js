import { lastProblemWithin, openReport } from '../utils/problemLog';
import { knownProblemFor } from '../utils/errorReport';

let toastId = 0;
let addToastFn = null;

export function setToastDispatcher(dispatch) {
  addToastFn = dispatch;
}

// v1.10.83 - `actions` is an optional list of { label, onClick } or
// { label, href }. An error toast shown right after a problem was logged (a
// failed save, a crash) gets "Report" - and "How to fix" when it is a known
// problem - by itself, so no caller has to change. Toasts with buttons stay
// up longer: nobody can click a button that vanished after 3.5 seconds.
export function toast(message, type = 'info', duration = 3500, actions = null) {
  if (!addToastFn) return;
  let acts = actions;
  if (!acts && type === 'error') {
    const p = lastProblemWithin(5000);
    if (p) {
      const known = knownProblemFor(p);
      acts = [
        ...(known ? [{ label: 'How to fix', href: known.url }] : []),
        { label: 'Report', onClick: () => openReport(p) },
      ];
    }
  }
  addToastFn({ id: ++toastId, message, type, duration: acts?.length ? Math.max(duration, 10000) : duration, actions: acts });
}

