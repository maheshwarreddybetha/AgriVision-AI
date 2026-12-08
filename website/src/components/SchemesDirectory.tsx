import { useEffect, useMemo, useState } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";

type FarmerFarm = {
  id: number;
  name: string;
  state: string;
  district: string;
  crop: string;
  area: number;
};

type SchemeDocument = {
  id: string;
  label: string;
  required: boolean;
};

type Scheme = {
  id: string;
  name: string;
  level: string;
  summary: string;
  eligibilityTag: "Fully Eligible" | "Location Specific" | "Requires Action";
  eligibilityReason: string;
  documents: SchemeDocument[];
  steps: string[];
  verifyUrl: string;
  preliminary: boolean;
};

type Props = {
  farmerId: string | null;
  farmerLocation: Record<string, unknown>;
  farms: FarmerFarm[];
  darkMode: boolean;
  onAskAI: (question: string) => void;
  onSignIn: () => void;
};

const CHECKLIST_PREFIX = "ayvam-scheme-checklist-v1";

function readChecklist(key: string): Record<string, string[]> {
  try {
    const value = localStorage.getItem(key);
    const parsed: unknown = value ? JSON.parse(value) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, string[]>;
  } catch (error) {
    console.error("Could not read the scheme document checklist.", error);
    return {};
  }
}

function tagClass(tag: Scheme["eligibilityTag"], darkMode: boolean) {
  const colors = {
    "Fully Eligible": darkMode
      ? "border-emerald-700 bg-emerald-950 text-emerald-200"
      : "border-emerald-200 bg-emerald-50 text-emerald-800",
    "Location Specific": darkMode
      ? "border-sky-700 bg-sky-950 text-sky-200"
      : "border-sky-200 bg-sky-50 text-sky-800",
    "Requires Action": darkMode
      ? "border-amber-700 bg-amber-950 text-amber-200"
      : "border-amber-200 bg-amber-50 text-amber-900",
  };
  return colors[tag];
}

export default function SchemesDirectory({
  farmerId,
  farmerLocation,
  farms,
  darkMode,
  onAskAI,
  onSignIn,
}: Props) {
  const checklistKey = `${CHECKLIST_PREFIX}:${farmerId || "guest"}`;
  const [farmId, setFarmId] = useState<string>(
    farms.length ? String(farms[0].id) : ""
  );
  const selectedFarm = farms.find((farm) => String(farm.id) === farmId);
  const state = selectedFarm?.state || String(farmerLocation.state || "");
  const district = selectedFarm?.district || String(farmerLocation.district || "");
  const crop = selectedFarm?.crop || "";
  const landArea = selectedFarm?.area;
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(Boolean(farmerId));
  const [error, setError] = useState("");
  const [checklist, setChecklist] = useState<Record<string, string[]>>(() =>
    readChecklist(checklistKey)
  );
  const [checklistError, setChecklistError] = useState("");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedFarm?.state) params.set("state", selectedFarm.state);
    if (selectedFarm?.district) params.set("district", selectedFarm.district);
    if (selectedFarm && Number.isFinite(selectedFarm.area)) {
      params.set("landArea", String(selectedFarm.area));
    }
    if (crop) params.set("crop", crop);
    return params.toString();
  }, [crop, selectedFarm]);

  useEffect(() => {
    if (!farmerId) {
      return;
    }
    let active = true;
    apiFetch(buildApiUrl(`/api/schemes${query ? `?${query}` : ""}`), {
      credentials: "include",
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load schemes.");
        }
        if (active) {
          setSchemes(Array.isArray(data.schemes) ? data.schemes : []);
          setNotice(typeof data.notice === "string" ? data.notice : "");
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(formatBackendError(requestError, "Unable to load schemes."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [farmerId, query]);

  const visibleError = farmerId
    ? error
    : "Sign in to match schemes against your saved farmer profile.";

  const toggleDocument = (schemeId: string, documentId: string) => {
    const current = checklist[schemeId] || [];
    const next = current.includes(documentId)
      ? current.filter((entry) => entry !== documentId)
      : [...current, documentId];
    const updated = { ...checklist, [schemeId]: next };
    setChecklist(updated);
    setChecklistError("");
    try {
      localStorage.setItem(checklistKey, JSON.stringify(updated));
    } catch (storageError) {
      console.error("Could not save the scheme document checklist.", storageError);
      setChecklistError("Checklist could not be saved on this device.");
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
          AYVAM AI · Farmer support
        </p>
        <h1 className="mt-2 text-2xl font-bold">Government schemes & subsidies</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">
          See a preliminary match, prepare documents, and confirm current rules with the
          responsible government office before applying.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-60 text-sm font-semibold">
            Match using farm
            <select
              value={farmId}
              onChange={(event) => setFarmId(event.target.value)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">Saved profile location</option>
              {farms.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.name} · {farm.state || "State not set"}
                </option>
              ))}
            </select>
          </label>
          <p className="pb-2 text-sm opacity-75">
            📍 {[state, district].filter(Boolean).join(", ") || "Location not set"}
            {landArea ? ` · ${landArea} acres` : ""}
          </p>
          {!farmerId && (
            <button type="button" onClick={onSignIn} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white">
              Sign in to match schemes
            </button>
          )}
        </div>
      </header>

      {notice && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
          ℹ️ {notice}
        </p>
      )}
      {visibleError && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          {visibleError}
        </p>
      )}
      {checklistError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">{checklistError}</p>
      )}
      {loading && <p role="status">Checking matching programmes…</p>}

      {!loading && schemes.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {schemes.map((scheme) => {
            const checked = checklist[scheme.id] || [];
            const completed = scheme.documents.filter((document) =>
              checked.includes(document.id)
            ).length;
            return (
              <article
                key={scheme.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide opacity-60">
                      {scheme.level}
                    </p>
                    <h2 className="mt-1 text-lg font-bold">{scheme.name}</h2>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-bold ${tagClass(scheme.eligibilityTag, darkMode)}`}>
                    {scheme.eligibilityTag}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 opacity-80">{scheme.summary}</p>
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                  {scheme.eligibilityReason}
                </p>

                <details className="mt-4">
                  <summary className="cursor-pointer font-semibold">
                    Documents checklist · {completed}/{scheme.documents.length}
                  </summary>
                  <div className="mt-3 space-y-2">
                    {scheme.documents.map((document) => (
                      <label key={document.id} className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked.includes(document.id)}
                          onChange={() => toggleDocument(scheme.id, document.id)}
                          className="mt-1 accent-emerald-600"
                        />
                        <span>
                          {document.label}
                          {document.required ? " · usually required" : " · may be requested"}
                        </span>
                      </label>
                    ))}
                  </div>
                </details>

                <details className="mt-4">
                  <summary className="cursor-pointer font-semibold">Application steps</summary>
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
                    {scheme.steps.map((step, index) => <li key={`${scheme.id}-${index}`}>{step}</li>)}
                  </ol>
                </details>

                <div className="mt-5 flex flex-wrap gap-2">
                  <a
                    href={scheme.verifyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
                  >
                    Verify official details ↗
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAI(
                        `Explain the current ${scheme.name} application process, deadline, documents, and the correct local agriculture office for ${district || "my district"}, ${state || "my state"}. Clearly distinguish verified official facts from details I must confirm.`
                      )
                    }
                    className="rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-200 dark:hover:bg-emerald-950"
                  >
                    Ask AI about this scheme
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
