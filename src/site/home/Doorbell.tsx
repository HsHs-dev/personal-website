import { preload } from '../sound';
import type { useDoorbell } from './useDoorbell';

/** The doorbell's plate, beside my name (useDoorbell.ts has what it does). */
export function Doorbell({ of: { bell, says, ringing, ring } }: { of: ReturnType<typeof useDoorbell> }) {
  if (!bell.shown) return null;
  return (
    <span className="doorbell">
      <button type="button" className="home-plaque" data-press="none" title={says ? 'Ring it again' : undefined} onPointerEnter={() => preload('bell')} onClick={() => void ring()}>
        <span className="doorbell-push" aria-hidden="true" />
        <span className="doorbell-says" dir="auto">{says ?? bell.words}</span>
      </button>
      {/* Heard, by whoever cannot see the plate change. */}
      <span className="visually-hidden" role="status">{ringing > 0 && says}</span>
      {ringing > 0 && <span key={ringing} className="doorbell-waves" aria-hidden="true"><i /><i /></span>}
    </span>
  );
}
