// 지도: 내 맛집 핀, 새로 추가할 자리(임시 핀), 내 위치, 거리 원, 친구가 보낸 맛집
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, ZoomControl, useMapEvents } from 'react-leaflet';
import { COLORS, LABELS, TAG_ICONS, NO_TAG_ICON, kakaoLink } from '../lib/places.js';

// 동그란 그림 핀. 바탕색은 가본 곳(빨강)/가고 싶은 곳(파랑), 가운데 그림은 음식 종류
function pinIcon(background, emoji, extraClass = '') {
  return L.divIcon({
    className: '',
    html: `<div class="pin ${extraClass}" style="background:${background}">${emoji}</div>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -17]
  });
}
const draftIcon = L.divIcon({
  className: '', html: '<div class="pin pin--draft">＋</div>',
  iconSize: [34, 34], iconAnchor: [17, 17]
});

// 지도를 누르면 onMapClick([위도, 경도])
function ClickCatcher({ onMapClick }) {
  useMapEvents({ click: (e) => onMapClick([e.latlng.lat, e.latlng.lng]) });
  return null;
}

export default function MapView({
  setMap, places, pickIds, markerRefs, myPos, near, draft, shared, onMapClick, onEdit
}) {
  return (
    <MapContainer center={[37.5665, 126.978]} zoom={13} ref={setMap} className="map" zoomControl={false}>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <ZoomControl position="topright" />
      <ClickCatcher onMapClick={onMapClick} />

      {near > 0 && myPos && (
        <Circle center={myPos} radius={near} interactive={false}
          pathOptions={{ color: '#2e9e5b', weight: 1, fillOpacity: 0.06 }} />
      )}

      {places.map(p => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={pinIcon(COLORS[p.status], TAG_ICONS[p.tag] || NO_TAG_ICON, pickIds.has(p.id) ? 'pin--pick' : '')}
          zIndexOffset={pickIds.has(p.id) ? 1000 : 0}
          title={p.name}
          ref={el => { if (el) markerRefs.current[p.id] = el; else delete markerRefs.current[p.id]; }}
        >
          <Popup>
            <div className="popup">
              <strong className="popup__name">{p.name}</strong>
              <span className="popup__meta">
                {LABELS[p.status]}{p.tag ? ` · ${p.tag}` : ''}{p.status === 'visited' && p.rating > 0 ? ` · ${'★'.repeat(p.rating)}` : ''}
              </span>
              {p.memo && <p className="popup__memo">{p.memo}</p>}
              <div className="popup__actions">
                <a className="link" href={kakaoLink(p)} target="_blank" rel="noopener">카카오맵에서 보기</a>
                <button type="button" className="link-button" onClick={() => onEdit(p)}>수정</button>
              </div>
            </div>
          </Popup>
        </Marker>
      ))}

      {shared && shared.map((s, i) => (
        <Marker key={`shared-${i}`} position={[s.lat, s.lng]}
          icon={pinIcon('#1e1b18', TAG_ICONS[s.tag] || NO_TAG_ICON, 'pin--shared')} title={s.name}>
          <Popup>
            <div className="popup">
              <strong className="popup__name">{s.name}</strong>
              <span className="popup__meta">친구 추천{s.tag ? ` · ${s.tag}` : ''}</span>
              {s.memo && <p className="popup__memo">{s.memo}</p>}
            </div>
          </Popup>
        </Marker>
      ))}

      {draft && <Marker position={draft} icon={draftIcon} interactive={false} />}

      {myPos && (
        <CircleMarker center={myPos} radius={8}
          pathOptions={{ color: 'white', weight: 3, fillColor: '#2e9e5b', fillOpacity: 1 }}>
          <Popup>지금 내 위치</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}
