import { toast } from 'sonner';

/**
 * Tells the user why a request is slow when the API is waking up.
 *
 * The API runs on Azure Container Apps and scales to zero after ~5 idle
 * minutes; the first request after that waits ~25 s for a replica to start
 * (docs/adr/0002-scale-the-api-to-zero.md). Without a word, that looks like
 * a broken app.
 *
 * A toast appears only when a request has been open for WAKE_AFTER_MS AND the
 * API has not answered anything for WARM_FOR_MS — so a warm API (~0.1 s) never
 * flashes it, and a slow upload on a warm API is not mistaken for a cold start.
 */
const WAKE_AFTER_MS = 2_000;
const WARM_FOR_MS = 4 * 60_000;
const TOAST_ID = 'server-wake';

let inFlight = 0;
let lastResponseAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let shown = false;

const isProbablyAsleep = () => Date.now() - lastResponseAt > WARM_FOR_MS;

export function requestStarted() {
  inFlight += 1;

  if (timer || shown || !isProbablyAsleep()) return;

  timer = setTimeout(() => {
    timer = null;
    if (inFlight === 0 || !isProbablyAsleep()) return;

    shown = true;
    toast.loading('Waking up the server…', {
      id: TOAST_ID,
      description:
        'The API sleeps when nobody is using it. The first request can take up to 30 seconds.',
      duration: Infinity,
    });
  }, WAKE_AFTER_MS);
}

/** Call for every settled request; `answered` is true when the API responded at all. */
export function requestSettled(answered: boolean) {
  inFlight = Math.max(0, inFlight - 1);
  if (answered) lastResponseAt = Date.now();

  if (inFlight > 0 && !answered) return;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (shown) {
    shown = false;
    toast.dismiss(TOAST_ID);
  }
}
