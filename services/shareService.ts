export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export interface PlatformShareLink {
  id: 'whatsapp' | 'x' | 'telegram' | 'linkedin' | 'facebook' | 'email';
  label: string;
  href: string;
  bgClass: string;
}

export async function copyToClipboardReliable(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }
  } catch {
    // ignore
  }
  return false;
}

export async function tryNativeShare(payload: SharePayload): Promise<'shared' | 'aborted' | 'unavailable'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unavailable';
  }
  try {
    if (navigator.canShare && !navigator.canShare(payload)) {
      return 'unavailable';
    }
    await navigator.share(payload);
    return 'shared';
  } catch (err: any) {
    if (err?.name === 'AbortError') return 'aborted';
    return 'unavailable';
  }
}

export function buildPlatformShareLinks(payload: SharePayload): PlatformShareLink[] {
  const fullMessage = `${payload.text} ${payload.url}`.trim();
  return [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://api.whatsapp.com/send?text=${encodeURIComponent(fullMessage)}`,
      bgClass: 'bg-emerald-600 hover:bg-emerald-700 text-white'
    },
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(payload.text)}&url=${encodeURIComponent(payload.url)}`,
      bgClass: 'bg-slate-900 hover:bg-slate-800 text-white'
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodeURIComponent(payload.url)}&text=${encodeURIComponent(payload.text)}`,
      bgClass: 'bg-sky-500 hover:bg-sky-600 text-white'
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(payload.url)}`,
      bgClass: 'bg-blue-700 hover:bg-blue-800 text-white'
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(payload.url)}`,
      bgClass: 'bg-indigo-600 hover:bg-indigo-700 text-white'
    },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodeURIComponent(fullMessage)}`,
      bgClass: 'bg-slate-700 hover:bg-slate-800 text-white'
    }
  ];
}

export function getSafeWorkerAvatarUrl(name: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Saarthi Pro')}&background=1e3a8a&color=ffffff&size=256&bold=true`;
}
