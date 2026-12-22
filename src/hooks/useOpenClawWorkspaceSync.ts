import { Dispatch, MutableRefObject, SetStateAction, useEffect } from 'react';
import { loadWorkspaceStoreFromServer } from '../lib/workspaceApi';
import { isOpenClawActive } from '../lib/openclaw/connection';
import { WorkspaceStore } from '../types';

const SYNC_INTERVAL_MS = 5000;

export function useOpenClawWorkspaceSync(
  store: WorkspaceStore,
  setStore: Dispatch<SetStateAction<WorkspaceStore>>,
  storeRef: MutableRefObject<WorkspaceStore>,
  pauseSyncRef: MutableRefObject<boolean>,
) {
  useEffect(() => {
    if (!isOpenClawActive(store.openClawConnection)) {
      return;
    }

    const sync = () => {
      if (pauseSyncRef.current) {
        return;
      }

      loadWorkspaceStoreFromServer()
        .then((serverStore) => {
          if (pauseSyncRef.current) {
            return;
          }
          storeRef.current = serverStore;
          setStore(serverStore);
        })
        .catch(() => undefined);
    };

    const id = window.setInterval(sync, SYNC_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [store.openClawConnection.mode, setStore, storeRef, pauseSyncRef]);
}
