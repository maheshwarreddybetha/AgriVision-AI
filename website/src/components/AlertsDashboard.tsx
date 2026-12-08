import { useEffect, useState } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";

type AlertFarm = {
  id: number;
  name: string;
  crop: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
};

type Cluster = {
  crop: string;
  diseaseId: string;
  count: number;
  latitude: number;
  longitude: number;
  radiusKm: number;
  windowHours: number;
};

type Props = {
  farmerId: string;
  farms: AlertFarm[];
};

export default function AlertsDashboard({ farmerId, farms }: Props) {
  const [farmId, setFarmId] = useState<number | null>(
    farms.find((farm) => farm.latitude !== null && farm.longitude !== null)
      ?.id ?? farms[0]?.id ?? null
  );
  const [weather, setWeather] = useState<any>(null);
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const selectedFarm = farms.find((farm) => farm.id === farmId) || null;
  const mapCenterLatitude =
    selectedFarm?.latitude ?? weather?.location?.latitude ?? null;
  const mapCenterLongitude =
    selectedFarm?.longitude ?? weather?.location?.longitude ?? null;

  useEffect(() => {
    if (farmId === null && farms.length > 0) {
      const nextFarm =
        farms.find(
          (farm) => farm.latitude !== null && farm.longitude !== null
        ) || farms[0];
      setFarmId(nextFarm.id);
    }
  }, [farmId, farms]);

  useEffect(() => {
    if (!selectedFarm) {
      setWeather(null);
      setClusters([]);
      return;
    }
    let active = true;
    const loadAlerts = async () => {
      setIsLoading(true);
      setError("");
      setNotice("");
      try {
        const query = new URLSearchParams();
        if (
          selectedFarm.latitude !== null &&
          selectedFarm.longitude !== null
        ) {
          query.set("lat", String(selectedFarm.latitude));
          query.set("lng", String(selectedFarm.longitude));
        } else if (selectedFarm.district) {
          query.set("district", selectedFarm.district);
        } else {
          throw new Error("Add farm coordinates or a district to load alerts.");
        }
        query.set("crop", selectedFarm.crop || "");
        query.set("farmName", selectedFarm.name);
        const weatherResponse = await apiFetch(
          buildApiUrl(`/api/alerts/weather-guard?${query.toString()}`),
          { credentials: "include" }
        );
        const weatherData = await weatherResponse.json();
        if (!weatherResponse.ok || !weatherData.success) {
          throw new Error(
            weatherData.message || "Unable to load micro-climate alerts."
          );
        }
        if (!active) return;
        setWeather(weatherData);
        const heatmapLatitude =
          selectedFarm.latitude ?? weatherData.location?.latitude;
        const heatmapLongitude =
          selectedFarm.longitude ?? weatherData.location?.longitude;
        if (heatmapLatitude === undefined || heatmapLongitude === undefined) {
          setClusters([]);
        } else {
          const heatmapQuery = new URLSearchParams({
            lat: String(heatmapLatitude),
            lng: String(heatmapLongitude),
            radiusKm: "30",
          });
          const heatmapResponse = await apiFetch(
            buildApiUrl(`/api/alerts/heatmap?${heatmapQuery.toString()}`),
            { credentials: "include" }
          );
          const heatmapData = await heatmapResponse.json();
          if (!heatmapResponse.ok || !heatmapData.success) {
            throw new Error(
              heatmapData.message || "Unable to load disease clusters."
            );
          }
          if (active) setClusters(heatmapData.clusters || []);
        }
      } catch (loadError) {
        if (active) {
          setError(
            formatBackendError(loadError, "Unable to load farm alerts.")
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadAlerts();
    return () => {
      active = false;
    };
  }, [farmerId, selectedFarm, refreshKey]);

  const triggerWarning = async (cluster: Cluster) => {
    if (
      mapCenterLatitude === null ||
      mapCenterLongitude === null ||
      !selectedFarm
    ) {
      setError("Farm coordinates are required to trigger a community warning.");
      return;
    }
    setIsSending(cluster.diseaseId);
    setNotice("");
    setError("");
    try {
      const response = await apiFetch(
        buildApiUrl("/api/alerts/trigger-community-warning"),
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: mapCenterLatitude,
            lng: mapCenterLongitude,
            diseaseId: cluster.diseaseId,
            crop: cluster.crop,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to send the community warning.");
      }
      setNotice(
        `Warning sent to ${data.notifiedCount} opted-in WhatsApp subscriber(s).`
      );
    } catch (sendError) {
      setError(formatBackendError(sendError, "Unable to send the warning."));
    } finally {
      setIsSending(null);
    }
  };

  const cardClass =
    "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900";

  return (
    <section className={`${cardClass} mt-4`} aria-labelledby="alerts-dashboard-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3
            id="alerts-dashboard-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            WhatsApp Alerts &amp; Community Heatmap
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Local forecast guard and anonymized disease reports within 30 km.
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading || !selectedFarm}
          onClick={() => setRefreshKey((current) => current + 1)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
        >
          {isLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {farms.length > 0 && (
        <label className="mt-4 block text-sm font-semibold text-slate-700 dark:text-slate-200">
          Farm
          <select
            value={farmId ?? ""}
            onChange={(event) => {
              const next = event.target.value ? Number(event.target.value) : null;
              setFarmId(next);
            }}
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-600 dark:bg-slate-950"
          >
            {farms.map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.name} — {farm.district || "District not set"}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </p>
      )}

      {weather && (
        <div className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-white">
                🌦️ Pre-spray weather guard
              </h4>
              {weather.preSprayRisk ? (
                <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
                  Rain risk within 6 hours. Delay spraying and review local
                  conditions.
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  No rain threshold exceeded in the next 6 hours.
                </p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-white">
                🍃 Humidity / disease watch
              </h4>
              {weather.humidityDiseaseRisk ? (
                <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
                  Favorable humidity and temperature persisted for{" "}
                  {weather.humidHours} hours. Inspect crops; confirm symptoms
                  before treatment.
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  No sustained humidity threshold detected.
                </p>
              )}
            </div>
          </div>
          {weather.whatsapp?.error && (
            <p role="status" className="mt-3 text-sm text-amber-800 dark:text-amber-200">
              {weather.whatsapp.error}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-semibold text-slate-900 dark:text-white">
            🗺️ Community disease heatmap
          </h4>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Anonymized clusters · 48-hour reports
          </span>
        </div>
        {mapCenterLatitude !== null && mapCenterLongitude !== null ? (
          <div className="mt-3 grid gap-4 md:grid-cols-[minmax(160px,0.8fr)_1fr]">
            <svg
              viewBox="0 0 200 200"
              role="img"
              aria-label="Disease reports around the selected farm"
              className="mx-auto w-full max-w-[220px] rounded-full bg-emerald-50 dark:bg-emerald-950/30"
            >
              <circle cx="100" cy="100" r="90" fill="none" stroke="#94a3b8" strokeDasharray="4 4" />
              <circle cx="100" cy="100" r="5" fill="#047857" />
              {clusters.map((cluster, index) => {
                const dx =
                  (cluster.longitude - mapCenterLongitude) *
                  111.32 *
                  Math.cos((mapCenterLatitude * Math.PI) / 180);
                const dy =
                  (mapCenterLatitude - cluster.latitude) * 110.574;
                const x = Math.max(10, Math.min(190, 100 + (dx / 30) * 90));
                const y = Math.max(10, Math.min(190, 100 + (dy / 30) * 90));
                return (
                  <circle
                    key={`${cluster.crop}-${cluster.diseaseId}-${index}`}
                    cx={x}
                    cy={y}
                    r={Math.min(15, 5 + cluster.count)}
                    fill="#dc2626"
                    fillOpacity="0.7"
                  >
                    <title>{`${cluster.crop}: ${cluster.diseaseId} (${cluster.count})`}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="space-y-2">
              {clusters.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No qualifying cluster within 30 km. A cluster needs at least
                  3 reports of the same disease in 48 hours.
                </p>
              ) : (
                clusters.map((cluster, index) => (
                  <div
                    key={`${cluster.crop}-${cluster.diseaseId}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 dark:bg-rose-950/30"
                  >
                    <p className="text-sm text-rose-900 dark:text-rose-100">
                      <strong>{cluster.crop}</strong> · {cluster.diseaseId} ·{" "}
                      {cluster.count} reports
                    </p>
                    <button
                      type="button"
                      disabled={isSending !== null}
                      onClick={() => void triggerWarning(cluster)}
                      className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {isSending === cluster.diseaseId
                        ? "Sending…"
                        : "Send community warning"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Add farm coordinates to view the nearby community heatmap.
          </p>
        )}
      </div>
    </section>
  );
}
