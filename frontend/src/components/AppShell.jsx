import { useState } from "react"
import { NavLink, Link, Outlet } from "react-router-dom"
import { ChevronDown, Scale, UserRound } from "lucide-react"

const NAV_ITEMS = [
  ["Home", "/"],
  ["Dashboard", "/dashboard"],
  ["Check", "/check"],
  ["Draft", "/draft"],
  ["Lawyers", "/lawyers"],
  ["How it works", "/how-it-works"],
]

export default function AppShell() {
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Docket home">
          <Scale size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Docket</span>
        </Link>

        <nav className="primary-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map(([label, to]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="profile-menu">
          <button
            className="profile-trigger"
            type="button"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
          >
            <UserRound size={17} aria-hidden="true" />
            <span>Profile</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="profile-dropdown" role="menu">
              <Link role="menuitem" to="/profile" onClick={() => setProfileOpen(false)}>Account and privacy</Link>
              <Link role="menuitem" to="/profile" onClick={() => setProfileOpen(false)}>Preferences</Link>
            </div>
          )}
        </div>
      </header>

      <main className="main-content" id="main-content">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div>
          <strong>Docket</strong>
          <span>Contract screening aid</span>
        </div>
        <p>
          Not legal advice. Docket uses indexed statute extracts and does not replace advice from a qualified lawyer.
          UK evidence may include superseded wording pending legislation.gov.uk XML ingestion.
        </p>
      </footer>
    </div>
  )
}
