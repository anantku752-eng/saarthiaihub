import { useEffect, useRef } from 'react';
import { getAppTranslations, getBuiltInPhraseDictionary, getLanguageConfig } from './localizationService';

const CACHE_PREFIX = 'saarthi_tr_cache_v1:';
const memoryCache = new Map<string, Record<string, string>>();
const originalTextNodes = new WeakMap<Text, string>();
const appliedTextNodes = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const appliedAttrMap = new WeakMap<Element, Record<string, string>>();

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'TEXTAREA',
  'SVG',
  'PATH',
  'TITLE'
]);

const TRANSLATABLE_ATTRS = ['placeholder', 'aria-label', 'title'] as const;

function loadLangCache(lang: string): Record<string, string> {
  const existing = memoryCache.get(lang);
  if (existing) return existing;
  let parsed: Record<string, string> = {};
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${lang}`);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') parsed = obj;
    }
  } catch {
    // ignore storage errors
  }
  memoryCache.set(lang, parsed);
  return parsed;
}

function saveLangCache(lang: string, cache: Record<string, string>) {
  memoryCache.set(lang, cache);
  try {
    const entries = Object.entries(cache);
    const trimmed =
      entries.length > 2500 ? Object.fromEntries(entries.slice(entries.length - 2500)) : cache;
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
}

function isSkippableElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (
      cur.getAttribute('data-no-translate') === 'true' ||
      cur.getAttribute('data-i18n-dict') === 'true' ||
      cur.classList?.contains('notranslate') ||
      cur.getAttribute('translate') === 'no'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function shouldTranslateString(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length < 2) return false;
  if (s.length > 360) return false;
  // Pure numbers, prices, timestamps, phone numbers, coordinates, single symbols
  if (/^[₹$€£+\-0-9.,:%/\\|•·★☆\s()[\]{}]+$/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return false;
  if (/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(s)) return false;
  // Must contain at least one letter in any Unicode script
  if (!/\p{L}/u.test(s)) return false;
  return true;
}

function applyTranslationWithWhitespace(original: string, translatedCore: string): string {
  const lead = original.match(/^\s*/)?.[0] || '';
  const trail = original.match(/\s*$/)?.[0] || '';
  return `${lead}${translatedCore}${trail}`;
}

export function useFullPageTranslation(currentLanguage: string) {
  const pendingQueueRef = useRef<Set<string>>(new Set());
  const inFlightSetRef = useRef<Set<string>>(new Set());
  const failedSetRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<number | null>(null);
  const activeLangRef = useRef<string>(currentLanguage);
  const applyingRef = useRef<boolean>(false);

  useEffect(() => {
    activeLangRef.current = currentLanguage;
    pendingQueueRef.current.clear();
    inFlightSetRef.current.clear();
    failedSetRef.current.clear();
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    const cfg = getLanguageConfig(currentLanguage);
    document.documentElement.lang = cfg.bcp47;
    document.documentElement.dir = cfg.rtl ? 'rtl' : 'ltr';

    const targetLang = cfg.id;
    const isDefaultEnglish = targetLang === 'English';
    const builtInDict = isDefaultEnglish ? {} : getBuiltInPhraseDictionary(targetLang);
    const alreadyLocalizedSet = new Set<string>(
      isDefaultEnglish
        ? []
        : (Object.values(getAppTranslations(targetLang)) as string[]).map((v) => v.trim()).filter(Boolean)
    );
    const baseEnglishValues = new Set<string>(
      (Object.values(getAppTranslations('English')) as string[]).map((v) => v.trim())
    );
    // Keep English fallback strings translatable if target language shares the same English string
    for (const enStr of baseEnglishValues) {
      if (!Object.values(builtInDict).includes(enStr)) {
        alreadyLocalizedSet.delete(enStr);
      }
    }

    const scanAndApply = () => {
      if (applyingRef.current || !document.body) return;
      applyingRef.current = true;

      try {
        const cache = isDefaultEnglish ? {} : loadLangCache(targetLang);

        // 1. Walk Text Nodes
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          const textNode = node as Text;
          const parent = textNode.parentElement;
          if (parent && !isSkippableElement(parent)) {
            const currentVal = textNode.nodeValue || '';
            let orig = originalTextNodes.get(textNode);
            const lastApplied = appliedTextNodes.get(textNode);

            if (orig === undefined) {
              orig = currentVal;
              originalTextNodes.set(textNode, orig);
            } else if (currentVal !== orig && currentVal !== lastApplied) {
              // React updated this Text node dynamically (e.g. live prices, counters, statuses)
              orig = currentVal;
              originalTextNodes.set(textNode, orig);
              appliedTextNodes.delete(textNode);
            }

            if (isDefaultEnglish) {
              if (lastApplied !== undefined && currentVal === lastApplied) {
                textNode.nodeValue = orig;
              }
              appliedTextNodes.delete(textNode);
            } else {
              const core = orig.trim();
              if (shouldTranslateString(core)) {
                const cached = builtInDict[core] || cache[core];
                if (cached) {
                  const nextVal = applyTranslationWithWhitespace(orig, cached);
                  if (currentVal !== nextVal) {
                    textNode.nodeValue = nextVal;
                  }
                  appliedTextNodes.set(textNode, nextVal);
                } else {
                  if (lastApplied !== undefined && currentVal === lastApplied && currentVal !== orig) {
                    textNode.nodeValue = orig;
                  }
                  appliedTextNodes.delete(textNode);
                  if (!alreadyLocalizedSet.has(core) && !inFlightSetRef.current.has(core) && !failedSetRef.current.has(core)) {
                    pendingQueueRef.current.add(core);
                  }
                }
              }
            }
          }
          node = walker.nextNode();
        }

        // 2. Walk Translatable Attributes (placeholders, aria-label, title)
        const elements = document.body.querySelectorAll('[placeholder], [aria-label], [title]');
        elements.forEach((el) => {
          if (isSkippableElement(el)) return;
          let stored = originalAttrMap.get(el);
          if (!stored) {
            stored = {};
            originalAttrMap.set(el, stored);
          }
          let appliedAttrs = appliedAttrMap.get(el);
          if (!appliedAttrs) {
            appliedAttrs = {};
            appliedAttrMap.set(el, appliedAttrs);
          }

          for (const attr of TRANSLATABLE_ATTRS) {
            const currentVal = el.getAttribute(attr);
            if (currentVal === null) continue;
            if (stored[attr] === undefined) {
              stored[attr] = currentVal;
            } else if (currentVal !== stored[attr] && currentVal !== appliedAttrs[attr]) {
              stored[attr] = currentVal;
              delete appliedAttrs[attr];
            }
            const origAttr = stored[attr];
            if (isDefaultEnglish) {
              if (appliedAttrs[attr] !== undefined && currentVal === appliedAttrs[attr]) {
                el.setAttribute(attr, origAttr);
              }
              delete appliedAttrs[attr];
            } else {
              const core = origAttr.trim();
              if (shouldTranslateString(core)) {
                const cached = builtInDict[core] || cache[core];
                if (cached) {
                  if (currentVal !== cached) {
                    el.setAttribute(attr, cached);
                  }
                  appliedAttrs[attr] = cached;
                } else if (!alreadyLocalizedSet.has(core) && !inFlightSetRef.current.has(core) && !failedSetRef.current.has(core)) {
                  pendingQueueRef.current.add(core);
                }
              }
            }
          }
        });
      } finally {
        applyingRef.current = false;
      }

      if (!isDefaultEnglish && pendingQueueRef.current.size > 0) {
        scheduleFlush();
      }
    };

    const flushPendingTranslations = async () => {
      const langSnapshot = activeLangRef.current;
      const snapshotCfg = getLanguageConfig(langSnapshot);
      if (snapshotCfg.id === 'English') return;

      const pending: string[] = Array.from(pendingQueueRef.current) as string[];
      if (pending.length === 0) return;

      const chunks: string[][] = [];
      for (let i = 0; i < pending.length && chunks.length < 2; i += 45) {
        const chunk = pending.slice(i, i + 45);
        chunk.forEach((item) => {
          pendingQueueRef.current.delete(item);
          inFlightSetRef.current.add(item);
        });
        chunks.push(chunk);
      }

      await Promise.all(
        chunks.map(async (chunk) => {
          try {
            const res = await fetch('/api/gemini/translate-batch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                texts: chunk,
                targetLanguage: snapshotCfg.label
              })
            });
            if (!res.ok) {
              chunk.forEach((item) => failedSetRef.current.add(item));
              return;
            }
            const data = await res.json();
            const translatedList: string[] = Array.isArray(data?.translations)
              ? data.translations
              : [];

            if (translatedList.length > 0) {
              const cache = loadLangCache(snapshotCfg.id);
              chunk.forEach((orig, idx) => {
                const tr = translatedList[idx];
                if (typeof tr === 'string' && tr.trim()) {
                  cache[orig] = tr.trim();
                }
              });
              saveLangCache(snapshotCfg.id, cache);
            } else {
              chunk.forEach((item) => failedSetRef.current.add(item));
            }
          } catch {
            chunk.forEach((item) => failedSetRef.current.add(item));
          } finally {
            chunk.forEach((item) => inFlightSetRef.current.delete(item));
          }
        })
      );

      if (activeLangRef.current === langSnapshot) {
        scanAndApply();
        if (pendingQueueRef.current.size > 0) {
          scheduleFlush();
        }
      }
    };

    const scheduleFlush = () => {
      if (flushTimerRef.current) return;
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        void flushPendingTranslations();
      }, 90);
    };

    scanAndApply();

    let mutateTimer: number | null = null;
    const observer = new MutationObserver(() => {
      if (applyingRef.current || isDefaultEnglish) return;
      if (mutateTimer) window.clearTimeout(mutateTimer);
      mutateTimer = window.setTimeout(() => {
        mutateTimer = null;
        scanAndApply();
      }, 60);
    });

    if (document.body && !isDefaultEnglish) {
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }

    return () => {
      observer.disconnect();
      if (mutateTimer) window.clearTimeout(mutateTimer);
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [currentLanguage]);
}
