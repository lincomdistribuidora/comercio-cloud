import { useSyncExternalStore } from "react";

const subscribers = new Set();
let currentTime = Date.now();
let timer = null;

function notifyClock() {
  currentTime = Date.now();
  for (const subscriber of subscribers) subscriber();
}

function subscribe(subscriber) {
  subscribers.add(subscriber);
  if (!timer) timer = window.setInterval(notifyClock, 5000);
  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0 && timer) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  return currentTime;
}

export function useClock() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
