// Chiffrement partagé : PBKDF2-SHA256 (600 000 tours) + AES-GCM 256
const Coffre = (() => {
  const ITER = 600000, te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => btoa(String.fromCharCode(...u));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  // majuscules, espaces en trop et forme de l'apostrophe ignorés : plus indulgent sur un clavier de téléphone
  const norm = p => p.normalize('NFC').replace(/[\u2018\u2019\u02BC\u2032\u00B4`]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase();
  async function key(pass, salt, iter = ITER) {
    const base = await crypto.subtle.importKey('raw', te.encode(norm(pass)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:iter}, base,
      {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  }
  async function seal(k, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, k, bytes));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out;
  }
  const open = async (k, u) => new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM', iv:u.slice(0,12)}, k, u.slice(12)));
  return {ITER, b64, unb64, norm, key, seal, open, te, td};
})();
