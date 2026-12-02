import { useSyncExternalStore } from 'react';
import { browserVoiceCatalog } from './welcomeSound';

/**
 * Reactive browser SpeechSynthesis voice list (kept live as `voiceschanged` fires).
 * Safe during SSR / headless tests where `speechSynthesis` is absent.
 */
export function useBrowserVoices() {
  return useSyncExternalStore(
    browserVoiceCatalog.subscribe,
    browserVoiceCatalog.getSnapshot,
    browserVoiceCatalog.getServerSnapshot
  );
}
