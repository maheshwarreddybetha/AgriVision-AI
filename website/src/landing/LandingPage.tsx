import { useEffect, useMemo, useState } from "react";
import {
  SUPPORTED_LANGUAGES,
  applyDocumentLanguage,
  getLanguageInfo,
  normalizeSupportedLanguage,
  type SupportedLanguage,
} from "../i18n/languages.ts";
import {
  APP_ROUTE, COMPANY_STORES, GOVERNMENT_LINKS, INSTAGRAM_HANDLE, INSTAGRAM_URL,
  LANDING_APK_FILE, LANDING_BRAND, LANDING_EXPANSION, SUPPORT_EMAIL, SUPPORT_EMAIL_URL,
  WHATSAPP_CHAT_URL, WHATSAPP_PHONE_DISPLAY, WHATSAPP_PHONE_LINK,
  getApkDownloadUrl, getLandingStrings,
} from "./landingContent.ts";
import { buildQrMatrix, qrMatrixToSvgPath, qrSvgViewSize } from "./qrCode.ts";
import "./LandingPage.css";

const LANG_STORAGE_KEY = "ayvam-language";

function readSavedLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved) return normalizeSupportedLanguage(saved);
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("lang");
    if (fromUrl) return normalizeSupportedLanguage(fromUrl);
  } catch { /* storage unavailable (privacy mode) */ }
  return "en";
}

export default function LandingPage() {
  const [language, setLanguage] = useState<SupportedLanguage>(readSavedLanguage);
  const apkUrl = getApkDownloadUrl(import.meta.env.VITE_APK_DOWNLOAD_URL);
  const strings = useMemo(() => getLandingStrings(language), [language]);
  const qr = useMemo(() => {
    try { return buildQrMatrix(apkUrl); } catch { return null; }
  }, [apkUrl]);

  useEffect(() => {
    applyDocumentLanguage(language);
    try { localStorage.setItem(LANG_STORAGE_KEY, language); } catch { /* ignore */ }
    document.title = `${LANDING_BRAND} — ${strings.tagline.replace(/\s*🌱\s*/, "")}`;
  }, [language, strings.tagline]);

  const info = getLanguageInfo(language);
  return (
    <div className="ayvam-landing" dir={info.dir} lang={info.locale}>
      <header className="ayvam-landing__topbar">
        <span className="ayvam-landing__logo">🌱 {LANDING_BRAND}</span>
        <label className="ayvam-landing__lang">
          <span>{strings.languageLabel}</span>
          <select
            aria-label={strings.languageLabel}
            value={language}
            onChange={(e) => setLanguage(normalizeSupportedLanguage(e.target.value))}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label} — {l.englishName} ({l.code})</option>
            ))}
          </select>
        </label>
      </header>

      <main>
        <section className="ayvam-landing__hero">
          <h1>{LANDING_BRAND}</h1>
          <p className="ayvam-landing__expansion">{LANDING_EXPANSION}</p>
          <p className="ayvam-landing__tagline">{strings.tagline}</p>
          <p className="ayvam-landing__subtitle">{strings.heroSubtitle}</p>
          <p className="ayvam-landing__badge">{strings.freeBadge}</p>
          <div className="ayvam-landing__ctas">
            <a className="ayvam-landing__cta ayvam-landing__cta--primary"
               href={apkUrl} download={LANDING_APK_FILE} target="_blank" rel="noreferrer">
              ⬇️ {strings.downloadCta}
            </a>
            <a className="ayvam-landing__cta ayvam-landing__cta--app" href={APP_ROUTE}>
              🚀 {strings.launchCta}
            </a>
            <a className="ayvam-landing__cta ayvam-landing__cta--whatsapp"
               href={WHATSAPP_CHAT_URL} target="_blank" rel="noreferrer">
              💬 {strings.whatsappCta}
            </a>
          </div>
          <p className="ayvam-landing__regions">
            <span>🇮🇳 {strings.regionIndia}</span><span>•</span><span>🌍 {strings.regionGlobal}</span>
          </p>
        </section>
        <section className="ayvam-landing__section" aria-label={strings.featuresTitle}>
          <h2>{strings.featuresTitle}</h2>
          <p className="ayvam-landing__section-sub">{strings.featuresSubtitle}</p>
          <div className="ayvam-landing__grid">
            {strings.features.map((f) => (
              <article className="ayvam-landing__card" key={f.title}>
                <span className="ayvam-landing__card-icon" aria-hidden="true">{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
          <div className="ayvam-landing__links">
            {GOVERNMENT_LINKS.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer">🏛️ {l.label}</a>
            ))}
            {COMPANY_STORES.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer">🛒 {s.name}</a>
            ))}
          </div>
        </section>

        <section className="ayvam-landing__section" aria-label={strings.installTitle}>
          <h2>{strings.installTitle}</h2>
          <p className="ayvam-landing__section-sub">{strings.installSubtitle}</p>
          <div className="ayvam-landing__steps">
            {strings.steps.map((s) => (
              <article className="ayvam-landing__step" key={s.title}>
                <span className="ayvam-landing__step-icon" aria-hidden="true">{s.icon}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </article>
            ))}
          </div>
          <div className="ayvam-landing__qr">
            <h3>{strings.qrTitle}</h3>
            <p>{strings.qrText}</p>
            {qr ? (
              <svg className="ayvam-landing__qr-svg" viewBox={`0 0 ${qrSvgViewSize(qr)} ${qrSvgViewSize(qr)}`}
                   role="img" aria-label={strings.scanHint} shapeRendering="crispEdges">
                <rect width="100%" height="100%" fill="#ffffff" />
                <path d={qrMatrixToSvgPath(qr)} fill="#111111" />
              </svg>
            ) : null}
            <p className="ayvam-landing__qr-hint">{strings.scanHint}</p>
            <a className="ayvam-landing__cta ayvam-landing__cta--primary"
               href={apkUrl} download={LANDING_APK_FILE} target="_blank" rel="noreferrer">
              ⬇️ {strings.downloadCta}
            </a>
          </div>
        </section>

        <section className="ayvam-landing__section ayvam-landing__support" aria-label={strings.supportTitle}>
          <h2>{strings.supportTitle}</h2>
          <ul>
            <li>
              <span>{strings.helplineLabel}:</span>{" "}
              <a href={WHATSAPP_PHONE_LINK}>{WHATSAPP_PHONE_DISPLAY}</a>{" "}
              <a href={WHATSAPP_CHAT_URL} target="_blank" rel="noreferrer">WhatsApp</a>
            </li>
            <li><span>{strings.emailLabel}:</span> <a href={SUPPORT_EMAIL_URL}>{SUPPORT_EMAIL}</a></li>
            <li><span>{strings.instagramLabel}:</span> <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">{INSTAGRAM_HANDLE}</a></li>
          </ul>
        </section>
      </main>

      <footer className="ayvam-landing__footer">
        <p>{strings.footerNote}</p>
        <p>
          <a href={WHATSAPP_PHONE_LINK}>{WHATSAPP_PHONE_DISPLAY}</a> •{" "}
          <a href={SUPPORT_EMAIL_URL}>{SUPPORT_EMAIL}</a> •{" "}
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer">{INSTAGRAM_HANDLE}</a>
        </p>
      </footer>
    </div>
  );
}
