import { onUnmounted, ref } from "vue";

const INTERVAL = 2000;
const MAX_ATTEMPTS = 15;

/** Domains and certificates are checked in the background, so pages have to ask for results. */
export const usePolling = (fetchData: () => Promise<void>, isFinished: () => boolean) => {
  const isPolling = ref(false);
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    clearTimeout(timeout);
    isPolling.value = false;
  };

  const start = (attemptsLeft = MAX_ATTEMPTS) => {
    stop();
    if (attemptsLeft === 0 || isFinished()) return;

    isPolling.value = true;
    timeout = setTimeout(async () => {
      await fetchData();
      start(attemptsLeft - 1);
    }, INTERVAL);
  };

  onUnmounted(stop);

  return { isPolling, start, stop };
};
