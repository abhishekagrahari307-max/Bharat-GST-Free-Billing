import { useState, useEffect } from 'react';
import { isModuleEnabled } from '../utils';
import { featureChanges, invoiceDefaultsForType, printStyleForType } from '../utils/businessTypes';
import { getPrintSettings, savePrintSettings, PRINT_SETTINGS_EVENT } from '../utils/printSettings';
import { normalOrder } from '../utils/menuGroups';
import { getEnabledModules, setEnabledModules, getBusinessType, setBusinessType, getMenuOrder, setMenuOrder, onMenuChanged, setMenuClosed, setMenuHidden, patchInvoiceDefaults, getPriceLevelNames, setPriceLevelNames, applyTypeTerms } from '../store';
import { levelNameProblem } from '../utils/listCsv';
import { toast } from './toastApi';

const readSaved = () => ({ modules: getEnabledModules(), type: getBusinessType(), order: getMenuOrder(), levels: getPriceLevelNames() });
// v1.10.86 - groups included (utils/menuGroups.js).
export const orderKey = (order) => normalOrder(order).join();

// Draft + saved copy for both tabs. SettingsView adds `unsaved` to its bar
// and calls save() / discard() from "Save all changes" / "Discard".
export function useFeatureDraft() {
  const [saved, setSaved] = useState(readSaved);
  const [draft, setDraft] = useState(saved);
  const changes = featureChanges(saved.modules, draft.modules);
  const typeChanged = draft.type !== saved.type;
  const levelsChanged = draft.levels.join('|') !== saved.levels.join('|');
  const featuresChanged = changes.turnOn.length > 0 || changes.turnOff.length > 0 || orderKey(draft.order) !== orderKey(saved.order) || levelsChanged;
  const unsaved = [typeChanged && 'Business type', featuresChanged && 'Features'].filter(Boolean);
  const save = () => {
    // v1.10.85 - a level name that would clash in the Products CSV is refused.
    const levelProblem = isModuleEnabled('priceLevels', draft.modules) ? levelNameProblem(draft.levels) : '';
    if (featuresChanged && levelProblem) { toast(`Features not saved. ${levelProblem}`, 'error'); return; }
    if (featuresChanged) {
      setEnabledModules(draft.modules); setMenuOrder(draft.order); setPriceLevelNames(draft.levels);
      // v1.10.86 - Reset menu also opens every group and shows every item.
      if (!draft.order.length && orderKey(saved.order) !== orderKey([])) { setMenuClosed([]); setMenuHidden([]); }
    }
    if (typeChanged && draft.type) {
      setBusinessType(draft.type);
      patchInvoiceDefaults(invoiceDefaultsForType(draft.type));
      // v1.10.86 - one Business type picker: it also sets the print style
      // (Print & PDF shows which) and rewords the starting Standard Terms.
      savePrintSettings(printStyleForType(getPrintSettings(), draft.type));
      window.dispatchEvent(new Event(PRINT_SETTINGS_EVENT));
      applyTypeTerms(draft.type).catch(() => {});
    }
    setSaved(draft);
    toast('Features saved. The menu now shows your choices.', 'success');
  };
  const discard = () => setDraft(saved);
  // v1.10.86 - the menu can now be arranged in Customise menu; this list follows
  // it straight away, unless the order here has unsaved changes of its own.
  useEffect(() => onMenuChanged(() => {
    const order = getMenuOrder();
    if (orderKey(order) === orderKey(saved.order)) return;
    if (orderKey(draft.order) === orderKey(saved.order)) setDraft(d => ({ ...d, order }));
    setSaved(sv => ({ ...sv, order }));
  }), [saved.order, draft.order]);
  return { draft, setDraft, saved, changes, unsaved, save, discard };
}

