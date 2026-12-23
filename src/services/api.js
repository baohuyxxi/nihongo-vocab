import axios from "axios"

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 30000,
})

if (import.meta.env.DEV && import.meta.env.VITE_KANJI_PROXY) {
  api.interceptors.request.use(config => {
    if (config.url.startsWith("/kanji")) config.baseURL = "/api"
    return config
  })
}

// Interceptor (sau này dùng auth rất tiện)
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    return Promise.reject(err)
  }
)



export default api