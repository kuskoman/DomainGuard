import { onUnmounted } from "vue";

const INTERVAL = 2000;
const MAX_ATTEMPTS = 15;

/** Domains and certificates are checked in the background, so pages have to ask for results. */
export const usePolling = (fetchData: () => Promise<void>, isFinished: () => boolean) => {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const stop = () => clearTimeout(timeout);

  const start = (attemptsLeft = MAX_ATTEMPTS) => {
    stop();
    if (attemptsLeft === 0 || isFinished()) return;

    timeout = setTimeout(async () => {
      await fetchData();
      start(attemptsLeft - 1);
    }, INTERVAL);
  };

  onUnmounted(stop);

  return { start, stop };
};
