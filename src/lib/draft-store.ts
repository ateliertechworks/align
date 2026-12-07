const KEY = 'align-draft';

/** The request typed before signing in. Stays in this browser until a project takes it over. */
export const draft = {
  read: () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } },
  write: (text: string) => { try { localStorage.setItem(KEY, text); } catch { /* private window */ } },
  clear: () => { try { localStorage.removeItem(KEY); } catch { /* private window */ } },
};
