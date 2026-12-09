import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { normalizeReverseGeocodeAddress } from "./propertyLocation";

let leafletPromise;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-leaflet]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.leaflet = "true";
        document.head.appendChild(link);
      }
      const existing = document.querySelector('script[data-leaflet]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window.L), { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.dataset.leaflet = "true";
      script.onload = () => resolve(window.L);
      script.onerror = () => reject(new Error("Não foi possível carregar o mapa. Verifique sua conexão."));
      document.head.appendChild(script);
    });
  }
  return leafletPromise;
}

async function reverseGeocode(latitude, longitude) {
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${latitude}&lon=${longitude}&accept-language=pt-BR`);
  if (!response.ok) return {};
  const data = await response.json();
  return normalizeReverseGeocodeAddress(data);
}

async function geocodeAddress(address) {
  const query = [address.street, address.number, address.neighborhood, address.city, address.state, "Brasil"].filter(Boolean).join(", ");
  if (!query || query === "Brasil") return null;
  const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&country=Brazil&q=${encodeURIComponent(query)}`);
  if (!response.ok) return null;
  const rows = await response.json();
  return rows[0] ? { latitude: Number(rows[0].lat), longitude: Number(rows[0].lon) } : null;
}

export function PropertyLocationPicker({ value = {}, onChange, active = true }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [cep, setCep] = useState(value.postalCode || "");
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  }, [value, onChange]);

  const updatePoint = useCallback((latitude, longitude, address = {}) => {
    onChangeRef.current?.({ ...valueRef.current, ...address, latitude, longitude });
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !mapElement.current || mapRef.current) return;
      const currentValue = valueRef.current;
      const hasPoint = currentValue.latitude != null && currentValue.latitude !== "" && currentValue.longitude != null && currentValue.longitude !== "" && Number.isFinite(Number(currentValue.latitude)) && Number.isFinite(Number(currentValue.longitude));
      const center = hasPoint ? [Number(currentValue.latitude), Number(currentValue.longitude)] : [-15.78, -47.93];
      const map = L.map(mapElement.current).setView(center, hasPoint ? 16 : 4);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      mapRef.current = map;
      if (hasPoint) markerRef.current = L.marker(center).addTo(map);
      map.on("click", async (event) => {
        const { lat, lng } = event.latlng;
        markerRef.current ? markerRef.current.setLatLng(event.latlng) : (markerRef.current = L.marker(event.latlng).addTo(map));
        updatePoint(lat, lng);
        setMessage("Ponto marcado no mapa. Buscando o endereço...");
        try {
          const address = await reverseGeocode(lat, lng);
          updatePoint(lat, lng, address);
          if (address.postalCode) setCep(address.postalCode);
          setMessage("Localização e endereço identificados. Confira os campos.");
        } catch {
          setMessage("Ponto marcado. Preencha ou confira o endereço manualmente.");
        }
      });
      setTimeout(() => map.invalidateSize(), 150);
    }).catch((error) => setMessage(error.message || "Mapa indisponível."));
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, [updatePoint]);

  useEffect(() => {
    if (active && mapRef.current) setTimeout(() => mapRef.current?.invalidateSize(), 100);
  }, [active]);

  useEffect(() => {
    const latitude = Number(value.latitude), longitude = Number(value.longitude);
    if (!mapRef.current || value.latitude == null || value.latitude === "" || value.longitude == null || value.longitude === "" || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    const point = [latitude, longitude];
    mapRef.current.setView(point, 16);
    if (markerRef.current) markerRef.current.setLatLng(point);
    else markerRef.current = window.L.marker(point).addTo(mapRef.current);
  }, [value.latitude, value.longitude]);

  async function useCurrentLocation() {
    if (!navigator.geolocation) {
      setMessage("Este navegador não disponibiliza localização.");
      return;
    }
    setWorking(true);
    setMessage("Aguardando permissão de localização...");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const { latitude, longitude } = coords;
      try {
        const address = await reverseGeocode(latitude, longitude);
        updatePoint(latitude, longitude, address);
        if (address.postalCode) setCep(address.postalCode);
        setMessage("Localização atual identificada. Confira o endereço.");
      } catch {
        updatePoint(latitude, longitude);
        setMessage("Coordenadas capturadas. Preencha o endereço manualmente.");
      } finally {
        setWorking(false);
      }
    }, (error) => {
      setWorking(false);
      setMessage(error.code === 1 ? "Permissão negada. Você pode marcar o ponto no mapa ou informar o CEP." : "Não foi possível obter a localização. Tente marcar no mapa ou informar o CEP.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  async function lookupCep() {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setMessage("Informe um CEP válido com 8 números.");
      return;
    }
    setWorking(true);
    setMessage("Consultando CEP...");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (!response.ok) throw new Error("Consulta de CEP indisponível.");
      const data = await response.json();
      if (data.erro) throw new Error("CEP não encontrado.");
      const address = {
        street: data.logradouro || "",
        neighborhood: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || "",
        postalCode: data.cep || cep,
      };
      const point = await geocodeAddress(address);
      onChange?.({ ...value, ...address, ...(point || {}) });
      if (point) setMessage("CEP localizado no mapa. Confira o marcador e o endereço.");
      else setMessage("Endereço preenchido pelo CEP. Marque o ponto exato no mapa.");
    } catch (error) {
      setMessage(error.message || "Não foi possível consultar o CEP.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700 sm:col-span-2 lg:col-span-3">
      <div>
        <p className="font-semibold">Localização do imóvel</p>
        <p className="mt-1 text-xs text-slate-500">Busque pelo CEP, use a localização do dispositivo ou toque no mapa para marcar o ponto exato.</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 gap-2">
          <input aria-label="CEP" value={cep} onChange={(event) => setCep(event.target.value)} placeholder="CEP (somente números ou com hífen)" maxLength={9} className="min-w-0 flex-1" />
          <button type="button" onClick={lookupCep} disabled={working} className="rounded-xl border px-3 py-2 text-sm font-semibold dark:border-slate-600">Buscar CEP</button>
        </div>
        <button type="button" onClick={useCurrentLocation} disabled={working} className="rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{working ? "Localizando..." : "Usar minha localização"}</button>
      </div>
      <div ref={mapElement} className="h-64 w-full overflow-hidden rounded-xl bg-slate-100 sm:h-80" aria-label="Mapa para marcar a localização do imóvel" />
      <p className="text-xs text-slate-500">Latitude: {value.latitude ?? "—"} · Longitude: {value.longitude ?? "—"}</p>
      {message && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{message}</p>}
      <p className="text-xs text-slate-400">Mapa © OpenStreetMap. A busca de CEP utiliza ViaCEP. A localização do aparelho só é acessada após sua autorização no navegador.</p>
    </div>
  );
}
