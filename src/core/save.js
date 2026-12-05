// Сохранения в localStorage (ключ задан контрактом меню)
export const SAVE_KEY = 'mylife_save';

export function readSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return s && s.v === 1 ? s : null;
  } catch (e) { return null; }
}

export function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, ...data })); } catch (e) {}
}
