export const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(`tenkey.${k}`)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(`tenkey.${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
  clear: () => { try { Object.keys(localStorage).filter(k => k.startsWith('tenkey.')).forEach(k => localStorage.removeItem(k)); } catch { /* private mode */ } },
};
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export const text = (tag, cls, s) => { const e = el(tag, cls); e.textContent = s; return e; };
export const button = (cls, s, onclick) => { const b = text('button', cls, s); b.type = 'button'; b.onclick = onclick; return b; };
