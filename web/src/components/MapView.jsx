// Leaflet 地图：首页发现地图（按球局打点）与详情到场地图（围栏圈 + 到场聚合点）共用。
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export default function MapView({ center, markers = [], circle = null, height = 320, bleed = false, onMarkerClick }) {
  const elRef = useRef(null)
  const mapRef = useRef(null)
  useEffect(() => {
    if (!elRef.current) return
    const map = L.map(elRef.current, { scrollWheelZoom: true }).setView([center.lat, center.lng], 13)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(map)
    mapRef.current = map
    return () => { map.remove(); mapRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const map = mapRef.current; if (!map) return
    map.eachLayer((l) => { if (l instanceof L.Marker || l instanceof L.Circle || l instanceof L.Popup) map.removeLayer(l) })
    if (circle) L.circle([circle.lat, circle.lng], { radius: circle.radius, color: '#1a7f4b', weight: 2, fillColor: '#1a7f4b', fillOpacity: 0.12 }).addTo(map)
    markers.forEach((m) => {
      const icon = L.divIcon({ className: 'leaflet-marker-dot', html: `<span style="background:${m.color};width:18px;height:18px;border-radius:50%;display:block;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] })
      const marker = L.marker([m.lat, m.lng], { icon }).addTo(map)
      if (m.label) marker.bindTooltip(m.label, { permanent: true, direction: 'top', offset: [0, -10] })
      if (onMarkerClick) marker.on('click', () => onMarkerClick(m))
    })
    if (markers.length) {
      const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng]))
      if (circle) bounds.extend([circle.lat, circle.lng])
      map.fitBounds(bounds.pad(0.25))
    } else if (center) {
      map.setView([center.lat, center.lng], 14)
    }
  }, [markers, circle, center, onMarkerClick])
  return <div ref={elRef} style={{ height, width: '100%', borderRadius: bleed ? 0 : 12, overflow: 'hidden', border: bleed ? '0' : '1px solid var(--line, #e5e7eb)', marginInline: bleed ? -16 : 0 }} />
}
