'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';

import AccountButton from '@/components/account/AccountButton';
import AccountDialog from '@/components/account/AccountDialog';
import { useT } from '@/i18n/client';

const DirtyContext = createContext(null);

/** A form of the page reports whether it has unsaved changes. */
export function useReportDirty(key, dirty) {
  const context = useContext(DirtyContext);
  const report = context?.report;
  useEffect(() => {
    report?.(key, dirty);
    return () => report?.(key, false);
  }, [report, key, dirty]);
}

/** Runs `action` at once, or after « Вийти » when something is unsaved. */
export function useConfirmLeave() {
  return useContext(DirtyContext)?.confirmLeave ?? ((action) => action());
}

const isPlainClick = (event) =>
  event.button === 0 &&
  !event.defaultPrevented &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/**
 * « Незбережені зміни » (Figma 933:3102 / 933:3499). While a form of the
 * page has unsaved changes:
 * - a click on a link of the site (header, tabs, footer…) opens the dialog;
 * - the browser's Back button opens it too (a guard entry of the same URL
 *   is kept on top of the history);
 * - closing or reloading the tab gets the browser's own warning (a page
 *   cannot show its own dialog there).
 * « Вийти » leaves without saving; « Продовжити редагування » stays.
 */
export default function UnsavedChanges({ children }) {
  const t = useT();
  const router = useRouter();
  const [dirtyKeys, setDirtyKeys] = useState(() => new Set());
  const [leave, setLeave] = useState(null); // the action « Вийти » runs
  const dirty = dirtyKeys.size > 0;
  const guardRef = useRef(false); // the guard history entry is on top
  const leavingRef = useRef(false);

  const report = useCallback((key, isDirty) => {
    setDirtyKeys((keys) => {
      if (keys.has(key) === isDirty) return keys;
      const next = new Set(keys);
      if (isDirty) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const confirmLeave = useCallback(
    (action) => {
      if (!dirty) {
        action();
        return;
      }
      setLeave(() => action);
    },
    [dirty]
  );

  // Links of the site.
  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = (event) => {
      if (!isPlainClick(event)) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download'))
        return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      )
        return; // an anchor of this page
      event.preventDefault();
      event.stopPropagation();
      setLeave(
        () => () => router.push(`${url.pathname}${url.search}${url.hash}`)
      );
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [dirty, router]);

  // Back button: a guard entry (same URL and router state) stays on top.
  useEffect(() => {
    if (dirty && !guardRef.current) {
      window.history.pushState(
        { ...window.history.state, profileGuard: true },
        '',
        window.location.href
      );
      guardRef.current = true;
    }
    if (!dirty && guardRef.current && !leavingRef.current) {
      guardRef.current = false;
      if (window.history.state?.profileGuard) window.history.back();
    }
  }, [dirty]);

  useEffect(() => {
    const onPopState = () => {
      if (!guardRef.current || leavingRef.current) return;
      // Back left the guard entry: we are on the page's own entry.
      guardRef.current = false;
      setLeave(() => () => window.history.back());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Closing or reloading the tab.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const stay = () => {
    setLeave(null);
    // Back was pressed: put the guard entry back.
    if (dirty && !guardRef.current) {
      window.history.pushState(
        { ...window.history.state, profileGuard: true },
        '',
        window.location.href
      );
      guardRef.current = true;
    }
  };

  const go = () => {
    const action = leave;
    setLeave(null);
    leavingRef.current = true;
    const run = () => {
      action?.();
      // The page may stay (sign-out): let the guard work again.
      setTimeout(() => {
        leavingRef.current = false;
      }, 0);
    };
    if (guardRef.current && window.history.state?.profileGuard) {
      // Drop the guard entry first, then leave.
      guardRef.current = false;
      window.addEventListener('popstate', run, { once: true });
      window.history.back();
    } else {
      run();
    }
  };

  const value = useMemo(
    () => ({ report, confirmLeave }),
    [report, confirmLeave]
  );

  return (
    <DirtyContext.Provider value={value}>
      {children}
      <AccountDialog
        open={leave !== null}
        title={t('Modifications non enregistrées')}
        onClose={stay}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <AccountButton
              variant="outline"
              wide={false}
              className="px-6"
              onClick={go}
            >
              {t('Quitter')}
            </AccountButton>
            <AccountButton
              wide={false}
              className="min-w-0 flex-1 px-4"
              onClick={stay}
              autoFocus
            >
              {t('Continuer la modification')}
            </AccountButton>
          </div>
        }
      >
        <p>
          {t(
            'Vous avez modifié votre profil sans l’enregistrer. Si vous quittez maintenant, les modifications seront perdues.'
          )}
        </p>
      </AccountDialog>
    </DirtyContext.Provider>
  );
}
