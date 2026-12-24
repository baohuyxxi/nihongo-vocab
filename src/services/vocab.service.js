import api from "./api"

/**
 * Lấy tất cả từ vựng
 */
export const getAllVocab = () => {
  return api.get("/vocab")
}


/**
 * Lấy random vocab để ôn
 */
export const getRandomVocab = (lessons, limit = 20) => {
  return api.get("/vocab/review", {
    params: {
      lessons: lessons.join(","),
      limit,
    },
  })
}




export const getReviewSession = (params) => {
  return api.get("/vocab/review-session", { params })
}

export const getCurriculumStats = (params, config = {}) => {
  return api.get("/vocab/curriculum/stats", { ...config, params })
}

export const createCurriculumReviewSession = (payload) => {
  return api.post("/vocab/review-session", payload)
}

export const getVocabByLesson = (lesson) => {
  return api.get(`/vocab/lesson/${lesson}`);

}

export const bulkSaveVocab = (data) => {
  return api.put("/vocab/bulk/save", data);
}

export const bulkCreateVocab = (data) => {
  return api.post("/vocab/bulk/create", data);
}

export const getVocabByTopic = (topic) => {
  return api.get(`/vocab/topic?topics=${topic}`);
}

export const getAllVerbs = () => {
  return api.get("/vocab/verbs")
}

export const getVocabWithoutImage = () => {
  return api.get("/vocab/without-image")
}

export const getVocabByUnit = (unit, n3Topic = "") => {
  return api.get("/vocab/unit", {
    params: {
      unit,
      ...(n3Topic && { n3Topic }),
    },
  });
};
export const getVocabCurriculum = params => api.get("/vocab/curriculum", { params })
export const deleteVocab = id => api.delete("/vocab/" + encodeURIComponent(id))
