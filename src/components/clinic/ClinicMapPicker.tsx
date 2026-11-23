import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Crosshair, ExternalLink, Map as MapIcon, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractCoordsFromMapUrl, googleMapsPinUrl } from "@/lib/clinic-form-helpers";
import { resolveMapLink } from "@/lib/portal.functions";
import { cn } from "@/lib/utils";

const DEFAULT_CENTER = { lat: 17.4486, lng: 78.3908 }; // Hyderabad fallback

type PlaceSuggestion = {
  label: string;
  lat: number;
  lng: number;
};

const PIN_HTML = `
  <div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;transform:translate(-50%,-100%);">
    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="#047857" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,0.32));">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
      <circle cx="12" cy="10" r="3" fill="#ffffff"/>
    </svg>
  </div>
`;

function scoreMatch(label: string, query: string): number {
  const hay = label.toLowerCase();
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  let score = 0;
  if (hay.includes(query.toLowerCase())) score += 10;
  for (const t of tokens) {
    if (hay.includes(t)) score += 2;
  }
  return score;
}

async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const clean = query.replace(/\(.*?\)/g, "").trim();
  if (clean.length < 2) return [];

  const init: RequestInit = {
    headers: { Accept: "application/json" },
    ...(signal ? { signal } : {}),
  };

  const fetchPhoton = async (): Promise<PlaceSuggestion[]> => {
    try {
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&limit=6&lat=17.4486&lon=78.3908`,
        init,
      );
      if (!res.ok) return [];
      const json = (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            street?: string;
            district?: string;
            city?: string;
            state?: string;
            postcode?: string;
          };
        }>;
      };
      return (json.features ?? [])
        .map((f) => {
          const coords = f.geometry?.coordinates;
          const p = f.properties ?? {};
          if (!coords || coords.length < 2) return null;
          const label = [p.name, p.street, p.district, p.city, p.state, p.postcode]
            .filter(Boolean)
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .join(", ");
          return { label: label || clean, lat: coords[1], lng: coords[0] };
        })
        .filter((x): x is PlaceSuggestion => x !== null);
    } catch {
      return [];
    }
  };

  const fetchNominatim = async (): Promise<PlaceSuggestion[]> => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=in&q=${encodeURIComponent(clean)}`,
        init,
      );
      if (!res.ok) return [];
      const rows = (await res.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
      }>;
      return rows
        .filter((r) => r.lat && r.lon)
        .map((r) => ({
          label: r.display_name || clean,
          lat: Number(r.lat),
          lng: Number(r.lon),
        }));
    } catch {
      return [];
    }
  };

  const [photonItems, nominatimItems] = await Promise.all([fetchPhoton(), fetchNominatim()]);
  const merged = [...photonItems, ...nominatimItems];
  const deduped: PlaceSuggestion[] = [];
  for (const item of merged) {
    const duplicate = deduped.some(
      (existing) =>
        Math.abs(existing.lat - item.lat) < 0.0005 && Math.abs(existing.lng - item.lng) < 0.0005,
    );
    if (!duplicate) deduped.push(item);
  }
  return deduped
    .sort((a, b) => scoreMatch(b.label, clean) - scoreMatch(a.label, clean))
    .slice(0, 6);
}

export function ClinicMapPicker({
  address,
  mapUrl,
  onChangeMapUrl,
}: {
  address: string;
  mapUrl: string;
  onChangeMapUrl: (url: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const onChangeRef = useRef(onChangeMapUrl);
  onChangeRef.current = onChangeMapUrl;

  const initialCoords = extractCoordsFromMapUrl(mapUrl);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(initialCoords);
  const [mapMode, setMapMode] = useState<"pin" | "google">("pin");
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [resolvingLink, setResolvingLink] = useState(false);
  const resolveLinkFn = useServerFn(resolveMapLink);

  useEffect(() => {
    const parsed = extractCoordsFromMapUrl(mapUrl);
    if (parsed) {
      setCoords(parsed);
      if (mapRef.current && markerRef.current) {
        markerRef.current.setLatLng([parsed.lat, parsed.lng]);
        mapRef.current.setView([parsed.lat, parsed.lng], Math.max(mapRef.current.getZoom(), 16));
      }
    }
  }, [mapUrl]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void searchPlaces(trimmed, controller.signal).then((items) => {
        if (!controller.signal.aborted) setSuggestions(items);
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    if (mapMode !== "pin") return;
    let cancelled = false;

    async function initMap() {
      const container = containerRef.current;
      if (!container) return;
      const L = await import("leaflet");
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !containerRef.current) return;

      const start = coords ?? extractCoordsFromMapUrl(mapUrl) ?? DEFAULT_CENTER;
      const map = L.map(container, {
        center: [start.lat, start.lng],
        zoom: coords || extractCoordsFromMapUrl(mapUrl) ? 16 : 12,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        html: PIN_HTML,
        className: "",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([start.lat, start.lng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);

      const updatePin = (lat: number, lng: number) => {
        setCoords({ lat, lng });
        onChangeRef.current(googleMapsPinUrl(lat, lng));
      };

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        updatePin(pos.lat, pos.lng);
      });

      map.on("click", (e) => {
        marker.setLatLng(e.latlng);
        updatePin(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;
    }

    void initMap();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Re-init only when switching back to interactive pin mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapMode]);

  function movePin(lat: number, lng: number, zoom = 17, updateUrl = true) {
    setCoords({ lat, lng });
    if (updateUrl) onChangeMapUrl(googleMapsPinUrl(lat, lng));
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], zoom, { animate: true });
    }
  }

  function pickSuggestion(place: PlaceSuggestion) {
    setSearchQuery(place.label);
    setSuggestions([]);
    movePin(place.lat, place.lng, 17);
    toast.success("Pinned location — drag the green pin to fine-tune the entrance.");
  }

  async function applyGoogleMapsInput(rawValue: string, showFeedback = false) {
    const trimmed = rawValue.trim();
    if (!trimmed) return;

    const direct = extractCoordsFromMapUrl(trimmed);
    if (direct) {
      // If user pasted raw "lat, lng" or a full Google Maps URL with !3d/!4d or @lat,lng,
      // snap pin directly; normalize raw coordinates into a canonical Google Maps link.
      const isRawCoords = /^\s*-?\d{1,2}\.\d+\s*,\s*-?\d{1,3}\.\d+\s*$/.test(trimmed);
      movePin(direct.lat, direct.lng, 17, isRawCoords);
      if (showFeedback || isRawCoords) {
        toast.success(
          `Exact Google Maps pin set (${direct.lat.toFixed(5)}, ${direct.lng.toFixed(5)}).`,
        );
      }
      return;
    }

    if (
      /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.com\/maps)/i.test(trimmed)
    ) {
      setResolvingLink(true);
      try {
        const found = await resolveLinkFn({ data: { url: trimmed } });
        if (found) {
          movePin(found.lat, found.lng, 17, false);
          toast.success(
            `Pinned exact Google Maps location (${found.lat.toFixed(5)}, ${found.lng.toFixed(5)}).`,
          );
        } else if (showFeedback) {
          toast.error(
            "Link saved, but coordinates couldn't be read automatically. Drag the pin to match.",
          );
        }
      } catch {
        if (showFeedback) {
          toast.error(
            "Couldn't resolve that short link right now. You can paste coordinates or drag the pin.",
          );
        }
      } finally {
        setResolvingLink(false);
      }
    } else if (showFeedback) {
      toast.error(
        "Paste a Google Maps link (maps.app.goo.gl / google.com/maps) or coordinates like 17.4601, 78.3612.",
      );
    }
  }

  async function runSearch(rawQuery: string) {
    const clean = rawQuery.replace(/\(.*?\)/g, "").trim();
    if (!clean) {
      toast.error("Type an area, landmark, or city to search.");
      return;
    }
    const maybeCoords = extractCoordsFromMapUrl(clean);
    if (maybeCoords) {
      movePin(maybeCoords.lat, maybeCoords.lng, 17, true);
      toast.success("Pinned exact coordinates.");
      return;
    }
    setSearching(true);
    try {
      const parts = clean
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const candidates = [clean];
      if (parts.length > 2) candidates.push(parts.slice(-3).join(", "));
      if (parts.length > 1) candidates.push(parts.slice(-2).join(", "));
      if (parts.length > 1) candidates.push(parts[parts.length - 1]!);

      for (const candidate of candidates) {
        const results = await searchPlaces(candidate);
        if (results[0]) {
          pickSuggestion(results[0]);
          return;
        }
      }
      toast.error(
        "Couldn't find that place. Try pasting your Google Maps share link above or searching by area.",
      );
    } finally {
      setSearching(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error("Location access isn't available on this device.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        movePin(pos.coords.latitude, pos.coords.longitude, 17);
        toast.success("Pinned to your current location.");
      },
      () => {
        setLocating(false);
        toast.error("Couldn't read your current location. Check browser location permissions.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const googleSearchHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    address.replace(/\(.*?\)/g, "").trim() || "clinic",
  )}`;

  const googleEmbedSrc = coords
    ? `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=17&output=embed`
    : address.trim()
      ? `https://maps.google.com/maps?q=${encodeURIComponent(address.replace(/\(.*?\)/g, "").trim())}&z=15&output=embed`
      : `https://maps.google.com/maps?q=${DEFAULT_CENTER.lat},${DEFAULT_CENTER.lng}&z=12&output=embed`;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3">
      {/* Primary: Exact Google Maps link or coordinates */}
      <div className="space-y-2 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Label htmlFor="admin-map" className="text-sm font-medium">
              Exact Google Maps location
            </Label>
            <p className="text-xs text-muted-foreground">
              Paste your Google Maps share link (<span className="font-mono">maps.app.goo.gl</span>
              ), full Google Maps URL, or right-click coordinates (e.g.{" "}
              <span className="font-mono">17.4601, 78.3612</span>).
            </p>
          </div>
          <Button asChild type="button" size="sm" variant="outline">
            <a href={googleSearchHref} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Open Google Maps
            </a>
          </Button>
        </div>
        <div className="flex gap-2">
          <Input
            id="admin-map"
            placeholder="Paste Google Maps link or coordinates (17.4601, 78.3612)"
            value={mapUrl}
            disabled={resolvingLink}
            onChange={(e) => {
              const val = e.target.value;
              onChangeMapUrl(val);
              if (
                /^\s*-?\d{1,2}\.\d+\s*,\s*-?\d{1,3}\.\d+\s*$/.test(val) ||
                /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.com\/maps)/i.test(
                  val.trim(),
                )
              ) {
                void applyGoogleMapsInput(val, false);
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            loading={resolvingLink}
            loadingLabel="Pinning…"
            onClick={() => void applyGoogleMapsInput(mapUrl, true)}
          >
            <Check className="h-4 w-4" />
            Pin
          </Button>
        </div>
      </div>

      {/* Mode toggle + quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMapMode("pin")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition-colors",
              mapMode === "pin"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MapPin className="h-3.5 w-3.5" />
            Drag pin
          </button>
          <button
            type="button"
            onClick={() => setMapMode("google")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition-colors",
              mapMode === "google"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Google Maps view
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {address.trim() && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setMapMode("pin");
                void runSearch(address);
              }}
              loading={searching}
              loadingLabel="Finding…"
            >
              <MapPin className="h-3.5 w-3.5" />
              Locate address
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={useCurrentLocation}
            loading={locating}
            loadingLabel="Locating…"
          >
            <Crosshair className="h-3.5 w-3.5" />
            Use my location
          </Button>
        </div>
      </div>

      {mapMode === "pin" && (
        <>
          <div className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search area or landmark on map"
                  placeholder="Search area, street, or paste coordinates (e.g. Kondapur, Hyderabad)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void runSearch(searchQuery);
                    }
                  }}
                  className="pl-9"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void runSearch(searchQuery)}
                loading={searching}
                loadingLabel="Searching…"
              >
                Search
              </Button>
            </div>
            {suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Matching map locations"
                className="absolute left-0 right-0 top-full z-[500] mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-card shadow-lg"
              >
                {suggestions.map((item, idx) => (
                  <li key={`${item.lat}-${item.lng}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => pickSuggestion(item)}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-accent"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="line-clamp-2 text-foreground">{item.label}</span>
                    </button>
                  </li>
                ))}
                <li className="border-t border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                  Not seeing the exact building?{" "}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchQuery.trim())}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                  >
                    Find &ldquo;{searchQuery.trim()}&rdquo; on Google Maps
                    <ExternalLink className="h-3 w-3" />
                  </a>{" "}
                  and paste its share link above.
                </li>
              </ul>
            )}
          </div>

          <div
            ref={containerRef}
            aria-label="Interactive clinic location map"
            className="relative z-0 h-56 w-full overflow-hidden rounded-lg border border-border bg-muted sm:h-64"
          />
        </>
      )}

      {mapMode === "google" && (
        <iframe
          title="Google Maps location preview"
          src={googleEmbedSrc}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-56 w-full rounded-lg border border-border bg-muted sm:h-64"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-primary" />
          {coords
            ? `Exact pin: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
            : "Paste a Google Maps link above or drag the green pin to save exact coordinates."}
        </span>
        {mapUrl.trim() && (
          <a
            href={mapUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Verify in Google Maps
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}
