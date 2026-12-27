"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { decideStore, findStoreHere, type Choice, type Fix, type PlacedStore } from "./storeHere";
import { useLocalStoreIds } from "./useLocalStoreIds";

/** Coming back to the app looks again, but not more often than this. */
const LOOK_AGAIN_MS = 60_000;
/** A store picked while the phone was still looking outranks what it finds. */
const JUST_CHOSEN_MS = 10 * 60_000;

/**
 * The store the shopper is in. The phone's location settles it while they're
 * already scanning, so nothing has to wait for it when they save.
 *
 * @param active   False while the location shouldn't be asked for.
 * @param holding  A price is on screen. The store under it doesn't change by itself.
 */
export function useShoppingStore(stores: PlacedStore[] | undefined, { active, holding }: { active: boolean; holding: boolean }) {
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const [fix, setFix] = useState<Fix | null>(null);
  const [looking, setLooking] = useState(true);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [seen, setSeen] = useState<{ storeId: string; at: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const lookedAtRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    const look = () => {
      if (document.visibilityState !== "visible" || Date.now() - lookedAtRef.current < LOOK_AGAIN_MS) return;
      lookedAtRef.current = Date.now();
      setNow(Date.now());
      if (!navigator.geolocation) return setLooking(false);
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          setFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
          setLooking(false);
        },
        () => {
          setFix(null);
          setLooking(false);
        },
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: LOOK_AGAIN_MS },
      );
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [active]);

  const here = fix && stores ? findStoreHere(fix, stores) : null;
  const at = here?.status === "at" ? here.storeId : null;
  const last = stores?.some((s) => s.id === currentStoreId) ? currentStoreId : null;
  const found = decideStore({ choice, here, seen, last, now });

  useEffect(() => {
    if (!at) return;
    setSeen({ storeId: at, at: Date.now() });
    setChoice((c) => (c && c.storeId !== at && c.over !== at && Date.now() - c.at < JUST_CHOSEN_MS ? { ...c, over: at } : c));
  }, [at, fix]);

  const [answer, setAnswer] = useState(found);
  useEffect(() => {
    setAnswer((held) => (holding && held.sure ? held : { storeId: found.storeId, sure: found.sure }));
  }, [holding, found.storeId, found.sure]);

  const choose = useCallback(
    (storeId: string) => {
      setChoice({ storeId, at: Date.now(), over: at && at !== storeId ? at : undefined });
      setNow(Date.now());
      setAnswer({ storeId, sure: true });
      setCurrent(storeId);
    },
    [at, setCurrent],
  );

  return {
    /** Where prices go. Null until it's settled. */
    storeId: answer.sure ? answer.storeId : null,
    /** Worth asking about, when it isn't. */
    guessId: answer.sure ? null : answer.storeId,
    looking: looking && !answer.sure,
    choose,
    /** Kept for next time. */
    remember: setCurrent,
    lastId: last,
  };
}
