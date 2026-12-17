import { useState } from "react"
import { NavLink, Link, Outlet } from "react-router-dom"
import { ChevronDown, Scale, UserRound } from "lucide-react"
import { useTranslation } from "react-i18next"
import { changeLanguage } from "../i18n"

export default function AppShell() {
  const [profileOpen, setProfileOpen] = useState(false)
  const { t, i18n } = useTranslation()
  const navItems = [
    [t("nav.home"), "/"],
    [t("nav.dashboard"), "/dashboard"],
    [t("nav.check"), "/check"],
    [t("nav.draft"), "/draft"],
    [t("nav.lawyers"), "/lawyers"],
    [t("nav.graph"), "/graph"],
    [t("nav.how"), "/how-it-works"],
  ]

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Docket">
          <Scale size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Docket</span>
        </Link>

        <nav className="primary-nav" aria-label={t("nav.primary")}>
          {navItems.map(([label, to]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="shell-actions">
          <div className="language-switch" role="group" aria-label={t("nav.language")}>
            <button type="button" className={i18n.resolvedLanguage === "en" ? "active" : ""} aria-pressed={i18n.resolvedLanguage === "en"} onClick={() => changeLanguage("en")}>EN</button>
            <button type="button" className={i18n.resolvedLanguage === "kn" ? "active" : ""} aria-pressed={i18n.resolvedLanguage === "kn"} onClick={() => changeLanguage("kn")}>ಕನ್ನಡ</button>
          </div>
          <div className="profile-menu">
            <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>
              <UserRound size={17} aria-hidden="true" />
              <span>{t("nav.profile")}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {profileOpen && (
              <div className="profile-dropdown" role="menu">
                <Link role="menuitem" to="/profile" onClick={() => setProfileOpen(false)}>{t("nav.accountPrivacy")}</Link>
                <Link role="menuitem" to="/profile" onClick={() => setProfileOpen(false)}>{t("nav.preferences")}</Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main-content" id="main-content"><Outlet /></main>

      <footer className="site-footer">
        <div><strong>{t("footer.name")}</strong><span>{t("footer.tag")}</span></div>
        <p>{t("footer.disclaimer")}</p>
      </footer>
    </div>
  )
}
