import { useState, useEffect, useCallback, useRef } from "react"
import { Link, NavLink, Routes, Route, useLocation, useSearchParams } from "react-router-dom"
import { Bookmark, History, GitCompare, LibraryBig, Search } from "lucide-react"
import { activate } from "../../services/grammarV2.service"
import { Library, useData, useStored } from "./state"
import { Status } from "./Common"
import { SearchBar, Results } from "./Search"
import { Home, Curriculum, Personal } from "./Browse"
import { Detail, Compare } from "./Reading"
import { searchUrl } from "./model"
import "./grammar.css"

function Catalog({ reload, version }) {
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
    if (loc.pathname === "/grammar/search" && q && q.length <= 250) record(loc.pathname + loc.search, q)
  }, [loc, q, record])
  const top = useRef(null)
  useEffect(() => {
    if (loc.pathname !== "/grammar/saved") top.current?.scrollIntoView({ block: "start" })
  }, [loc.pathname, loc.search])
  const ready = stats.data && books.data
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
        stats: stats.data,
        books: books.data || [],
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
      <Status request={version} />
      <Status request={stats} />
      <Status request={books} />
      <Routes>
        <Route index element={ready && (params.size ? <Results key={loc.key} /> : <Home />)} />
        <Route path="search" element={ready && <Results key={loc.key} />} />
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
  const [current, set] = useState("")
  const loaded = useCallback((data) => {
    activate(data.version)
    set(data.version)
  }, [])
  const version = useData("version", 0, loaded)
  const last = useRef(0)
  const retry = version.retry
  const reload = useCallback(() => {
    if (Date.now() - last.current < 15000) return
    last.current = Date.now()
    retry()
  }, [retry])

  useEffect(() => {
    window.addEventListener("online", reload)
    window.addEventListener("focus", reload)
    return () => {
      window.removeEventListener("online", reload)
      window.removeEventListener("focus", reload)
    }
  }, [reload])
  return (
    <div className="gv">
      {current ? (
        <Catalog key={current} version={version} reload={reload} />
      ) : (
        <Status request={version} />
      )}
    </div>
  )
}
