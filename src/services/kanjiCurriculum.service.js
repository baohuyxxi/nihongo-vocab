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
export const getRelatedWords = (curriculum, selections) =>
  api.get("/kanji-curriculum/vocabulary", { params: { curriculum, selections: JSON.stringify(selections) } })
export const getKanjiScope = (curriculum, selections, signal) => {
  const options = { params: { curriculum, selections: JSON.stringify(selections) }, signal }
  return Promise.all(["vocabulary", "entries"].map(path =>
    api.get("/kanji-curriculum/" + path, options)))
}
export const openKanjiSession = body => api.post("/kanji/review-session", body)
export const saveKanjiAnswer = body => api.post("/kanji/review-session/complete", body)
export const getCurriculumEntries = params => api.get('/kanji-curriculum/entries', { params });
export const getKanjiSession = params => api.get('/kanji/review-session', { params, headers: headers() });
export const completeKanjiQuestion = body => api.post('/kanji/review-session/complete', body, { headers: headers() });
