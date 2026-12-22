// Cloudflare's "are you a person" check, for the guest book and the letterbox. Loaded only when needed.
declare global { interface Window { turnstile?: { render: (el: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void; reset: (id: string) => void } } }
let script: Promise<void> | null = null;
export const loadTurnstile = () => (script ??= new Promise<void>((resolve, reject) => {
  const tag = document.createElement('script');
  tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  tag.async = true;
  tag.onload = () => resolve();
  tag.onerror = () => { script = null; reject(new Error('Could not load the check')); };
  document.head.append(tag);
}));
