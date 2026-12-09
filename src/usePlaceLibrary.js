import { useCallback, useEffect, useRef, useState } from 'react';
import { reconcilePlaces, samePlaces, syncPlaces } from './lib/placeSync.js';
import { remotePlaces, supabase } from './lib/supabase.js';

const SYNC_PREFIX = 'matjip.account.';
const cacheKey = owner => owner ? SYNC_PREFIX + owner : 'places';

function readLibrary(owner) {
  const raw = localStorage.getItem(cacheKey(owner));
  if (owner) return JSON.parse(raw) || { places: [], base: [], copiedDevice: false };
  return { places: JSON.parse(raw) || [] };
}

function writeLibrary(owner, library) {
  localStorage.setItem(cacheKey(owner), JSON.stringify(owner ? library : library.places));
}

export default function usePlaceLibrary() {
  const [account, setAccount] = useState(null);
  const [ready, setReady] = useState(!supabase);
  const [library, setLibrary] = useState(() => readLibrary(null));
  const [status, setStatus] = useState('idle');
  const ownerRef = useRef(null);
  const syncing = useRef(new Set());

  const setPlaces = useCallback((update, expectedOwner) => {
    const owner = ownerRef.current;
    if (expectedOwner !== undefined && expectedOwner !== owner) return false;
    const current = readLibrary(owner);
    const nextPlaces = update(current.places);
    if (nextPlaces === current.places) return true;
    const next = { ...current, places: nextPlaces };
    writeLibrary(owner, next);
    setLibrary(next);
    if (owner && !samePlaces(nextPlaces, current.base)) {
      setStatus(previous => previous === 'syncing' ? previous : 'pending');
    }
    return true;
  }, []);

  const syncNow = useCallback(async () => {
    const owner = ownerRef.current;
    if (!owner || syncing.current.has(owner)) return;
    if (!navigator.onLine) {
      setStatus('offline');
      return;
    }

    syncing.current.add(owner);
    setStatus('syncing');
    try {
      const initial = readLibrary(owner);
      const cloud = await syncPlaces(remotePlaces, owner, initial.base, initial.places);
      const current = readLibrary(owner);
      const places = reconcilePlaces(initial.places, current.places, cloud);
      const next = { ...current, base: cloud, places };
      writeLibrary(owner, next);
      if (ownerRef.current === owner) {
        setLibrary(next);
        setStatus(samePlaces(places, cloud) ? 'synced' : 'pending');
      }
    } catch {
      if (ownerRef.current === owner) setStatus(navigator.onLine ? 'error' : 'offline');
    } finally {
      syncing.current.delete(owner);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      const owner = user?.id || null;
      if (ownerRef.current !== owner) {
        ownerRef.current = owner;
        setLibrary(readLibrary(owner));
        setStatus(owner ? 'pending' : 'idle');
      }
      setAccount(user);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function refreshCache(event) {
      const owner = ownerRef.current;
      if (event.key !== cacheKey(owner) && event.key !== 'places') return;
      const current = readLibrary(owner);
      setLibrary(current);
      if (owner && !samePlaces(current.places, current.base)) {
        setStatus(previous => previous === 'syncing' ? previous : 'pending');
      }
    }
    window.addEventListener('storage', refreshCache);
    return () => window.removeEventListener('storage', refreshCache);
  }, []);

  const owner = account?.id;
  const pending = status === 'pending';
  useEffect(() => {
    if (!owner || !pending) return;
    const timer = setTimeout(syncNow, 350);
    return () => clearTimeout(timer);
  }, [owner, pending, syncNow]);

  useEffect(() => {
    if (!owner) return;
    function offline() { setStatus('offline'); }
    function visible() {
      if (document.visibilityState === 'visible') syncNow();
    }
    const interval = setInterval(visible, 15_000);
    window.addEventListener('online', syncNow);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', syncNow);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [owner, syncNow]);

  function copyDevicePlaces() {
    if (!owner || ownerRef.current !== owner) return;
    const current = readLibrary(owner);
    if (current.copiedDevice) return;
    const places = reconcilePlaces([], readLibrary(null).places, current.places);
    const next = { ...current, places, copiedDevice: true };
    writeLibrary(owner, next);
    setLibrary(next);
    setStatus(previous => previous === 'syncing' ? previous : 'pending');
  }

  return {
    places: library.places, setPlaces, account, ready, status, syncNow, copyDevicePlaces,
    deviceCount: account && !library.copiedDevice ? readLibrary(null).places.length : 0
  };
}
