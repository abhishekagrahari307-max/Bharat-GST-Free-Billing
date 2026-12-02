export const START_TOUR_EVENT = 'fgsb:start-guided-tour';

export function startInteractiveGuidedTour() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(START_TOUR_EVENT));
  }
}

export const TOUR_STEPS = [
  {
    id: 'pillars',
    selector: '[data-nav-group="sales"], .sidebar, .mobile-bottom-nav',
    title: '1. 4-Section Business Sidebar',
    bodyEn: 'Navigate effortlessly across Billing & Khata, Stock & Purchase, Connect & Sync, and Tax, Accounting & CA.',
    bodyHi: 'Yahan se aap Billing & Khata, Stock & Purchase, Connect & Sync, aur GST / CA Reports ek click me khol sakte hain.',
  },
  {
    id: 'voice-bill',
    selector: '[data-nav-item="new"], .mobile-bottom-nav',
    title: '2. Fast F2 GST Bill & AI Voice Billing',
    bodyEn: 'Press F2 or tap New Bill to speak naturally in Hinglish, Hindi, or English — HSN, CGST/SGST/IGST, and thermal print happen automatically.',
    bodyHi: 'F2 ya New Bill dabayein aur Hinglish ya Hindi me bolkar 10 second me GST bill aur 58mm/80mm thermal parchi nikalein.',
  },
  {
    id: 'pro-hub',
    selector: '[data-nav-item="newfeatures"], [data-nav-item="connect-sync"], .sidebar',
    title: '3. Connect & Sync + All 15 Pro Functions',
    bodyEn: 'Pair staff phones over 5G, connect a Weighing Scale (Kanta), share your WhatsApp B2B Catalog, or run GSTR-2B, GSTR-9 & 31 March Rollover.',
    bodyHi: 'All New Functions me 5G Sync, Kanta Machine, WhatsApp B2B Catalog, GSTR-2B, GSTR-9 aur 31 March Rollover sab ek jagah milenge.',
  },
  {
    id: 'quick-search',
    selector: '.header, .mobile-bottom-nav',
    title: '4. Instant Ctrl + K Search & Offline Munim',
    bodyEn: 'Press Ctrl + K anytime (or tap Search on mobile) to jump to any inner tab, invoice, client, or ask Indian GST & Income Tax questions offline.',
    bodyHi: 'Ctrl + K ya Search button daba kar kisi bhi bill, party, inner tab ya GST sawaal ka turant jawab paayein.',
  },
  {
    id: 'sound-safety',
    selector: '.sos-topbar-btn, .header',
    title: '5. Sound Picker, Remind-Later Updates & SOS',
    bodyEn: 'Customize your voice in Settings -> Appearance & Sound, snooze updates with Remind Me Later, or click SOS anytime for dictionary & zero-login help.',
    bodyHi: 'Settings me apni pasand ki Voice chunein, Remind Me Later se update snooze karein, ya SOS button se turant madad lein.',
  },
];
