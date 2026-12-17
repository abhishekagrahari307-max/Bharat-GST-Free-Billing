import { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import { Home, FileText, Settings, Plus, Users, Package, BarChart3, Wallet, RefreshCw, Receipt, BookOpen, Moon, Sun, Download, X, ShoppingCart, ChevronDown, Building2, Pencil, HelpCircle, Search, Bell, Calculator, Menu, Heart, Banknote, LifeBuoy } from 'lucide-react';
import { getAllProfilesWithHidden, saveProfile, getEnabledModules, getMenuOrder, getMenuHidden, getMenuDots, onMenuChanged, getAllBills, getAllProducts, getAllRecurring, getStockAlertSettings, runUpdateNow, getLockStatus, visibleProfiles, hasHiddenProfiles, openHiddenCompanies, hideCompaniesAgain, isOpenedHidden, exportAllData, getBackupsList, DATA_SAVED_EVENT } from './store';
import { isModuleEnabled, localToday, DOCS_URL, docsLink } from './utils';
import { APP_VERSION } from './utils/problemLog';
import NotificationCenter from './components/NotificationCenter';
import {
  readNotifPrefs,
  readSnoozedMap,
  readSystemNotifFeed,
  buildUnifiedNotifications,
  NOTIF_EVENT,
} from './utils/notificationSystem';
import {
  readBackupSettings,
  readBackupMeta,
  computeBackupHealth,
  incrementBillsSinceBackup,
  recordBackupCompleted,
  serializeBackupPayload,
  writeBackupToBrowserDirectory,
  BACKUP_EVENT,
} from './utils/backupManager';
import { isConnected as isDriveConnected, findOrCreateFolder, uploadJSON } from './services/googleDrive';
import { getActiveStaffUser, LOCK_EVENT, STAFF_USER_EVENT } from './utils/appLock';
import { STAFF_ROLES } from './utils/localLock';
import { orderedMenu } from './utils/businessTypes';
import SidebarMenu, { NavDot } from './components/SidebarMenu';
import ScrollMotionLayer from './components/ScrollMotionLayer';
import MenuCustomise from './components/MenuCustomise';
import { onOpenCustomiseMenu } from './components/menuCustomiseApi';
import { hiddenItems } from './utils/menuGroups';
import { findAttention, menuDots, rollupDot, readFiledMarks, readNewSeen, markNewSeen, NEW_IN } from './utils/attention';
import { getPrintSettings } from './utils/printSettings';
import { notifyUpdate, canAskToNotify, askToNotify } from './utils/updateNotice';
// v1.10.4 — Route-level lazy loading. Prior App.jsx synchronously
// imported all 12 views (~15k LOC combined), so a first-paint on
// Dashboard downloaded and parsed GSTReturns (1952), InvoiceGenerator
// (2409), IncomeTax (1038), SettingsView (1479), PrintSettings (1294)
// etc. before the user even asked for them.
//
// Now:
//  - Dashboard stays eager — it's the default landing route.
//  - InvoiceGenerator stays eager — new-invoice is the primary action
//    reachable from Ctrl+K / manifest shortcut / big blue button.
//  - Every other view is React.lazy → own Vite chunk → fetched on
//    first navigation only. Suspense fallback is a lightweight spinner.
// Result: smaller initial JS payload; each heavy view chunk-caches
// once fetched.
const Dashboard = lazy(() => import('./components/Dashboard'));
import OwnerHome from './components/OwnerHome';
import ToastContainer from './components/Toast';
import { toast } from './components/toastApi';
import UpdateOverlay from './components/UpdateOverlay';
import FailoverStatusBanner from './components/FailoverStatusBanner';
import SmartUpdateBanner from './components/SmartUpdateBanner';
import {
  SMART_UPDATE_EVENT,
  snoozeUpdateNotification,
  shouldShowUpdatePrompt,
  shouldTriggerScheduledAutoUpdate,
  clearUpdateSnooze,
  recordUpdateFirstSeen,
  getUpdateSnoozeMinutes,
} from './utils/smartUpdateManager';
import { releaseNoteTitles } from './utils/changelog';
import ErrorBoundary from './components/ErrorBoundary';
import ConfirmModalContainer from './components/ConfirmModal';
import { promptAction } from './components/confirmModalApi';
import WelcomeGuide from './components/WelcomeGuide';
import ServerlessB2BStorefront from './components/ServerlessB2BStorefront';
import WorkspaceModeToggle from './components/WorkspaceModeToggle';
import { getSavedWorkspaceMode, SHOP_POS_ALLOWED_IDS } from './components/workspaceMode';
import OperationProgressBar from './components/OperationProgressBar';
import HelpDeskAndReviewModal from './components/HelpDeskAndReviewModal';
import InteractiveSpotlightTour from './components/InteractiveSpotlightTour';
import SosHelpReviewButton from './components/SosHelpReviewButton';
import { decodeServerlessCatalogLink } from './utils/autonomousMunimAnd43B';
import { parseP2pParamsFromSearch } from './utils/webrtcP2pSync';
import { isStaffModeLocked } from './utils/shopEssentials';
import { playWelcomeVoice, armSessionWelcomeGreeting } from './utils/welcomeSound';
import { WhatsNewAfterUpdate, SEEN_KEY as WHATS_NEW_SEEN_KEY } from './components/WhatsNewSlides';
const InvoiceGenerator = lazy(() => import('./components/InvoiceGenerator'));
const SettingsView = lazy(() => import('./components/SettingsView'));
const ConnectAndSyncHub = lazy(() => import('./components/ConnectAndSyncHub'));
const AllNewFunctionsHubView = lazy(() => import('./components/NewFunctionsAndSyncHub'));
// v1.10.86 - loaded on first Ctrl+K (it carries the How do I… list and the help index).
const QuickSearch = lazy(() => import('./components/QuickSearch'));
const ClientsView = lazy(() => import('./components/ClientsView'));
const InventoryView = lazy(() => import('./components/InventoryView'));
const ReportsView = lazy(() => import('./components/ReportsView'));
const ExpenseTracker = lazy(() => import('./components/ExpenseTracker'));
const RecurringInvoices = lazy(() => import('./components/RecurringInvoices'));
const ReceiptVoucher = lazy(() => import('./components/ReceiptVoucher'));
const CashBook = lazy(() => import('./components/CashBook'));
const GSTReturns = lazy(() => import('./components/GSTReturns'));
const IncomeTax = lazy(() => import('./components/IncomeTax'));
const GstCalculator = lazy(() => import('./components/GstCalculator'));
const PurchaseBills = lazy(() => import('./components/PurchaseBills'));
const SupportView = lazy(() => import('./components/SupportView'));
import StarBanner from './components/StarBanner';
import AppFooter from './components/AppFooter';
import MobileBottomBar from './components/MobileBottomBar';
import OfflineModeButton from './components/OfflineModeButton';
import PhonePairButton from './components/PhonePairButton';
import { isOfflineMode } from './utils/offlineMode';
import { startView } from './utils/listPrefs';
import HelpButton from './components/HelpButton';
import { lockNow } from './utils/appLock';
import { PageBarSlots, fitPageBar } from './components/pageBarSlots';

const VIEW_MODULE_BY_ID = {
  new: 'invoicing', clients: 'clients', inventory: 'inventory', expenses: 'expenses',
  purchases: 'purchases', recurring: 'recurring', receipts: 'receipts', cashbook: 'cashBook',
  reports: 'reports', filing: 'gstReturns', incometax: 'incomeTax', 'gst-calculator': 'gstCalculator',
};

const openDocs = () => window.open(DOCS_URL, '_blank', 'noopener,noreferrer');

// v1.10.4 — Lightweight Suspense fallback shown while a lazy view
// downloads. Purely visual — no data fetching, no state.
function ViewLoading() {
  return (
    <div style={{ padding: '3rem', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
        <span style={{
          display: 'inline-block', width: 14, height: 14, border: '2px solid var(--border)',
          borderTopColor: 'var(--primary)', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }} />
        Loading…
      </div>
    </div>
  );
}

const MENU_BRAND_KEY = 'gst_menuBrand';

// v1.10.86 - the Control Panel moved into Settings -> App & updates: an old
// ?view=controlpanel link or a saved gst_currentView opens that tab instead.
const fromControlPanel = (view) => {
  if (view !== 'controlpanel') return view;
  try { sessionStorage.setItem('gst_settingsTab', 'section-updates'); } catch { /* storage blocked */ }
  return 'settings';
};

function App() {
  // v1.10.86 - the second first-run window (SetupWizard: business type, paper,
  // language) is gone; the welcome asks the business type itself.
  const [currentView, setCurrentView] = useState(() => {
    // PWA manifest "shortcuts" deep-link in via ?view=X (e.g. right-clicking
    // the pinned taskbar icon → "New Invoice" opens /?view=new). Honour that
    // before falling back to whatever the user was last looking at.
    try {
      if (parseP2pParamsFromSearch(window.location.search)) {
        return 'connect-sync';
      }
      const params = new URLSearchParams(window.location.search);
      const fnParam = params.get('fn');
      if (fnParam) {
        try { sessionStorage.setItem('gst_hubFn', fnParam); } catch { /* ignore */ }
        window.history.replaceState({}, '', window.location.pathname);
        return 'newfeatures';
      }
      const v = params.get('view');
      // v1.10.74 - 'controlpanel' added so ?view=controlpanel deep links work too.
      const valid = ['dashboard', 'new', 'clients', 'inventory', 'expenses', 'purchases', 'recurring', 'receipts', 'cashbook', 'reports', 'filing', 'incometax', 'gst-calculator', 'connect-sync', 'p2psync', 'newfeatures', 'settings', 'controlpanel', 'support'];
      if (v && valid.includes(v)) {
        // Strip the query string so a refresh doesn't keep snapping back to
        // the shortcut target — only the *first* navigation honours it.
        window.history.replaceState({}, '', window.location.pathname);
        return fromControlPanel(v);
      }
    } catch { /* sandboxed history API — fall through */ }
    // 'guide' was the built-in User Guide (removed in v1.10.75).
    const last = sessionStorage.getItem('gst_currentView');
    // v1.10.86 - a new tab or window opens on the screen chosen in Customise
    // Dashboard ("Open the app on"); a reload keeps the screen it was on.
    return last && last !== 'guide' ? fromControlPanel(last) : startView();
  });
  const [profile, setProfile] = useState(null);
  // v1.10.83 - the menu's own name and logo, as last shown (see `brand` below).
  const [menuBrandCache] = useState(() => {
    try { return JSON.parse(localStorage.getItem(MENU_BRAND_KEY) || 'null'); } catch { return null; }
  });
  useEffect(() => {
    if (!profile) return; // not loaded yet: keep what was there
    try {
      const name = String(profile.businessName || '').trim();
      if (!profile.showInMenu || !name) { localStorage.removeItem(MENU_BRAND_KEY); return; }
      const keep = { showInMenu: true, businessName: name, logo: profile.logo || '' };
      try { localStorage.setItem(MENU_BRAND_KEY, JSON.stringify(keep)); }
      catch { localStorage.setItem(MENU_BRAND_KEY, JSON.stringify({ ...keep, logo: '' })); } // a very large logo: the name at least
    } catch { /* browser storage off: the menu simply waits for the profile */ }
  }, [profile]);
  const [editingBill, setEditingBill] = useState(() => {
    try {
      const saved = sessionStorage.getItem('gst_editingBill');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('freegstbill_theme') === 'dark';
  });
  const [showWelcome, setShowWelcome] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const retryTimer = useRef(null);

  const [serverStatus, setServerStatus] = useState('checking'); // 'checking' | 'online' | 'offline'
  const profileLoaded = useRef(false);
  const [allProfiles, setAllProfiles] = useState([]);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  // Update notification state. Auto-checks GitHub on mount + every 6h.
  // The user can dismiss a specific version (stored in localStorage) so the
  // banner doesn't keep nagging once they've seen it. A NEW version released
  // after that dismissal will re-show the banner.
  const [updateInfo, setUpdateInfo] = useState(null);
  const [swUpdateReady, setSwUpdateReady] = useState(() => Boolean(typeof window !== 'undefined' && window.__fgsbSwUpdateReady));
  const [smartUpdateTick, setSmartUpdateTick] = useState(0);
  const [autoUpdateCountdown, setAutoUpdateCountdown] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [notifyAsked, setNotifyAsked] = useState(false);
  const [hubInitialFn, setHubInitialFn] = useState(() => {
    try { return sessionStorage.getItem('gst_hubFn') || 'p2p'; } catch { return 'p2p'; }
  });

  const effectiveUpdateAvailable = Boolean(updateInfo?.updateAvailable || swUpdateReady);
  const effectiveLatestVersion = updateInfo?.latest || (typeof window !== 'undefined' && window.__fgsbLatestVersion) || (swUpdateReady ? 'sw-ready' : '');
  // Read smartUpdateTick so snooze/clear re-evaluates banner visibility immediately
  const updateBannerVisible = useMemo(
    () => {
      void smartUpdateTick;
      return shouldShowUpdatePrompt({ updateAvailable: effectiveUpdateAvailable, latest: effectiveLatestVersion });
    },
    [effectiveUpdateAvailable, effectiveLatestVersion, smartUpdateTick]
  );

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (isOfflineMode()) return;
      try {
        const res = await fetch('/api/check-update');
        const data = await res.json();
        if (!cancelled) {
          setUpdateInfo(data);
          if (data?.updateAvailable && data?.latest) {
            recordUpdateFirstSeen(data.latest);
          }
        }
        if (!cancelled && data?.updateAvailable && localStorage.getItem('freegstbill_dismissedUpdate') !== data.latest) notifyUpdate(data.latest);
      } catch { /* offline — quietly skip */ }
    };
    const onSwReady = () => {
      setSwUpdateReady(true);
      setSmartUpdateTick((t) => t + 1);
    };
    const onRemoteVer = (e) => {
      const ver = e?.detail?.version;
      if (ver) {
        setUpdateInfo((prev) => prev || { updateAvailable: true, current: APP_VERSION, latest: String(ver), channel: 'daily', autoUpdate: true });
        setSmartUpdateTick((t) => t + 1);
      }
    };
    const onSmartUpdateChanged = () => setSmartUpdateTick((t) => t + 1);

    window.addEventListener('fgsb-sw-update-ready', onSwReady);
    window.addEventListener('fgsb:remote-version-detected', onRemoteVer);
    window.addEventListener(SMART_UPDATE_EVENT, onSmartUpdateChanged);

    const initial = setTimeout(check, 5000);
    const interval = setInterval(check, 6 * 60 * 60 * 1000);
    // Heartbeat every 15s to check if a "Remind Me Later" snooze has expired for safe automatic update
    const snoozeHeartbeat = setInterval(() => setSmartUpdateTick((t) => t + 1), 15000);

    return () => {
      cancelled = true;
      clearTimeout(initial);
      clearInterval(interval);
      clearInterval(snoozeHeartbeat);
      window.removeEventListener('fgsb-sw-update-ready', onSwReady);
      window.removeEventListener('fgsb:remote-version-detected', onRemoteVer);
      window.removeEventListener(SMART_UPDATE_EVENT, onSmartUpdateChanged);
    };
  }, []);

  // ---- Notification centre ----
  // Computed from server data on app boot + every 10 minutes; tucked under a
  // bell icon next to dark-mode toggle in the sidebar. Each section is one
  // click away from the relevant page.
  const [notifications, setNotifications] = useState({ overdue: [], dueSoon: [], lowStock: [], filings: [], autoFire: null, recurringDue: [] });
  const [showNotifs, setShowNotifs] = useState(false);
  // v1.10.86 - "New" dots on screens with new features (utils/attention.js
  // NEW_IN), until each is opened once. A new install (no What's new seen,
  // setup not done) starts with all of them seen.
  const [newSeen, setNewSeen] = useState(() => {
    let fresh = false;
    try { fresh = !localStorage.getItem(WHATS_NEW_SEEN_KEY) && getPrintSettings().onboardingComplete !== true; } catch { /* storage blocked */ }
    return readNewSeen(fresh);
  });
  useEffect(() => {
    const task = window.setTimeout(() => setNewSeen(s => markNewSeen(s, currentView)), 0);
    return () => window.clearTimeout(task);
  }, [currentView]);

  // v1.10.62 — reported (#53, @sangwanmail-eng): "Notifications should clear
  // after check."
  //
  // They never did, and the reason is that these are not messages — they are
  // computed live from your data every time the app loads ("3 invoices are
  // overdue", "2 products are low on stock"). There was no notion of having
  // read one, so the badge simply reported what was true and stayed lit
  // forever.
  //
  // Marking them read cannot just hide them, though: if an invoice goes
  // overdue tomorrow you must be told, even if you dismissed yesterday's
  // overdue notice. So dismissal is recorded per section as a SIGNATURE of
  // what was actually shown — the specific invoice numbers, the specific
  // products. Dismissing stores that signature; the section stays quiet only
  // while the signature is unchanged. The moment the underlying facts differ
  // — a new overdue invoice, a different product running low — the signature
  // changes and the alert comes back on its own.
  //
  // Kept in localStorage: it is a per-machine reading preference, not
  // business data, and it must not travel in a backup or sync to another PC.
  const DISMISS_KEY = 'fgsb_dismissedNotifs';
  const [dismissed, setDismissed] = useState(() => {
    try { return JSON.parse(localStorage.getItem(DISMISS_KEY) || '{}'); } catch { return {}; }
  });
  const [notifPrefs, setNotifPrefs] = useState(readNotifPrefs);
  const [snoozedMap, setSnoozedMap] = useState(readSnoozedMap);
  const [notifFeed, setNotifFeed] = useState(readSystemNotifFeed);
  const [backupHealthState, setBackupHealthState] = useState(() => computeBackupHealth(readBackupMeta(), readBackupSettings()));
  const [activeStaff, setActiveStaff] = useState(getActiveStaffUser);

  useEffect(() => {
    const syncNotif = () => {
      setNotifPrefs(readNotifPrefs());
      setSnoozedMap(readSnoozedMap());
      setNotifFeed(readSystemNotifFeed());
    };
    const syncStaff = () => setActiveStaff(getActiveStaffUser());
    const onRoleDenied = (e) => {
      toast(e?.detail?.error || 'Your staff role does not have permission for this action.', 'warning', 5500);
    };
    window.addEventListener(NOTIF_EVENT, syncNotif);
    window.addEventListener(STAFF_USER_EVENT, syncStaff);
    window.addEventListener(LOCK_EVENT, syncStaff);
    window.addEventListener('fgsb:role-denied', onRoleDenied);
    return () => {
      window.removeEventListener(NOTIF_EVENT, syncNotif);
      window.removeEventListener(STAFF_USER_EVENT, syncStaff);
      window.removeEventListener(LOCK_EVENT, syncStaff);
      window.removeEventListener('fgsb:role-denied', onRoleDenied);
    };
  }, []);

  const unifiedNotifs = useMemo(() => buildUnifiedNotifications({
    attention: notifications,
    backupHealth: backupHealthState,
    prefs: notifPrefs,
    dismissed,
    snoozed: snoozedMap,
    feed: notifFeed,
  }), [notifications, backupHealthState, notifPrefs, dismissed, snoozedMap, notifFeed]);

  const notifSignatures = unifiedNotifs.signatures;

  // A section counts toward the badge only when it has content AND that
  // content is not the exact thing the user already dismissed.
  const isLive = (key) => !!notifSignatures[key] && dismissed[key] !== notifSignatures[key];

  const notifTotal = unifiedNotifs.totalUnread;

  const dismissSingleNotifKey = (key) => {
    const sig = notifSignatures[key] || 'dismissed';
    const next = { ...dismissed, [key]: sig };
    setDismissed(next);
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const markAllNotifsRead = () => {
    const next = { ...dismissed, ...notifSignatures };
    setDismissed(next);
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  // v1.10.86 - the bell and the menu's red dots both come from findAttention
  // (utils/attention.js). Looked at on start, on every screen change, a moment
  // after a bill / product / template / purchase is saved, and every 10 min.
  const profileRef = useRef(null);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  const profileKey = `${profile?.gstin || ''}|${profile?.businessName || ''}`;
  useEffect(() => {
    let cancelled = false;
    let saveTimer = null;
    const compute = async () => {
      try {
        const [bills, products, stockAlertCfg, templates, backups] = await Promise.all([
          getAllBills().catch(() => []),
          getAllProducts().catch(() => []),
          getStockAlertSettings().catch(() => ({ enabled: true, threshold: 5 })),
          getAllRecurring().catch(() => []),
          getBackupsList().catch(() => []),
        ]);
        if (cancelled) return;
        const today = localToday();
        const prof = profileRef.current;
        const { overdue, dueSoon, lowStock, filings, recurringDue } = findAttention({
          bills, products, stockCfg: stockAlertCfg, templates, profile: prof, filed: readFiledMarks(prof),
        });
        let autoFire = null;
        try {
          const r = await fetch('/api/meta/lastRecurringAutoFire');
          if (r.ok) {
            const j = await r.json();
            if (j.value && j.value.date === today && j.value.count > 0) autoFire = j.value;
          }
        } catch { /* fine */ }
        setNotifications({ overdue, dueSoon, lowStock, filings, autoFire, recurringDue });
        setBackupHealthState(computeBackupHealth(readBackupMeta(), readBackupSettings(), {
          billCount: Array.isArray(bills) ? bills.length : 0,
          serverBackups: Array.isArray(backups) ? backups : [],
        }));
      } catch { /* offline / server down — leave previous counts */ }
    };
    compute();
    const interval = setInterval(compute, 10 * 60 * 1000);
    const onSaved = () => { if (currentView === 'new') return; clearTimeout(saveTimer); saveTimer = setTimeout(compute, 1500); };
    const onBackupEvt = () => { clearTimeout(saveTimer); saveTimer = setTimeout(compute, 300); };
    window.addEventListener(DATA_SAVED_EVENT, onSaved);
    window.addEventListener(BACKUP_EVENT, onBackupEvt);
    return () => {
      cancelled = true;
      clearInterval(interval);
      clearTimeout(saveTimer);
      window.removeEventListener(DATA_SAVED_EVENT, onSaved);
      window.removeEventListener(BACKUP_EVENT, onBackupEvt);
    };
  }, [currentView, profileKey]);

  // ---- Background Scheduled Auto-Backup Runner (Task 5) ----
  const autoBackupRunningRef = useRef(false);
  useEffect(() => {
    let timer = null;
    const runIfDue = async () => {
      if (autoBackupRunningRef.current) return;
      const settings = readBackupSettings();
      if (!settings.autoBackupEnabled) return;
      try {
        const [bills, backups] = await Promise.all([
          getAllBills().catch(() => []),
          getBackupsList().catch(() => []),
        ]);
        const billCount = Array.isArray(bills) ? bills.length : 0;
        if (billCount === 0) return; // don't spam empty auto-backups on fresh installs
        const health = computeBackupHealth(readBackupMeta(), settings, {
          billCount,
          serverBackups: Array.isArray(backups) ? backups : [],
        });
        if (!health.isAutoDue) return;

        autoBackupRunningRef.current = true;
        await fetch('/api/backups/now', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keepLastCount: settings.keepLastCount }),
        }).catch(() => {});

        const destinations = ['On-Device Vault'];
        if (settings.autoSyncLocalFolder || (settings.autoSyncGoogleDrive && isDriveConnected())) {
          const payload = await exportAllData().catch(() => null);
          if (payload) {
            const { fileName, content } = await serializeBackupPayload(payload, { encrypt: false });
            if (settings.autoSyncLocalFolder) {
              try {
                const folderName = await writeBackupToBrowserDirectory(fileName, content, { interactive: false });
                destinations.push(`PC Folder (${folderName})`);
              } catch { /* folder needs interactive re-grant next time */ }
            }
            if (settings.autoSyncGoogleDrive && isDriveConnected() && !settings.encryptAutoDrive) {
              try {
                const folderLabel = String(profileRef.current?.googleDriveFolder || 'Bharat GST Backups').trim();
                const folderId = await findOrCreateFolder(folderLabel);
                await uploadJSON(fileName, content, folderId);
                destinations.push('Google Drive');
              } catch { /* offline or token expired */ }
            }
          }
        }

        recordBackupCompleted({
          kind: 'scheduled-auto',
          destination: destinations.join(' + '),
          billCount,
        });
      } finally {
        autoBackupRunningRef.current = false;
      }
    };

    const initial = setTimeout(runIfDue, 8000);
    let mirrorWarnedThisSession = false;
    let mirrorTimer = null;
    const mirrorToHardDriveNow = async () => {
      const settings = readBackupSettings();
      if (!settings.autoSyncLocalFolder) return;
      try {
        const payload = await exportAllData();
        if (payload) {
          const res = await writeBackupToBrowserDirectory('BharatGST-Live-Mirror.json', JSON.stringify(payload, null, 2), { interactive: false });
          if (res && res.ok === false && !mirrorWarnedThisSession) {
            mirrorWarnedThisSession = true;
            toast('Hard-Drive Live Mirror paused — re-authorize your backup folder in Settings → Data & Backups.', 'warning');
          }
        }
      } catch {
        if (!mirrorWarnedThisSession) {
          mirrorWarnedThisSession = true;
          toast('Hard-Drive Live Mirror needs folder permission re-granted in Settings → Data & Backups.', 'warning');
        }
      }
    };

    const periodic = setInterval(runIfDue, 30 * 60 * 1000);
    const onDataSaved = () => {
      incrementBillsSinceBackup();
      clearTimeout(mirrorTimer);
      mirrorTimer = setTimeout(mirrorToHardDriveNow, 1500);
      clearTimeout(timer);
      timer = setTimeout(runIfDue, 4000);
    };
    window.addEventListener(DATA_SAVED_EVENT, onDataSaved);
    return () => {
      clearTimeout(initial);
      clearInterval(periodic);
      clearTimeout(mirrorTimer);
      clearTimeout(timer);
      window.removeEventListener(DATA_SAVED_EVENT, onDataSaved);
    };
  }, []);

  // ---- Keyboard shortcuts + command palette ----
  // Ctrl+K opens a Spotlight-style command palette; Ctrl+N starts a new
  // invoice from anywhere; Ctrl+/ shows the full shortcuts list. Ctrl+S /
  // Ctrl+P live in InvoiceGenerator (they need invoice-form context). All
  // global handlers also accept Meta (⌘) for macOS users.
  // v1.10.86 - the search itself (results, "How do I…", keyboard) is
  // components/QuickSearch.jsx; it reads invoices, clients and products each
  // time it opens.
  const [showPalette, setShowPalette] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);

  // v1.10.69 - see runUpdateNow() in store.js for why this is no longer a link.
  const [updating, setUpdating] = useState(false);
  // v1.10.86 - the progress window (UpdateOverlay) shows the steps and any
  // error; on success the page reloads on the new version by itself.
  const handleUpdateNow = useCallback(async () => {
    clearUpdateSnooze();
    setAutoUpdateCountdown(null);
    setUpdating(true);
    setShowUpdateModal(false);
    if (typeof window !== 'undefined' && window.__fgsbSwUpdateReady && typeof window.__fgsbApplyUpdate === 'function') {
      toast('Applying update — your invoices & settings stay 100% safe!', 'success');
      setTimeout(() => window.__fgsbApplyUpdate(true), 350);
      return;
    }
    const result = await runUpdateNow();
    setUpdating(false);
    if (result.hint) toast(result.error, 'info', 10000);
  }, []);

  const handleRemindUpdateLater = useCallback((customMins) => {
    const mins = customMins || getUpdateSnoozeMinutes();
    const { minutes } = snoozeUpdateNotification(effectiveLatestVersion || 'sw-ready', mins);
    setAutoUpdateCountdown(null);
    setShowUpdateModal(false);
    setSmartUpdateTick((t) => t + 1);
    const label = minutes >= 60 ? `${minutes / 60} hour${minutes > 60 ? 's' : ''}` : `${minutes} minutes`;
    toast(`Reminder set for ${label}. The app will update automatically later when your screen is idle.`, 'info', 6000);
  }, [effectiveLatestVersion]);

  const dismissUpdate = () => {
    clearUpdateSnooze();
    setAutoUpdateCountdown(null);
    const targetVer = effectiveLatestVersion;
    if (targetVer) {
      localStorage.setItem('freegstbill_dismissedUpdate', targetVer);
    }
    setSmartUpdateTick((t) => t + 1);
    setShowUpdateModal(false);
  };

  // Scheduled Safe Auto-Update: triggers after "Remind Me Later" snooze expires (or idle grace period)
  // ONLY when user is not editing an invoice or typing in a form field.
  useEffect(() => {
    if (!effectiveUpdateAvailable || updating || updateInfo?.updateHint) return undefined;
    const busyEditing = currentView === 'new' || Boolean(typeof window !== 'undefined' && window.__fgsbHasUnsavedInput?.());
    if (busyEditing) {
      if (autoUpdateCountdown !== null) {
        const task = window.setTimeout(() => setAutoUpdateCountdown(null), 0);
        return () => window.clearTimeout(task);
      }
      return undefined;
    }
    if (autoUpdateCountdown === null) {
      const due = shouldTriggerScheduledAutoUpdate({
        updateAvailable: effectiveUpdateAvailable,
        latest: effectiveLatestVersion,
        hasUnsaved: busyEditing,
      });
      if (due) {
        const task = window.setTimeout(() => setAutoUpdateCountdown(10), 0);
        return () => window.clearTimeout(task);
      }
      return undefined;
    }
    if (autoUpdateCountdown <= 0) {
      const task = window.setTimeout(() => { void handleUpdateNow(); }, 0);
      return () => window.clearTimeout(task);
    }
    const timer = setTimeout(() => setAutoUpdateCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [effectiveUpdateAvailable, effectiveLatestVersion, smartUpdateTick, currentView, updating, updateInfo?.updateHint, autoUpdateCountdown, handleUpdateNow]);

  // Check if server is running — continuously monitors
  useEffect(() => {
    let cancelled = false;
    // v1.10.73 - a busy or older PC can take a few seconds to answer. One
    // slow reply used to replace the whole app with "Needs a Quick Start"
    // mid-invoice. Once the app has loaded, it now takes 3 missed checks in a
    // row (about 15 s) before saying the app is not running; before the first
    // load it still says so straight away.
    let misses = 0;

    const checkServer = async () => {
      try {
        // v1.10.84 - is the app's server really running? A GET can be answered
        // by the offline copy (the api-cache), so with the server stopped the
        // app showed old data with a green "running" dot. HEAD reaches the
        // server or fails.
        const live = await fetch('/api/profile', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (live.ok) {
          if (cancelled) return;
          misses = 0;
          setServerDown(false);
          setServerStatus('online');
          if (!profileLoaded.current) {
            const res = await fetch('/api/profile', { signal: AbortSignal.timeout(8000) });
            if (!res.ok) throw new Error('not ok');
            profileLoaded.current = true;
            const p = await res.json();
            setProfile(p);
            if (!p.businessName && !localStorage.getItem('freegstbill_onboarded')) {
              setShowWelcome(true);
            }
          }
          return;
        }
        throw new Error('not ok');
      } catch {
        if (cancelled) return;
        misses += 1;
        if (!profileLoaded.current || misses >= 3) {
          setServerDown(true);
          setServerStatus('offline');
        }
      }
    };

    checkServer();
    // Keep checking every 5 seconds (fast when down, normal heartbeat when up)
    retryTimer.current = setInterval(checkServer, 5000);

    return () => {
      cancelled = true;
      if (retryTimer.current) clearInterval(retryTimer.current);
    };
  }, []);

  // v1.10.83 - the "Install as Desktop App" banner is gone. The browser icon
  // it made opens only a browser window: it cannot start the app's server, so
  // after a restart it showed "Needs a Quick Start". The installers' own
  // Free GST Billing icon starts the server and opens the app.

  const [awaitingWelcomeTap, setAwaitingWelcomeTap] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState(() => getSavedWorkspaceMode());
  const [storefrontCatalog, setStorefrontCatalog] = useState(() =>
    typeof window !== 'undefined' ? decodeServerlessCatalogLink(window.location.hash) : null
  );

  useEffect(() => {
    const syncStorefrontHash = () => {
      setStorefrontCatalog(decodeServerlessCatalogLink(window.location.hash));
    };
    window.addEventListener('hashchange', syncStorefrontHash);
    return () => window.removeEventListener('hashchange', syncStorefrontHash);
  }, []);

  useEffect(() => {
    return armSessionWelcomeGreeting(
      () => profileRef.current?.businessName || '',
      (needsTap) => setAwaitingWelcomeTap(Boolean(needsTap))
    );
  }, []);

  useEffect(() => {
    sessionStorage.setItem('gst_currentView', currentView);
  }, [currentView]);

  useEffect(() => {
    if (editingBill) {
      // _printOnOpen is a one-shot request; a refresh must not print again.
      const { _printOnOpen, ...toKeep } = editingBill;
      sessionStorage.setItem('gst_editingBill', JSON.stringify(toKeep));
    } else {
      sessionStorage.removeItem('gst_editingBill');
    }
  }, [editingBill]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('freegstbill_theme', darkMode ? 'dark' : 'light');
    // v1.10.85 - the Windows Setup's window turns its title bar dark too.
    try { window.chrome?.webview?.postMessage(`theme:${darkMode ? 'dark' : 'light'}`); } catch { /* not the Setup's window */ }
  }, [darkMode]);

  // Load all saved business profiles
  useEffect(() => {
    if (serverStatus === 'online') {
      getAllProfilesWithHidden().then(setAllProfiles).catch(() => {});
    }
    // v1.10.85 (#125) - Settings hid or showed a company.
    const reload = () => getAllProfilesWithHidden().then(setAllProfiles).catch(() => {});
    window.addEventListener('fgsb:profiles-changed', reload);
    return () => window.removeEventListener('fgsb:profiles-changed', reload);
  }, [serverStatus]);

  // v1.10.85 - a save refused because the books are closed for its date:
  // the server's reason, once, whatever screen it came from.
  useEffect(() => {
    const say = (e) => toast(e.detail?.error || 'The books are closed for that date (Settings -> Data).', 'error');
    window.addEventListener('fgsb:period-locked', say);
    return () => window.removeEventListener('fgsb:period-locked', say);
  }, []);

  // Close profile menu on outside click
  useEffect(() => {
    if (!showProfileMenu) return;
    const handler = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showProfileMenu]);

  // v1.10.85 (#125) - companies hidden behind their own PIN stay out of the
  // list until it is typed; a switch elsewhere hides them again.
  const shownProfiles = visibleProfiles(allProfiles);
  const anyHidden = hasHiddenProfiles(allProfiles);
  const openHidden = async () => {
    setShowProfileMenu(false);
    const pin = await promptAction({ title: 'Open a hidden company', message: 'Type the PIN of the company you want to open.', inputType: 'password', placeholder: '6 or 8 digits', confirmLabel: 'Open' });
    if (!pin) return;
    try {
      const ids = await openHiddenCompanies(pin.trim());
      const list = await getAllProfilesWithHidden();
      setAllProfiles(list);
      const first = visibleProfiles(list).find((p) => p.id === ids[0]);
      if (first) await handleSwitchProfile(first);
    } catch (e) {
      toast(e?.body?.code === 'wait' ? `Too many wrong tries. Wait ${e.body.wait} seconds.` : 'That PIN does not open a company.', 'error');
    }
  };

  const handleSwitchProfile = async (bp) => {
    hideCompaniesAgain(bp.id);
    setShowProfileMenu(false);
    const loaded = { ...bp };
    delete loaded.id;
    delete loaded.hidden;
    delete loaded.isActive;
    await saveProfile(loaded);
    setProfile(loaded);
  };

  // A restart while a hidden company was open must not reopen it: move to the
  // first company that is not hidden. Once, on the first list from the server
  // (review: run on every switch, a stale `isActive` kept switching for ever).
  const hiddenStartChecked = useRef(false);
  useEffect(() => {
    if (hiddenStartChecked.current || !allProfiles.length) return;
    hiddenStartChecked.current = true;
    if (!allProfiles.some((p) => p.hidden && p.isActive && !isOpenedHidden(p.id))) return;
    const fallback = shownProfiles.find((p) => !p.hidden);
    if (fallback) handleSwitchProfile(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProfiles]);

  // v1.10.66 (#64 item 1) — identifies the active business for the screens
  // keyed on it below. GSTIN first, the same rule belongsToProfile() uses to
  // decide which records a business owns; the name covers a business that has
  // no GSTIN yet.
  const businessKey = String(profile?.gstin || profile?.businessName || '').trim().toUpperCase();

  // v1.10.66 (#59) & v5.5.4 — Universal auto-closing Menu Sidebar across Phone, Tablet & Desktop.
  // Selecting ANY navigation item inside the sidebar immediately closes BOTH the mobile/tablet
  // slide-in drawer (`navOpen`) AND the desktop/tablet collapsible sidebar (`sidebarCollapsed`).
  const [navOpen, setNavOpen] = useState(false);
  const mobileSidebarOpen = navOpen;
  const setMobileSidebarOpen = setNavOpen;

  // v1.10.76 - a fresh editor for every invoice opened, so nothing (such as
  // the stock record of the last invoice) carries over to the next one.
  const [editorKey, setEditorKey] = useState(0);
  // v5.5.1 / v5.5.4 — Universal Desktop + Mobile Collapsible Sidebar (auto-closes after menu selection)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('bharatgst_sidebar_collapsed') === '1'; } catch { return false; }
  });

  const closeSidebar = useCallback(() => {
    setNavOpen(false);
    setShowProfileMenu(false);
    setSidebarCollapsed(true);
    try { localStorage.setItem('bharatgst_sidebar_collapsed', '1'); } catch { /* private mode */ }
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement && document.activeElement.closest('.sidebar')) {
      document.activeElement.blur();
    }
  }, []);

  const closeNavAfterPick = (e) => {
    const picked = e.target.closest('button, a, [role="button"], .sidebar-creator-credit');
    // Keep open ONLY when toggling the business dropdown or expanding a group header.
    if (picked && !picked.classList.contains('profile-switcher-btn') && !picked.hasAttribute('data-keep-open')) {
      setMobileSidebarOpen(false);
      closeSidebar();
    }
  };

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 860) {
      setMobileSidebarOpen((prev) => {
        const next = !prev;
        if (!next) setShowProfileMenu(false);
        return next;
      });
    } else {
      setSidebarCollapsed((prev) => {
        const next = !prev;
        if (next) setShowProfileMenu(false);
        try { localStorage.setItem('bharatgst_sidebar_collapsed', next ? '1' : '0'); } catch { /* private mode */ }
        return next;
      });
    }
  };

  // Close open sidebar on Escape key across all viewports
  useEffect(() => {
    if (!navOpen && sidebarCollapsed) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeSidebar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navOpen, sidebarCollapsed, closeSidebar]);
  const handleNewInvoice = () => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill(null);
    setCurrentView('new');
  };

  // v1.10.86 - from a client's account: a new invoice with that client filled
  // in (InvoiceGenerator picks it up once its defaults are loaded), and the
  // payment receipt form opened for them.
  const handleNewInvoiceFor = (client) => {
    try { sessionStorage.setItem('gst_newInvoiceFor', JSON.stringify({ id: client?.id || '', name: client?.name || '' })); } catch { /* storage blocked */ }
    handleNewInvoice();
  };
  const handleRecordPaymentFor = (clientName) => {
    try { sessionStorage.setItem('gst_receiptFor', clientName || ''); } catch { /* storage blocked */ }
    setCurrentView('receipts');
  };

  const handleEditInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill(bill);
    setCurrentView('new');
  };

  // v1.10.77 (#86) - Print from the Dashboard row: opens the invoice just long
  // enough to build the same PDF the invoice screen prints (same pages, HD),
  // prints it, and comes back.
  const handlePrintInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    setEditingBill({ ...bill, _printOnOpen: true });
    setCurrentView('new');
  };

  const handleDuplicateInvoice = (bill) => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    const clone = JSON.parse(JSON.stringify(bill));
    clone._isDuplicate = true;
    setEditingBill(clone);
    setCurrentView('new');
  };

  // v1.10.85 (#135) - also quotation -> sales order, and a sales order's
  // challan / invoice (prepared by utils/salesOrders.js dispatchDraft).
  const handleConvertToInvoice = (bill, type = 'tax-invoice') => {
    setEditorKey((k) => k + 1);
    sessionStorage.removeItem('gst_invoiceDraft');
    const clone = JSON.parse(JSON.stringify(bill));
    clone._isDuplicate = true;
    clone._convertToType = clone._convertToType || type;
    setEditingBill(clone);
    setCurrentView('new');
  };

  // Pull the user's module preferences once per render. Re-mount happens
  // when settings save, which triggers a re-render via the profile state.
  const enabledModules = getEnabledModules();
  const showIfModule = (moduleId) => isModuleEnabled(moduleId, enabledModules);
  // v1.10.83 - a switch or a new order in Settings → Features redraws the
  // sidebar straight away.
  const [, setMenuTick] = useState(0);
  useEffect(() => onMenuChanged(() => setMenuTick(t => t + 1)), []);
  // v1.10.86 - "Customise menu" (the pencil at the top of the sidebar, or
  // Settings -> Features). Items taken out there leave the sidebar only:
  // navItems / bottomIds keep them, so Ctrl+K search still finds them.
  const [showMenuEditor, setShowMenuEditor] = useState(false);
  useEffect(() => onOpenCustomiseMenu(() => setShowMenuEditor(true)), []);
  const menuHidden = hiddenItems(getMenuHidden());
  // Sidebar items in the saved order; hidden ones dropped. `module: null`
  // items (Settings, Support & About, Lock app) are always shown.
  const menu = orderedMenu(getMenuOrder()).filter(m => !m.module || showIfModule(m.module));

  // If the user just disabled the module backing the current view, return to
  // Dashboard after the settings update commits rather than synchronously
  // cascading a navigation render from this effect.
  const moduleForView = VIEW_MODULE_BY_ID[currentView];
  const currentViewModuleEnabled = !moduleForView || isModuleEnabled(moduleForView, enabledModules);
  useEffect(() => {
    if (moduleForView && !currentViewModuleEnabled) {
      const task = window.setTimeout(() => setCurrentView('dashboard'), 0);
      return () => window.clearTimeout(task);
    }
    return undefined;
  }, [currentView, moduleForView, currentViewModuleEnabled]);

  // v1.10.83 - order, labels and switches come from MENU_ITEMS (utils.js);
  // only the icons and click handlers live here.
  const NAV_EXTRAS = {
    dashboard: { icon: Home, label: 'Dashboard' },
    new: { icon: Plus, label: 'New Invoice', onClick: handleNewInvoice },
    clients: { icon: Users, label: 'Clients' },
    inventory: { icon: Package, label: 'Products' },
    expenses: { icon: Wallet, label: 'Expenses' },
    purchases: { icon: ShoppingCart, label: 'Purchases' },
    recurring: { icon: RefreshCw, label: 'Recurring' },
    receipts: { icon: Receipt, label: 'Receipts' },
    cashbook: { icon: Banknote, label: 'Cash book' },
    reports: { icon: BarChart3, label: 'Reports' },
    filing: { icon: BookOpen, label: 'GST Returns' },
    incometax: { icon: Calculator, label: 'Income Tax' },
    'gst-calculator': { icon: Calculator, label: 'GST Calculator' },
    // v1.10.75 - opens the online documentation, which covers every screen
    // and stays current; the old built-in guide had fallen far behind.
    guide: { icon: HelpCircle, label: 'User Guide', onClick: openDocs },
  };
  const navItems = menu.filter(m => m.section === 'main').map(m => ({ id: m.id, ...NAV_EXTRAS[m.id] }));
  const bottomIds = menu.filter(m => m.section === 'bottom').map(m => m.id);
  // v1.10.86 - red dots in the menu: the bell's live sections (so "Mark all
  // as read" clears both), an update, and "New" on screens still in the menu.
  // Only items that are switched on; one taken out of the menu shows on its
  // group's header (SidebarMenu), and anything at all on the phone's ☰ button.
  const shownIds = [...navItems.map(i => i.id), ...bottomIds];
  const allDots = getMenuDots() ? menuDots(notifications, {
    live: isLive, autoFire: notifications.autoFire,
    update: updateBannerVisible ? (effectiveLatestVersion && effectiveLatestVersion !== 'sw-ready' ? effectiveLatestVersion : 'ready') : null,
    unseenNew: Object.keys(NEW_IN.items).filter(id => !newSeen.includes(id) && !menuHidden.includes(id)),
  }) : {};
  const dots = Object.fromEntries(Object.entries(allDots).filter(([id]) => shownIds.includes(id)));
  const anyDot = rollupDot(Object.keys(dots), dots);
  // v1.10.86 - icons and names for the Customise menu window, as in the sidebar.
  const menuExtras = { ...NAV_EXTRAS, support: { icon: Heart, label: 'Support & About' }, settings: { icon: Settings, label: 'Settings' } };
  // v1.10.86 - a Settings tab / section from the sidebar (as openSettingsAt below).
  const openSettingsSection = (sectionId) => {
    try { sessionStorage.setItem('gst_settingsTab', sectionId); } catch { /* storage blocked */ }
    setCurrentView('settings');
    setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: sectionId })), 80);
  };
  // v1.10.83 - small buttons at the top right of every screen (asked for:
  // "dark mode button should be on top, not in the sidebar").
  const topIds = menu.filter(m => m.section === 'top').map(m => m.id);
  // v1.10.83 - the business's own name and logo at the top of the menu, when
  // it says so (Settings → Branding, or the first-run setup).
  // The profile comes from the server a moment after the first paint; until
  // then the menu uses the name and logo it showed last time (kept in this
  // browser), so a refresh does not flash "GST Billing" before the logo.
  const brand = profile || menuBrandCache;
  const ownBrand = !!brand?.showInMenu && !!String(brand?.businessName || '').trim();
  // The window's title bar shows the page and the business, like a desktop
  // program ("Invoices - Dice Codes"), not the long search-engine title.
  const pageLabel = (NAV_EXTRAS[currentView] || menu.find(m => m.id === currentView))?.label;
  const windowName = String(brand?.businessName || '').trim() || 'Bharat GST Free Billing';
  // v1.10.84 - and says so when an update is waiting (the taskbar shows it too).
  const updateNote = updateBannerVisible
    ? ` (update ${effectiveLatestVersion && effectiveLatestVersion !== 'sw-ready' ? effectiveLatestVersion : 'ready'} available)`
    : '';
  useEffect(() => {
    document.title = (pageLabel ? `${pageLabel} - ${windowName}` : windowName) + updateNote;
  }, [pageLabel, windowName, updateNote]);
  // v1.10.86 - a search box you can see (it opens the Ctrl+K quick search);
  // a search icon on a phone (CSS hides the words).
  const openPalette = () => setShowPalette(true);
  const searchBox = (
    <button type="button" className="topbar-search" onClick={openPalette}
      title="Search or jump to a page (Ctrl+K)" aria-label="Search or jump to a page (Ctrl+K)">
      <Search size={16} />
      {/* v1.10.86 - shorter: the page title and its buttons share this line now. */}
      <span className="topbar-search-text">Search…</span>
      <kbd className="topbar-search-kbd">Ctrl+K</kbd>
    </button>
  );
  // v1.10.86 - the page title and the page's buttons sit in the top bar, in
  // these two boxes (components/PageHeader.jsx fills them). The bar steps down
  // (search icon, then a ⋯ menu, then a second line) only when it must.
  const [barTitleEl, setBarTitleEl] = useState(null);
  const [barActionsEl, setBarActionsEl] = useState(null);
  const [helpDeskState, setHelpDeskState] = useState({ open: false, tab: 'HELP', job: null });
  const [isP2pSynced, setIsP2pSynced] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const openHelpDesk = (tab = 'HELP', job = null) => setHelpDeskState({ open: true, tab, job });

  const openHubModule = useCallback((fnId = 'p2p') => {
    if (fnId === 'action:sos') {
      openHelpDesk('REVIEW');
      return;
    }
    if (fnId === 'action:health') {
      openSettingsSection('section-data');
      return;
    }
    setHubInitialFn(fnId);
    try { sessionStorage.setItem('gst_hubFn', fnId); } catch { /* ignore */ }
    setCurrentView('newfeatures');
    setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:hub-open', { detail: fnId })), 70);
  }, []);

  const openViewTab = useCallback((view, tab) => {
    if (view === 'newfeatures') {
      openHubModule(tab);
      return;
    }
    if (view === 'notifications') {
      try { sessionStorage.setItem('gst_notifTab', tab); } catch { /* ignore */ }
      setShowNotifs(true);
      setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:notif-tab', { detail: tab })), 50);
      return;
    }
    const map = {
      filing: ['gst_filingTab', 'fgsb:filing-tab'],
      reports: ['gst_reportsTab', 'fgsb:reports-tab'],
      incometax: ['gst_incomeTaxTab', 'fgsb:incometax-tab'],
      'connect-sync': ['gst_syncTab', 'fgsb:sync-tab'],
    }[view];
    if (map) {
      try { sessionStorage.setItem(map[0], tab); } catch { /* ignore */ }
      setCurrentView(view);
      setTimeout(() => window.dispatchEvent(new CustomEvent(map[1], { detail: tab })), 70);
      return;
    }
    setCurrentView(view);
  }, [openHubModule]);

  useEffect(() => {
    const onOpenHubEvent = (e) => {
      if (e?.detail) openHubModule(e.detail);
    };
    window.addEventListener('fgsb:open-hub-module', onOpenHubEvent);
    return () => window.removeEventListener('fgsb:open-hub-module', onOpenHubEvent);
  }, [openHubModule]);

  useEffect(() => {
    const onUp = () => setBrowserOnline(true);
    const onDown = () => setBrowserOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);
  const barSlots = useMemo(() => (barTitleEl && barActionsEl ? { title: barTitleEl, actions: barActionsEl } : null), [barTitleEl, barActionsEl]);
  const barRef = useRef(null);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => fitPageBar(bar));
    ro.observe(bar);
    for (const el of bar.children) ro.observe(el); // the title and buttons change with the screen
    return () => ro.disconnect();
  }, [barTitleEl, barActionsEl]);
  const topActions = topIds
    .map(id => ({
    guide: (
      <a
        key={id}
        href={DOCS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="topbar-btn header-icon-btn"
        title="Open Complete User Guide & Documentation"
        aria-label="User Guide"
      >
        <BookOpen size={17} />
      </a>
    ),
    /* Opens the list of overdue / due-soon invoices, GST filing deadlines and
       low-stock items, each a click away from the page that fixes it. */
    notifications: (
      <button key={id} type="button" className="topbar-btn header-icon-btn" onClick={() => setShowNotifs(s => !s)}
        title="Notifications" aria-label={notifTotal > 0 ? `Notifications: ${notifTotal}` : 'Notifications'}>
        <Bell size={17} />
        {notifTotal > 0 && <span className="topbar-badge">{notifTotal > 99 ? '99+' : notifTotal}</span>}
      </button>
    ),
    /* v1.10.86 - the pairing QR code, or why it cannot be shown yet. */
    phone: <PhonePairButton key={id} className="topbar-btn header-icon-btn topbar-phone" onOpenSettings={() => {
      try { sessionStorage.setItem('gst_settingsTab', 'section-phone'); } catch { /* storage blocked */ }
      setCurrentView('settings');
      setTimeout(() => window.dispatchEvent(new CustomEvent('fgsb:settings-open', { detail: 'section-phone' })), 80);
    }} />,
    /* v1.10.83 - Offline mode on / off, and what it changes. */
    offline: <OfflineModeButton key={id} className="topbar-btn header-icon-btn" onOpenSettings={() => {
      try { sessionStorage.setItem('gst_settingsTab', 'section-privacy'); } catch { /* storage blocked */ }
      setCurrentView('settings');
    }} />,
    darkMode: (
      <button key={id} type="button" className="topbar-btn header-icon-btn" onClick={() => setDarkMode(d => !d)}
        title={darkMode ? 'Switch to Professional Light theme' : 'Switch to Premium Dark theme'} aria-label={darkMode ? 'Switch to Professional Light theme' : 'Switch to Premium Dark theme'}>
        {darkMode ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    ),
  })[id]);

  // Global keyboard shortcuts. Lives down here for the same TDZ reason —
  // the handler closes over `handleNewInvoice` which is declared above only.
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const tag = (e.target?.tagName || '').toLowerCase();
      const editable = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
      if (e.key === 'F2' && !editable) {
        e.preventDefault();
        handleNewInvoice();
        return;
      }
      if (!mod) return;
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        setShowPalette(p => !p);
      } else if (e.key === '/') {
        e.preventDefault();
        setShowShortcutsHelp(s => !s);
      } else if ((e.key === 'l' || e.key === 'L') && e.shiftKey) {
        // v1.10.80 (#98) - lock now; does nothing when no PIN is set.
        e.preventDefault();
        getLockStatus().then((st) => { if (st?.enabled) lockNow(); }).catch(() => {});
      } else if ((e.key === 'n' || e.key === 'N') && !editable) {
        e.preventDefault();
        handleNewInvoice();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // v1.9.4 — Accessibility hooks (v1.10.4/1.10.6 updated):
  //   1. Mirror `title` → `aria-label` on every icon button that lacks one.
  //      Runs on mount + via a MutationObserver when the DOM adds new
  //      icon buttons (bulk toolbars, modals, etc.). See M15.
  //   2. Global ESC handler for any open `.modal-overlay` — clicks the
  //      backdrop (which triggers the overlay's own close). No CSS
  //      class is added; the earlier `.esc-closable` idea was never
  //      implemented, comment cleaned up (audit L7).
  useEffect(() => {
    // v1.10.4 — audit M15. Prior code polled the DOM every 3 seconds
    // to mirror title→aria-label on new .icon-btn elements. Constant
    // idle-time work for a paper-thin accessibility win. Replaced with
    // a MutationObserver that fires ONLY when new buttons enter the
    // DOM. Existing buttons get the treatment once at mount.
    const mirrorTitleToAria = (root = document) => {
      root.querySelectorAll('button.icon-btn[title]:not([aria-label])').forEach(btn => {
        btn.setAttribute('aria-label', btn.getAttribute('title'));
      });
    };
    mirrorTitleToAria();
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length) {
          for (const node of m.addedNodes) {
            if (node.nodeType === 1) {  // Element
              if (node.matches?.('button.icon-btn[title]:not([aria-label])')) {
                node.setAttribute('aria-label', node.getAttribute('title'));
              }
              mirrorTitleToAria(node);
            }
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Global ESC → click the topmost modal-overlay (dismisses it).
    const onEsc = (e) => {
      if (e.key !== 'Escape') return;
      const overlays = Array.from(document.querySelectorAll('.modal-overlay'));
      const top = overlays[overlays.length - 1];
      if (!top) return;
      if (showPalette) return;
      top.click();
    };
    window.addEventListener('keydown', onEsc);
    return () => { observer.disconnect(); window.removeEventListener('keydown', onEsc); };
  }, [showPalette]);

  // v1.10.84 (maintainer, 7 Nov: "this window should never come") - inside the
  // Windows Setup's own window (WebView2 gives every page window.chrome.webview)
  // the window starts the app again by itself, and an update stops it for a
  // moment. No instructions there: the start screen's look until it answers
  // (the check below every 5 s brings the app back by itself). A browser or
  if (storefrontCatalog) {
    return (
      <ServerlessB2BStorefront
        catalogData={storefrontCatalog}
        onExitStorefront={() => {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          setStorefrontCatalog(null);
        }}
      />
    );
  }

  // the ZIP's launcher still gets the Quick Start help.
  if (serverDown && typeof window !== 'undefined' && window.chrome?.webview) {
    return (
      <div className="app-window-starting" role="status" aria-live="polite" style={{
        position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: '1rem',
        background: darkMode ? '#0f172a' : '#f0f2f5', color: darkMode ? '#e2e8f0' : '#0f172a',
      }}>
        <img src="/icons/icon-192.png" alt="" width={72} height={72} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>Bharat GST Free Billing</h2>
        <div className="server-down-waiting"><div className="server-down-spinner" /><span>Starting again…</span></div>
        <p style={{ position: 'absolute', bottom: 28, margin: 0, fontSize: '0.8rem', color: darkMode ? '#94a3b8' : '#64748b' }}>Created by Abhishek Agrahari · Made for Bharat</p>
      </div>
    );
  }

  if (serverDown) {
    return (
      <div className="server-down-overlay">
        <div className="server-down-modal">
          <FileText size={48} color="#3b82f6" />
          <h2>Bharat GST Free Billing Needs a Quick Start <HelpButton title="Needs a Quick Start" doc="shortcuts#app-not-running" size={16} /></h2>
          <p>
            Your data is <strong>100% safe</strong> — nothing is lost.
            The server is starting or reconnecting.
          </p>
          <div className="server-down-steps">
            <p className="server-down-hint">How to start it locally:</p>
            <ol>
              <li>Run <strong>npm start</strong> in the project folder</li>
              <li>Or double-click the <strong>Bharat GST Free Billing</strong> launcher icon (the blue <strong>B</strong>)</li>
            </ol>
          </div>
          <p className="server-down-safe">All your invoices, clients, and data are safely stored. They are never deleted or shared.</p>
          <div className="server-down-waiting">
            <div className="server-down-spinner" />
            <span>Starting... this page will open automatically.</span>
          </div>
        </div>
      </div>
    );
  }

  const welcomeTapBanner = awaitingWelcomeTap ? (
    <button
      type="button"
      onClick={() => setAwaitingWelcomeTap(false)}
      style={{
        position: 'fixed',
        bottom: '1rem',
        right: '1rem',
        zIndex: 9999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.45rem',
        padding: '0.55rem 0.95rem',
        borderRadius: '999px',
        border: '1px solid rgba(255,255,255,0.22)',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#f8fafc',
        fontSize: '0.78rem',
        fontWeight: 600,
        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
        cursor: 'pointer',
      }}
    >
      🔊 Tap anywhere — Welcome Audio Ready
    </button>
  ) : null;

  if (showWelcome) {
    return (
      <>
        <WelcomeGuide onComplete={(p) => {
          if (p) setProfile(p);
          setShowWelcome(false);
          playWelcomeVoice(p?.businessName || '');
        }} />
        {welcomeTapBanner}
        {/* v1.10.86 - mounted (and blocked) during the welcome so a new install
            marks this version's slides as seen: none right after setup. */}
        <WhatsNewAfterUpdate blocked />
        <ToastContainer />
        <ConfirmModalContainer />
      </>
    );
  }

  return (
    <div className={`app-layout${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <ScrollMotionLayer />
      {/* v1.10.86 - "What's new" slides, once after an update (never during the
          first-run welcome, which renders above instead of this layout). */}
      <WhatsNewAfterUpdate blocked={showWelcome} />
      {welcomeTapBanner}
      {/* Mobile / tablet top bar (<= 860px) */}
      <div className="mobile-topbar">
        <button type="button" className="mobile-topbar-btn" onClick={() => setMobileSidebarOpen((v) => !v)}
          aria-label={anyDot ? `Open menu: ${anyDot.text}` : 'Open menu'} title={anyDot?.text} aria-expanded={mobileSidebarOpen}>
          <Menu size={22} />
          <NavDot dot={anyDot} />
        </button>
        <span className="mobile-topbar-title">Bharat GST</span>
        <span className="mobile-topbar-business">{profile?.businessName || ''}</span>
        {searchBox}
        <button
          type="button"
          onClick={() => openHelpDesk('HELP')}
          className="sos-topbar-btn"
          title="SOS Help, Dictionary & Review"
          aria-label="SOS Help and Review"
        >
          <span>🆘 SOS</span>
        </button>
        {topActions}
      </div>
      {mobileSidebarOpen && <div className="sidebar-backdrop" onClick={closeSidebar} aria-hidden="true" />}
      <aside className={`sidebar app-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${mobileSidebarOpen ? ' sidebar-open mobile-open' : ''}`} onClick={closeNavAfterPick}>
        <div className="sidebar-brand">
          <div className={`sidebar-logo${ownBrand && brand.logo ? ' sidebar-logo-own' : ''}`}>
            {ownBrand && brand.logo ? <img src={brand.logo} alt="" />
              : ownBrand ? <span className="sidebar-logo-letter">{brand.businessName.trim().charAt(0).toUpperCase()}</span>
                : <span className="sidebar-logo-letter">B</span>}
          </div>
          <div className="sidebar-brand-text">
            <h2 className={`sidebar-title${ownBrand ? ' sidebar-title-own' : ''}`} title={ownBrand ? `${brand.businessName} - Bharat GST Free Billing` : 'Bharat GST Free Billing'}>{ownBrand ? brand.businessName : 'Bharat GST'}</h2>
            <p className="sidebar-subtitle">{ownBrand ? 'Bharat GST Billing' : 'Free Billing'}</p>
          </div>
          {/* Universal ☰ button: hides sidebar cleanly on desktop (100% full-screen) or closes drawer on mobile */}
          <button type="button" className={`sidebar-autohide-toggle${sidebarCollapsed ? ' on' : ''}`}
            data-keep-open
            aria-pressed={sidebarCollapsed} aria-label="Collapse sidebar"
            title="Collapse sidebar for 100% full-screen view"
            onClick={(e) => { e.stopPropagation(); closeSidebar(); }}>
            <Menu size={18} />
          </button>
        </div>
        {/* v1.10.86 (maintainer) - the promise sits under the app name in the
            menu, on every screen size (it was in the top bar). */}
        <div className="sidebar-free-row" style={{ gap: '0.35rem', flexWrap: 'wrap' }}>
          <span className="topbar-free" title="Free forever: no paid version, no locked features, no ads, no tracking. Works on this device, even offline.">Free forever</span>
          <button
            type="button"
            onClick={() => { closeSidebar(); setCurrentView('settings'); setTimeout(() => document.getElementById('section-updates')?.scrollIntoView({ behavior: 'smooth' }), 120); }}
            title="Daily Continuous Auto-Update Active — click to open App & Updates"
            style={{
              fontSize: '0.64rem', fontWeight: 700, padding: '0.18rem 0.5rem', borderRadius: 999,
              border: '1px solid rgba(59,130,246,0.45)', background: 'rgba(59,130,246,0.14)',
              color: '#93c5fd', cursor: 'pointer', whiteSpace: 'nowrap',
            }}
          >
            v{APP_VERSION} · Auto-Update
          </button>
        </div>

        <div className="profile-switcher" ref={profileMenuRef} style={{ position: 'relative' }}>
          <div className="profile-switcher-row">
            <button
              className="profile-switcher-btn"
              onClick={() => setShowProfileMenu(v => !v)}
              title={shownProfiles.length > 1 || anyHidden ? 'Switch business, or edit its details' : 'Edit business details'}
              aria-haspopup="menu" aria-expanded={showProfileMenu}
            >
              <Building2 size={14} />
              <span className="profile-switcher-name">{profile?.businessName || 'My Business'}</span>
              {/* v1.10.86 - always opens: "Edit business details" is in it (the pencil is now Customise menu). */}
              <ChevronDown size={13} style={{ marginLeft: 'auto', opacity: 0.6 }} />
            </button>
            {/* v1.10.86 - opens Customise menu (was: edit the business, now in the list on the left). */}
            <button
              type="button"
              className="profile-switcher-edit"
              onClick={() => { closeSidebar(); setShowMenuEditor(true); }}
              title="Customise menu" aria-label="Customise menu"
            >
              <Pencil size={13} />
            </button>
          </div>
          {showProfileMenu && (
            <div className="profile-switcher-menu">
              {shownProfiles.map(bp => (
                <button
                  key={bp.id || bp.businessName}
                  className={`profile-switcher-item${bp.businessName?.trim().toLowerCase() === profile?.businessName?.trim().toLowerCase() ? ' active' : ''}`}
                  onClick={() => { closeSidebar(); handleSwitchProfile(bp); }}
                >
                  {bp.businessName}
                </button>
              ))}
              <button
                className="profile-switcher-item profile-switcher-details"
                onClick={() => { closeSidebar(); openSettingsSection('section-company'); }}
              >
                <Pencil size={13} /> Edit business details
              </button>
              {anyHidden && (
                <button className="profile-switcher-item profile-switcher-manage" onClick={() => { closeSidebar(); openHidden(); }}>
                  Open a hidden company...
                </button>
              )}
              <button
                className="profile-switcher-item profile-switcher-manage"
                onClick={() => { closeSidebar(); setCurrentView('settings'); }}
              >
                Manage profiles...
              </button>
            </div>
          )}
        </div>

        <WorkspaceModeToggle
          mode={workspaceMode}
          onChange={(nextMode) => {
            setWorkspaceMode(nextMode);
            if (nextMode === 'SHOP' && !SHOP_POS_ALLOWED_IDS.includes(currentView) && currentView !== 'settings' && currentView !== 'support') {
              setCurrentView('dashboard');
            }
          }}
        />

        <nav className="sidebar-nav">
          {/* v1.10.86 - in groups that open and close; arranged in Customise menu (the pencil). */}
          <SidebarMenu
            items={navItems.filter(i => !menuHidden.includes(i.id) && (workspaceMode !== 'SHOP' || SHOP_POS_ALLOWED_IDS.includes(i.id)))}
            currentView={currentView}
            dots={dots}
            onPick={(item) => {
              setMobileSidebarOpen(false);
              closeSidebar();
              if (item.onClick) item.onClick();
              else setCurrentView(item.id);
            }}
          />
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            {/* Update-available banner — only shows when GitHub has a newer version
                AND the user hasn't already dismissed THIS specific version. New
                releases re-show the banner. Click to view notes + update. */}
            {updateBannerVisible && (
              <button
                className="nav-btn"
                onClick={() => {
                  closeSidebar();
                  if (updateInfo) setShowUpdateModal(true);
                  else handleUpdateNow();
                }}
                title={effectiveLatestVersion && effectiveLatestVersion !== 'sw-ready' ? `v${effectiveLatestVersion} is available` : 'New update is ready'}
                style={{
                  background: 'var(--info-bg)',
                  borderColor: 'var(--info-border)',
                  color: 'var(--info-text)',
                  fontWeight: 600,
                  position: 'relative',
                }}
              >
                <Download size={18} />
                <span style={{ flex: 1, textAlign: 'left' }}>
                  {effectiveLatestVersion && effectiveLatestVersion !== 'sw-ready' ? `Update to v${effectiveLatestVersion}` : 'Update Ready'}
                </span>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: '#f59e0b', boxShadow: '0 0 0 3px rgba(245,158,11,0.25)',
                  flexShrink: 0,
                }} />
              </button>
            )}
            <button
              type="button"
              className="nav-btn"
              onClick={() => { closeSidebar(); setShowPalette(true); }}
              title="Search bills, clients, products, tabs & 15 Pro Functions (Ctrl+K)"
            >
              <Search size={18} /> Quick Search (Ctrl+K)
            </button>
            {typeof window !== 'undefined' && !window.matchMedia?.('(display-mode: standalone)')?.matches && (
              <button
                type="button"
                className="nav-btn"
                onClick={() => { closeSidebar(); openSettingsSection('section-offline-app'); }}
                title="Install 100% Offline App on Computer, Laptop or Mobile"
              >
                <Download size={18} /> Install Offline App
              </button>
            )}
            {/* v1.10.83 - in the order chosen in Settings → Features; switched-off
                ones are already left out of bottomIds. */}
            <a
              href={DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="nav-btn"
              onClick={() => closeSidebar()}
              title="Open Complete Step-by-Step User Guide & Documentation"
              style={{ textDecoration: 'none' }}
            >
              <BookOpen size={18} /> User Guide
            </a>
            {bottomIds.filter(id => !menuHidden.includes(id)).map(id => ({
              support: (
                <button key={id}
                  className={`nav-btn nav-btn-support${currentView === 'support' ? ' nav-btn-support-active' : ''}`}
                  onClick={() => { closeSidebar(); setCurrentView('support'); }}
                  title="Who makes this app, and how to help"
                >
                  <Heart size={18} /> Support &amp; About
                </button>
              ),
              settings: (
                <button key={id}
                  className={`nav-btn ${currentView === 'settings' ? 'nav-btn-active' : ''}`}
                  onClick={() => { closeSidebar(); setCurrentView('settings'); }}
                  title={dots.settings?.text}
                >
                  <Settings size={18} /> Settings
                  {/* v1.10.86 - the menu's red dot (was an amber one, for updates only). */}
                  <NavDot dot={dots.settings} />
                </button>
              ),
            })[id])}

            <div style={{ padding: '0.45rem 0.65rem 0.15rem', fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.35, opacity: 0.85 }}>
              <strong>Bharat GST Free Billing</strong> · Built for Bharat, <em>created by Abhishek Agrahari</em>.
            </div>

            {activeStaff?.name && (
              <button
                type="button"
                className="nav-btn"
                onClick={() => { closeSidebar(); lockNow(); }}
                title="Signed in staff profile — click to lock or switch staff user"
                style={{ fontSize: '0.78rem', opacity: 0.92 }}
              >
                <span>{STAFF_ROLES.find((r) => r.id === activeStaff.role)?.badge || '👤'}</span>
                <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeStaff.name} · {STAFF_ROLES.find((r) => r.id === activeStaff.role)?.label || activeStaff.role}
                </span>
              </button>
            )}

            <div
              className="sidebar-creator-credit"
              onClick={() => { closeSidebar(); setCurrentView('support'); }}
              title="About Bharat GST Free Billing — Created by Abhishek Agrahari"
              style={{
                padding: '0.45rem 0.65rem 0.1rem',
                fontSize: '0.68rem',
                color: 'var(--text-muted)',
                textAlign: 'center',
                cursor: 'pointer',
                letterSpacing: '0.01em',
              }}
            >
              Created by <strong style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Abhishek Agrahari</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', paddingBottom: '0.2rem', fontSize: '0.66rem', color: 'var(--text-muted)' }}>
              <a href={DOCS_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}>User Guide</a>
              <span aria-hidden="true">·</span>
              <a href="./privacy.html" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>Privacy</a>
              <span aria-hidden="true">·</span>
              <a href="./terms.html" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>Terms</a>
            </div>
          </div>
        </nav>
      </aside>

      {/* v1.10.86 - outside the sidebar, so on a phone it is not inside the slide-in menu. */}
      {showMenuEditor && (
        <MenuCustomise extras={menuExtras} onClose={() => setShowMenuEditor(false)}
          onOpenFeatures={() => { setShowMenuEditor(false); openSettingsSection('section-modules'); }} />
      )}
      <main
        id="main-content"
        className="main-content"
        onClick={(e) => {
          if ((mobileSidebarOpen || !sidebarCollapsed) && !e.target.closest('[data-sidebar-toggle]')) {
            closeSidebar();
          }
        }}
      >
        <header className="app-topbar" ref={barRef}>
          <div className="header-left-cluster">
            <button
              type="button"
              data-sidebar-toggle="1"
              onClick={(e) => { e.stopPropagation(); handleToggleSidebar(); }}
              className="topbar-btn header-icon-btn exec-hide-mobile"
              title={sidebarCollapsed ? 'Sidebar खोलें (Show Sidebar)' : 'Sidebar बंद करें (Full-Screen View)'}
              aria-label="Toggle Sidebar"
              aria-expanded={!sidebarCollapsed}
            >
              <Menu size={18} />
            </button>
            <div className="page-bar-title" ref={setBarTitleEl} />
            <span
              className={`exec-status-pill exec-hide-mobile ${browserOnline && !isOfflineMode() ? 'exec-status-online' : 'exec-status-offline'}`}
              title={browserOnline && !isOfflineMode() ? 'Online & Offline PWA Ready' : 'Working 100% Offline on this device'}
            >
              {browserOnline && !isOfflineMode() ? '● Online' : '● Offline'}
            </span>
            {isP2pSynced && (
              <span className="exec-status-pill exec-status-p2p exec-hide-mobile">
                📱 Synced
              </span>
            )}
          </div>

          <div className="header-right-cluster">
            {searchBox}
            <div className="page-bar-actions" ref={setBarActionsEl} />
            {/* Single "+ New Bill" CTA — shown only on screens that do NOT already render their own primary CTA in PageHeader */}
            {['reports', 'filing', 'incometax', 'settings', 'support', 'cashbook'].includes(currentView) && (
              <button
                type="button"
                onClick={handleNewInvoice}
                className="btn btn-primary btn-sm exec-hide-mobile"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap', fontWeight: 700 }}
                title="Create New Invoice / POS Bill (F2 or Ctrl+N)"
              >
                <Plus size={15} /> New Bill
              </button>
            )}
            <div className="topbar-global">{topActions}</div>
            <button
              type="button"
              onClick={() => openHelpDesk('HELP')}
              className="sos-topbar-btn exec-hide-mobile"
              title="SOS Help, Zero-Login Error Support, GST Dictionary & Review (Alt+S)"
              aria-label="SOS Help and Review"
            >
              <LifeBuoy size={14} />
              <span>SOS Help</span>
            </button>
          </div>
        </header>
        <FailoverStatusBanner />
        <SmartUpdateBanner
          visible={updateBannerVisible}
          latestVersion={effectiveLatestVersion}
          updating={updating}
          autoUpdateCountdown={autoUpdateCountdown}
          onUpdateNow={handleUpdateNow}
          onRemindLater={handleRemindUpdateLater}
          onOpenDetails={updateInfo ? () => setShowUpdateModal(true) : null}
        />
        <PageBarSlots.Provider value={barSlots}>
        {/* v1.10.83 - a screen that throws shows "ran into a problem" here
            instead of blanking the app; keyed by screen so the sidebar works
            and opening another screen starts clean. */}
        <ErrorBoundary key={currentView} onHome={() => setCurrentView('dashboard')}>
        {currentView !== 'new' && <StarBanner />}
        <Suspense fallback={<ViewLoading />}>
        {currentView === 'dashboard' && workspaceMode === 'SHOP' && (
          <OwnerHome
            activeProfile={profile}
            onNew={handleNewInvoice}
            onEdit={handleEditInvoice}
            onNavigate={setCurrentView}
            onOpenInvoiceList={() => {
              try { localStorage.setItem('bharatgst_ui_mode', 'PRO'); } catch { /* storage unavailable */ }
              setWorkspaceMode('PRO');
            }}
          />
        )}
        {currentView === 'dashboard' && workspaceMode !== 'SHOP' && (
          <Dashboard
            onNew={handleNewInvoice}
            onEdit={handleEditInvoice}
            onPrint={handlePrintInvoice}
            onDuplicate={handleDuplicateInvoice}
            onConvert={handleConvertToInvoice}
            onOpenProducts={() => setCurrentView('inventory')}
            onOpenPurchases={() => setCurrentView('purchases')}
            onOpenGstReturns={() => setCurrentView('filing')}
            onOpenConnectSync={() => setCurrentView('connect-sync')}
            onOpenAllNewFunctions={() => setCurrentView('newfeatures')}
            onOpenHubModule={openHubModule}
            onOpenSettings={() => {
              if (isStaffModeLocked()) {
                toast('Settings पर Staff Lock लगा है — अनलॉक करने के लिए Admin PIN डालें।', 'warning');
                openHelpDesk('TOOLS');
                return;
              }
              setCurrentView('settings');
            }}
            onOpenGuide={openDocs}
            onOpenSupport={() => setCurrentView('support')}
            onOpenHelpDesk={openHelpDesk}
            activeProfile={profile}
          />
        )}
        {/* The current route loads only its lazy view; other views stay unfetched. */}
        {currentView === 'new' && (
          <InvoiceGenerator
            key={editorKey}
            onBack={() => { setEditingBill(null); setCurrentView('dashboard'); }}
            profile={profile} editingBill={editingBill}
          />
        )}
        {currentView === 'clients' && (
          <ClientsView key={businessKey} onNew={handleNewInvoice} onNewFor={handleNewInvoiceFor} onRecordPayment={handleRecordPaymentFor} onEdit={handleEditInvoice} onDuplicate={handleDuplicateInvoice} onPrint={handlePrintInvoice} />
        )}
        {currentView === 'inventory' && (
          // v1.10.83 (#115) - remounted per business, like the screens below, so its production list follows the switch.
          <InventoryView key={businessKey} onOpenPurchases={() => setCurrentView('purchases')} />
        )}
        {/* v1.10.66 (#64 item 1) — `key={businessKey}` remounts these screens
            when the business changes. Each reads the business once when it
            opens, so a switch left the previous company's records on screen,
            and a record added straight after switching was saved under the OLD
            business. Remounting makes every one of them read it again. */}
        {currentView === 'expenses' && (
          <ExpenseTracker key={businessKey} />
        )}
        {currentView === 'purchases' && (
          <PurchaseBills key={businessKey} onOpenGstReturns={() => setCurrentView('filing')} />
        )}
        {currentView === 'recurring' && (
          <RecurringInvoices key={businessKey} onEdit={handleEditInvoice} />
        )}
        {currentView === 'receipts' && (
          <ReceiptVoucher key={businessKey} />
        )}
        {currentView === 'cashbook' && (
          <CashBook key={businessKey} onOpenView={setCurrentView} />
        )}
        {currentView === 'reports' && (
          <ReportsView key={businessKey} />
        )}
        {currentView === 'filing' && (
          <GSTReturns key={businessKey} onOpenPurchases={() => setCurrentView('purchases')} onOpenHubModule={openHubModule} />
        )}
        {currentView === 'incometax' && (
          <IncomeTax key={businessKey} />
        )}
        {currentView === 'gst-calculator' && (
          <GstCalculator key={businessKey} onBack={() => setCurrentView('dashboard')} />
        )}
        {(currentView === 'connect-sync' || currentView === 'p2psync') && (
          <ConnectAndSyncHub
            key={businessKey}
            activeProfile={profile}
            onOpenSettingsData={() => openSettingsSection('section-data')}
            onOpenAllNewFunctions={() => setCurrentView('newfeatures')}
            onP2pConnectionChange={setIsP2pSynced}
            onUseScaleWeight={(reading) => {
              let stored = false;
              try {
                sessionStorage.setItem('gst_pendingScaleWeight', JSON.stringify({ weightKg: Number(reading?.weightKg), raw: String(reading?.raw || '') }));
                stored = true;
              } catch { /* still open invoice entry if storage is blocked */ }
              if (!stored) toast('Could not pass the scale reading because browser session storage is unavailable. Opening a blank invoice instead.', 'error');
              handleNewInvoice();
            }}
          />
        )}
        {currentView === 'newfeatures' && (
          <AllNewFunctionsHubView
            key={businessKey}
            activeProfile={profile}
            initialFunctionId={hubInitialFn}
            onOpenHelpDesk={openHelpDesk}
            onOpenSettingsData={() => openSettingsSection('section-data')}
            onOpenDedicatedP2p={() => setCurrentView('connect-sync')}
          />
        )}
        {currentView === 'settings' && (
          <SettingsView onSaved={(p) => setProfile(p)} />
        )}
        {currentView === 'support' && (
          <SupportView />
        )}
        </Suspense>
        {/* App footer: Dashboard only, so it never takes space on working screens. */}
        {currentView === 'dashboard' && <AppFooter onOpenSupport={() => setCurrentView('support')} />}
        </ErrorBoundary>
        </PageBarSlots.Provider>
      </main>

      {/* Update modal — release notes + Export-backup-first nudge + Update Now */}
      {/* Complete Notification Center (Task 4) */}
      <NotificationCenter
        open={showNotifs}
        onClose={() => setShowNotifs(false)}
        cards={unifiedNotifs.cards}
        feed={notifFeed}
        prefs={notifPrefs}
        onPrefsChange={setNotifPrefs}
        onDismissKey={dismissSingleNotifKey}
        onSnoozeChanged={setSnoozedMap}
        onFeedChanged={setNotifFeed}
        onMarkAllRead={markAllNotifsRead}
        onNavigate={(view) => { setShowNotifs(false); setCurrentView(view); }}
        onOpenSettingsSection={(sec) => { setShowNotifs(false); openSettingsSection(sec); }}
      />

      {/* Quick search - Ctrl/Cmd+K or the search box (v1.10.86: components/QuickSearch.jsx). */}
      {showPalette && (
        <Suspense fallback={null}>
          <QuickSearch onClose={() => setShowPalette(false)}
            navItems={navItems} topIds={topIds} updateInfo={updateInfo}
            onNewInvoice={() => { closeSidebar(); handleNewInvoice(); }}
            onEditInvoice={(bill) => { closeSidebar(); handleEditInvoice(bill); }}
            onView={(view) => { closeSidebar(); setCurrentView(view); }}
            onViewTab={(view, tab) => { closeSidebar(); openViewTab(view, tab); }}
            onOpenHubModule={(fnId) => { closeSidebar(); openHubModule(fnId); }}
            onSettings={(sec) => { closeSidebar(); openSettingsSection(sec); }}
            onDarkMode={() => setDarkMode(d => !d)}
            onShortcuts={() => setShowShortcutsHelp(true)} onUpdate={() => setShowUpdateModal(true)}
            onOpenDocs={openDocs} onOpenHelpDesk={openHelpDesk} />
        </Suspense>
      )}

      {/* Keyboard-shortcuts help — Ctrl/Cmd+/. Single-pane reference. */}
      {showShortcutsHelp && (
        <div className="modal-overlay" onClick={() => setShowShortcutsHelp(false)}>
          <div className="modal-content" style={{ maxWidth: '480px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Keyboard Shortcuts <HelpButton title="Keyboard shortcuts" doc="shortcuts#keyboard" size={16} /></h3>
              <button className="icon-btn" onClick={() => setShowShortcutsHelp(false)} title="Close"><X size={18} /></button>
            </div>
            <table className="kv-list">
              <tbody>
                {/* v5.5.0 - includes F2 Express POS New Bill and Alt+S SOS Help & Review */}
                <tr><td><kbd>F2</kbd></td><td>New Bill / Express POS Counter (from anywhere)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>K</kbd></td><td>Search or jump to a page (the search box at the top)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>N</kbd></td><td>New invoice (when not typing in a box)</td></tr>
                <tr><td><kbd>Alt</kbd>&nbsp;+&nbsp;<kbd>S</kbd></td><td>Open SOS Help, Zero-Login Support, Dictionary &amp; Review</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>S</kbd></td><td>Save the invoice (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>P</kbd></td><td>Download the PDF (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Enter</kbd></td><td>Add an item row (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>D</kbd></td><td>Copy the last item row (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>F</kbd></td><td>Hide or show the preview (on New Invoice)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>Shift</kbd>&nbsp;+&nbsp;<kbd>L</kbd></td><td>Lock the app (when a PIN is set)</td></tr>
                <tr><td><kbd>Ctrl</kbd>&nbsp;+&nbsp;<kbd>/</kbd></td><td>Show or hide this list</td></tr>
                <tr><td><kbd>Esc</kbd></td><td>Close any open modal</td></tr>
              </tbody>
            </table>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.75rem', marginBottom: 0 }}>
              On macOS, use <kbd>⌘</kbd> instead of <kbd>Ctrl</kbd>.
            </p>
          </div>
        </div>
      )}

      {showUpdateModal && updateInfo && (
        <div className="modal-overlay" onClick={() => setShowUpdateModal(false)}>
          <div className="modal-content" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <div>
                <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
                  Update available — v{updateInfo.latest} <HelpButton title="Updating the app" doc="update#update-window" size={16} />
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                  You're on v{updateInfo.current}
                  {updateInfo.releasePublishedAt && ` · released ${new Date(updateInfo.releasePublishedAt).toLocaleDateString()}`}
                </p>
              </div>
              <button className="icon-btn" onClick={() => setShowUpdateModal(false)} title="Close"><X size={18} /></button>
            </div>

            {/* Data-safety reassurance — explicit, prominent. Same .notice-info style
                as the Data Management privacy card so users learn one visual pattern. */}
            <div className="notice notice-info" style={{ marginBottom: '0.85rem' }}>
              <span className="notice-icon">🔒</span>
              <div>
                <strong>Your data is safe.</strong> Updates only refresh the app code and dependencies — your <code>data/</code> folder (invoices, clients, products, settings) and <code>Saved Invoices/</code> PDF archive are <strong>never touched</strong>. The updater downloads this release from GitHub, backs up your data, puts the new version in place and restarts the app.
              </div>
            </div>

            {/* Release notes */}
            {/* v1.10.87 - the main points only, as plain text (the release page
                was shown whole, with its ## and ** marks); the full notes are a
                click away on GitHub. */}
            <div className="surface-card" style={{ maxHeight: '320px', overflowY: 'auto', fontSize: '0.82rem', lineHeight: 1.55, marginBottom: '0.85rem' }}>
              {releaseNoteTitles(updateInfo.releaseNotes).length > 0 ? (
                <>
                  <strong style={{ display: 'block', marginBottom: '0.35rem' }}>What&apos;s new in v{updateInfo.latest}</strong>
                  <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                    {releaseNoteTitles(updateInfo.releaseNotes).map((t) => <li key={t} style={{ marginBottom: '0.2rem' }}>{t}</li>)}
                  </ul>
                  <a href={updateInfo.releaseUrl || 'https://github.com/abhishekagrahari307-max/Bharat-ai-Voice/releases/latest'} target="_blank" rel="noopener noreferrer"
                    style={{ display: 'inline-block', marginTop: '0.5rem', color: 'var(--primary)' }}>Read the full notes on GitHub</a>
                </>
              ) : updateInfo.releaseNotes ? <div style={{ whiteSpace: 'pre-wrap' }}>{updateInfo.releaseNotes}</div> : (
                <span style={{ color: 'var(--text-muted)' }}>
                  No release notes available — see the full changelog at{' '}
                  <a href={updateInfo.releaseUrl || 'https://github.com/abhishekagrahari307-max/Bharat-ai-Voice/releases'} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>GitHub Releases</a>.
                </span>
              )}
            </div>

            {/* Suggested pre-update step: export a backup */}
            <div className="notice notice-warn" style={{ marginBottom: '1rem' }}>
              <span className="notice-icon">💡</span>
              <div>
                <strong>Recommended:</strong> export a backup before updating, just in case. <button type="button" className="btn-link" onClick={() => { setShowUpdateModal(false); openSettingsSection('section-data'); }} style={{ background: 'none', border: 0, color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', padding: 0 }}>Open Settings → Data &amp; Backups</button> and click <em>Export Backup…</em>.
              </div>
            </div>

            <div className="flex gap-2 justify-end" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={dismissUpdate}>
                Skip this version
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => handleRemindUpdateLater()}>
                Remind me later
              </button>
              {updateInfo.releaseUrl && (
                <a href={updateInfo.releaseUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
                  View on GitHub
                </a>
              )}
              {/* The .deb, AppImage, Docker and Mac app copies update by installing the new package (server.js updateHint). */}
              {updateInfo.downloadUrl && (
                <a href={updateInfo.downloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                  <Download size={16} /> Download the new Mac app
                </a>
              )}
              {!updateInfo.updateHint && (
                <button type="button" className="btn btn-primary" disabled={updating} onClick={handleUpdateNow}>
                  <Download size={16} /> {updating ? 'Updating…' : 'Update Now'}
                </button>
              )}
            </div>
            {!notifyAsked && canAskToNotify() && (
              <p style={{ fontSize: '0.78rem', marginTop: '0.6rem', marginBottom: 0 }}>
                <button type="button" className="btn-link" onClick={() => { setNotifyAsked(true); askToNotify(updateInfo.latest); }}
                  style={{ background: 'none', border: 0, color: 'var(--primary)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit', padding: 0 }}>
                  Tell me with a Windows notification when the next update comes out
                </button>
              </p>
            )}
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.6rem', marginBottom: 0 }}>
              {updateInfo.updateHint || <><em>Update Now</em> backs up your data, then fetches the newest release. It takes about a minute — leave this window open; the app opens again on the new version by itself.</>}
            </p>
          </div>
        </div>
      )}

      <MobileBottomBar
        currentView={currentView}
        onNavigate={(view) => {
          closeSidebar();
          setEditingBill(null);
          setCurrentView(view);
        }}
        onNewInvoice={() => {
          closeSidebar();
          handleNewInvoice();
        }}
        onOpenSearch={() => {
          closeSidebar();
          setShowPalette(true);
        }}
        onOpenMenu={() => setNavOpen((v) => !v)}
        hasInventory={isModuleEnabled('inventory', enabledModules)}
        anyDot={anyDot}
      />

      <SosHelpReviewButton onOpenHelpDesk={openHelpDesk} />
      <OperationProgressBar onReportError={(job) => openHelpDesk('ERROR', job)} />
      {helpDeskState.open && (
        <HelpDeskAndReviewModal
          appVersion={`v${APP_VERSION}`}
          initialTab={helpDeskState.tab}
          prefilledErrorJob={helpDeskState.job}
          onOpenGuide={(doc) => window.open(doc ? docsLink(doc) : DOCS_URL, '_blank', 'noopener,noreferrer')}
          onNavigateRag={(hit) => {
            setHelpDeskState({ open: false, tab: 'HELP', job: null });
            if (hit.view === 'settings') openSettingsSection(hit.section || 'section-updates');
            else if (hit.hubFn) { setCurrentView('newfeatures'); openHubModule(hit.hubFn); }
            else if (hit.tab) openViewTab(hit.view, hit.tab);
            else if (hit.view) setCurrentView(hit.view);
          }}
          onOpenShortcuts={() => {
            setHelpDeskState({ open: false, tab: 'HELP', job: null });
            setShowShortcutsHelp(true);
          }}
          onDataSeeded={() => {
            window.dispatchEvent(new Event(DATA_SAVED_EVENT));
          }}
          onClose={() => setHelpDeskState({ open: false, tab: 'HELP', job: null })}
        />
      )}
      <InteractiveSpotlightTour />
      <ToastContainer />
      <ConfirmModalContainer />
      <UpdateOverlay />
    </div>
  );
}

export default App;
