import api from './api';
const CLIENT_KEY = 'souMatome.client.v1';
function headers() {
  let client = localStorage.getItem(CLIENT_KEY);
  if (!client) { client = crypto.randomUUID(); localStorage.setItem(CLIENT_KEY, client); }
  return { 'X-Kanji-Client': client };
}
export const SOU_MATOME_CURRICULUM = "sou-matome-n3-kanji"
export const getCurriculum = (curriculum = SOU_MATOME_CURRICULUM, signal) =>
  api.get('/kanji-curriculum', { params: { curriculum }, signal })
export const getRelatedWords = (curriculum, selections, signal) =>
  api.get("/kanji-curriculum/vocabulary", { signal, params: { curriculum, selections: JSON.stringify(selections) } })
export const openKanjiSession = (body, signal) => api.post("/kanji/review-session", body, { signal })
export const saveKanjiAnswer = body => api.post("/kanji/review-session/complete", body)
export const getCurriculumEntries = (params, signal) => api.get('/kanji-curriculum/entries', { params, signal });
export const getKanjiSession = params => api.get('/kanji/review-session', { params, headers: headers() });
export const completeKanjiQuestion = body => api.post('/kanji/review-session/complete', body, { headers: headers() });

export const saveSouWords = ({ week, day }, words, deleting, adminKey) =>
  api.post("/kanji-curriculum/import", {
    curriculum: SOU_MATOME_CURRICULUM, week, day, action: deleting ? "unlinkWords" : "saveWords", words,
  }, { headers: { "x-admin-key": adminKey } })
