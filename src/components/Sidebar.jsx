import { useSeasonalEvent } from "../seasonal/context"
import { useState } from "react"
import MenuItem from "./MenuItem"
import { Home, Brain, BookOpen, Settings, Menu , Aperture, ScrollText, MessagesSquare } from "lucide-react"

export default function Sidebar() {
  const { active } = useSeasonalEvent()
  const logo = active?.decorations?.logo
  const Lights = active?.decorations?.sidebar
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopOpen, setDesktopOpen] = useState(true)

  return (
    <>
      {/* MOBILE MENU BUTTON */}
      <button
        onClick={() => setMobileOpen(true)}
        className="app-mobile-nav-trigger lg:hidden fixed top-3 left-3 z-50 p-2 bg-white rounded shadow"
      >
        <Menu size={20} />
      </button>

      {/* BACKDROP MOBILE */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="theme-overlay fixed inset-0 z-40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`
          app-sidebar
          bg-white shadow-lg h-screen flex flex-col
          transition-all duration-300 ease-in-out

          /* Mobile overlay */
          fixed inset-y-0 left-0 z-50 w-64
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0

          /* Desktop */
          lg:relative
          ${desktopOpen ? "lg:w-64" : "lg:w-16"}
        `}
      >
        {/* HEADER */}
        <div className="relative flex items-center justify-between p-4 border-b">
          {Lights && <Lights small={!desktopOpen && !mobileOpen} />}
          {(desktopOpen || mobileOpen) && (
            <h1 className="flex items-center gap-1.5 font-bold text-lg tracking-wide">
              {logo ? <img src={logo} alt="" className="h-7 w-8 object-contain" /> : "📘"} Minna
            </h1>
          )}

          {/* TOGGLE */}
          <button
            onClick={() => {
              if (window.innerWidth >= 1024) {
                setDesktopOpen((o) => !o)
              } else {
                setMobileOpen(false)
              }
            }}
            className="p-2 rounded hover:bg-gray-100"
          >
            <Menu size={20} />
          </button>
        </div>

        {/* MENU */}
        <nav className="flex-1 mt-2 space-y-1">
          <MenuItem to="/" label="Trang chủ" icon={Home} open={desktopOpen || mobileOpen} />
          <MenuItem to="/vocabulary" label="Ôn từ vựng" icon={Brain} open={desktopOpen || mobileOpen} />
          <MenuItem to="/vocab-table?lesson=1" label="Bảng từ vựng" icon={BookOpen} open={desktopOpen || mobileOpen} />
          <MenuItem to="/my-lessons" label="Phần học của tôi" icon={Aperture} open={desktopOpen || mobileOpen} />
          <MenuItem to="/kaiwa" label="Kaiwa" icon={MessagesSquare} open={desktopOpen || mobileOpen} />
          <MenuItem to="/grammar" label="Ngữ pháp" icon={ScrollText} open={desktopOpen || mobileOpen} />
          <MenuItem to="/settings" label="Cài đặt" icon={Settings} open={desktopOpen || mobileOpen} />
        </nav>
      </aside>
    </>
  )
}
