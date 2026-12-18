"use client";

import { useEffect } from "react";

/** Registers the pass-through service worker (needed for "install app"). */
export default function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
