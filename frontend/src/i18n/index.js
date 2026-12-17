import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import en from "./en.json"
import kn from "./kn.json"

function getInitialLanguage() {
  try {
    const saved = window.localStorage.getItem("docket.language")
    if (saved === "en" || saved === "kn") return saved
  } catch {}
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("kn") ? "kn" : "en"
}

const initialLanguage = getInitialLanguage()

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, kn: { translation: kn } },
  lng: initialLanguage,
  fallbackLng: "en",
  supportedLngs: ["en", "kn"],
  interpolation: { escapeValue: false },
  saveMissing: import.meta.env.DEV,
  missingKeyHandler(lng, ns, key) {
    if (import.meta.env.DEV) console.warn(`[i18n] Missing ${lng || "language"} key: ${key}`)
  },
})

document.documentElement.lang = initialLanguage === "kn" ? "kn" : "en"

export function changeLanguage(language) {
  const normalized = language === "kn" ? "kn" : "en"
  i18n.changeLanguage(normalized)
  document.documentElement.lang = normalized
  document.documentElement.dir = "ltr"
  try {
    window.localStorage.setItem("docket.language", normalized)
  } catch {}
}

export function getLocale(language = i18n.resolvedLanguage) {
  return language === "kn" ? "kn-IN" : "en-IN"
}

export function formatNumber(value, language = i18n.resolvedLanguage) {
  return new Intl.NumberFormat(getLocale(language), { maximumFractionDigits: 2 }).format(value)
}

export function formatDate(value, language = i18n.resolvedLanguage, options = { year: "numeric", month: "short", day: "numeric" }) {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(getLocale(language), options).format(date)
}

export function formatCurrency(value, currency = "INR", language = i18n.resolvedLanguage) {
  return new Intl.NumberFormat(getLocale(language), { style: "currency", currency, maximumFractionDigits: 0 }).format(value)
}

export default i18n
