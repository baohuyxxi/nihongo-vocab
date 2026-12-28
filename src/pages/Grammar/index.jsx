import { useState, useEffect, useCallback, useRef } from "react"
import { Link, NavLink, Routes, Route, useLocation, useSearchParams } from "react-router-dom"
import { Bookmark, History, GitCompare, LibraryBig, Search } from "lucide-react"
import { recentlyChecked } from "../../services/grammarV2.service"
import { Library, useData, useStored } from "./state"
import { Status } from "./Common"
import { SearchBar, Results } from "./Search"
import { Home, Curriculum, Personal } from "./Browse"
import { Detail, Compare } from "./Reading"
import { searchUrl } from "./model"
import "./grammar.css"

function Catalog({ reload, revision, checking }) {
  const books = useData("curricula"),
    stats = useData("stats")
  const [saved, save, a] = useStored("saved", [])
  const [learned, learn, b] = useStored("progress", [])
  const [settings, configure, c] = useStored("settings", { ruby: true, vi: true })
  const [history, store, d] = useStored("history", [])
  const loc = useLocation()
  const record = useCallback(
    (url, title) => {
      store((previous) => [
        { url, title, time: Date.now() },
        ...previous.filter((h) => h.url !== url).slice(0, 59),
      ])
    },
    [store],
  )
  const [params] = useSearchParams()
  const q = params.get("q")?.trim()
  useEffect(() => {
    if (loc.pathname === "/grammar/search" && q && q.length <= 250)
      record(loc.pathname + loc.search, q)
  }, [loc, q, record])
  const top = useRef(null)
  useEffect(() => {
    if (loc.pathname !== "/grammar/saved") top.current?.scrollIntoView({ block: "start" })
  }, [loc.pathname, loc.search])
  const ready = stats.data || books.data
  const catalog = [
    "/grammar",
    "/grammar/",
    "/grammar/categories",
    "/grammar/curricula",
    "/grammar/search",
  ].includes(loc.pathname)
  return (
    <Library.Provider
      value={{
        saved,
        save,
        learned,
        learn,
        settings,
        configure,
        history,
        record,
        clear: () => store([]),
        stats: stats.data || { levels: {}, categories: [] },
        books: books.data || [],
        revision,
        checking,
        reload,
      }}
    >
      <nav ref={top} className="g-actions" aria-label="Ngữ pháp">
        <NavLink end to="/grammar">
          <LibraryBig size={17} />
          Ngữ pháp
        </NavLink>
        <NavLink to="/grammar/search">
          <Search size={16} />
          Tra cứu
        </NavLink>
        <NavLink to="/grammar/compare">
          <GitCompare size={17} />
          So sánh
        </NavLink>
        <NavLink to="/grammar/saved">
          <Bookmark size={16} />
          Đã lưu
        </NavLink>
        <NavLink to="/grammar/history">
          <History size={16} />
          Lịch sử
        </NavLink>
        {stats.data?.categories.includes("chia thể") && (
          <Link to={searchUrl({ category: "chia thể" })}>Bảng chia thể</Link>
        )}
      </nav>
      <SearchBar key={loc.key} />
      {(a || b || c || d) && <p role="alert">Thiết bị không cho phép lưu thay đổi.</p>}
      {catalog && <Status request={stats} />}
      {catalog && <Status request={books} />}
      <Routes>
        <Route index element={params.size ? <Results key={loc.key} /> : ready && <Home />} />
        <Route path="search" element={<Results key={loc.key} />} />
        <Route path="categories" element={ready && <Home section="categories" />} />
        <Route path="curricula" element={ready && <Home section="curricula" />} />
        <Route path="curricula/:book/:lesson?" element={<Curriculum key={loc.key} />} />
        <Route path="items/:key" element={<Detail />} />
        <Route path="compare/:key?" element={<Compare />} />
        <Route path="saved" element={<Personal />} />
        <Route path="history" element={<Personal recent />} />
        <Route path="*" element={<Link to="/grammar">Không tìm thấy trang. Về Ngữ pháp</Link>} />
      </Routes>
    </Library.Provider>
  )
}

export default function Grammar() {
  const version = useData("version")
  const [reconnect, setReconnect] = useState(0)
  const revision = (version.data?.version || "") + "|" + reconnect
  const checking = version.isLoading || version.isValidating
  const retry = version.retry
  const location = useLocation()
  const lastMismatch = useRef(0)
  const last = useRef(0)
  const reload = useCallback(
    (reason) => {
      if (reason === "mismatch") {
        if (Date.now() - lastMismatch.current < 15000) return
        lastMismatch.current = Date.now()
      } else if (Date.now() - last.current < 15000) return
      last.current = Date.now()
      retry()
    },
    [retry],
  )
  useEffect(() => {
    if (!last.current) last.current = Date.now()
    else if (!recentlyChecked()) reload()
  }, [location.key, reload])
  useEffect(() => {
    function online() {
      setReconnect((n) => n + 1)
      retry()
    }
    window.addEventListener("online", online)
    window.addEventListener("focus", reload)
    return () => {
      window.removeEventListener("online", online)
      window.removeEventListener("focus", reload)
    }
  }, [retry, reload])
  return (
    <div className="gv">
      <Library.Provider value={{ revision, reload, checking }}>
        <Catalog checking={checking} revision={revision} reload={reload} />
      </Library.Provider>
    </div>
  )
}
