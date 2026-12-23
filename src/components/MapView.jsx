import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePhotoUrl } from '../lib/photos.js';
import { sharePhotoSrc } from '../lib/share.js';
import { track } from '../lib/metrics.js';
import { COLORS, LABELS, TAG_ICONS, NO_TAG_ICON, formatDistance, kakaoLink, directionsLink, tagFromCategory } from '../lib/places.js';

const toPosition = latLng => [latLng.getLat(), latLng.getLng()];
const sharedMarkerKey = index => `shared-${index}`;

function useKakaoMap(container) {
  const [map, setMap] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = container.current;
    const maps = window.kakao?.maps;
    if (!maps) {
      setFailed(true);
      return;
    }

    let disposed = false;
    let resize;
    const timeout = setTimeout(() => {
      disposed = true;
      setFailed(true);
    }, 10000);

    maps.load(() => queueMicrotask(() => {
      if (disposed) return;
      clearTimeout(timeout);
      const native = new maps.Map(node, {
        center: new maps.LatLng(37.5665, 126.978),
        level: 7,
        keyboardShortcuts: true
      });
      resize = new ResizeObserver(() => native.relayout());
      resize.observe(node);
      setMap({ maps, native });
    }));

    return () => {
      disposed = true;
      clearTimeout(timeout);
      resize?.disconnect();
      node.replaceChildren();
    };
  }, [container]);

  return { map, failed };
}

function MapOverlay({ map: { maps, native }, position: [lat, lng], children, yAnchor = 0.5, zIndex = 1, clickable = true, keepVisible = false }) {
  const [host] = useState(() => document.createElement('div'));

  useEffect(() => {
    const overlay = new maps.CustomOverlay({
      map: native, position: new maps.LatLng(lat, lng), content: host,
      xAnchor: 0.5, yAnchor, zIndex, clickable
    });
    return () => overlay.setMap(null);
  }, [maps, native, lat, lng, host, yAnchor, zIndex, clickable]);

  useEffect(() => {
    if (!keepVisible) return;
    const frame = requestAnimationFrame(() => {
      const viewport = host.closest('.map')?.getBoundingClientRect();
      if (!viewport) return;
      const popup = host.getBoundingClientRect();
      const dx = Math.max(0, popup.right - viewport.right + 12) + Math.min(0, popup.left - viewport.left - 12);
      const dy = Math.max(0, popup.bottom - viewport.bottom + 24) + Math.min(0, popup.top - viewport.top - 12);
      if (dx || dy) native.panBy(dx, dy);
    });
    return () => cancelAnimationFrame(frame);
  }, [keepVisible, host, lat, lng, native]);

  return createPortal(children, host);
}

function DistanceCircle({ map: { maps, native }, position: [lat, lng], radius }) {
  useEffect(() => {
    const circle = new maps.Circle({
      map: native, center: new maps.LatLng(lat, lng), radius,
      strokeColor: '#2e9e5b', strokeWeight: 1, strokeOpacity: 1,
      fillColor: '#2e9e5b', fillOpacity: 0.06
    });
    return () => circle.setMap(null);
  }, [maps, native, lat, lng, radius]);
  return null;
}

// 말풍선 맨 위 사진 (없으면 아무것도 안 그림)
function PopupPhoto({ id }) {
  const url = usePhotoUrl(id);
  return url ? <img className="popup__photo" src={url} alt="" /> : null;
}

export default function MapView({
  setMap, places, pickIds, myPos, near, draft, addSpot, onAddHere, onCancelAdd, shared, nearby, onMapClick, onEdit, onNearbySave
}) {
  const container = useRef(null);
  const { map, failed } = useKakaoMap(container);
  const [active, setActive] = useState(null);
  useEffect(() => { if (active) track('detail'); }, [active]);

  useEffect(() => {
    if (!map) return;
    const { maps, native } = map;
    const latLng = ([lat, lng]) => new maps.LatLng(lat, lng);
    setMap({
      moveTo(position, level) {
        native.jump(latLng(position), level);
      },
      fitPositions(positions, { minLevel = 1, top = 40 } = {}) {
        if (!positions.length) return;
        const bounds = new maps.LatLngBounds();
        positions.forEach(position => bounds.extend(latLng(position)));
        native.setBounds(bounds, top, 40, 40, 40);
        if (native.getLevel() < minLevel) native.setLevel(minLevel);
      },
      fitRadius(position, radius) {
        const circle = new maps.Circle({ center: latLng(position), radius });
        native.setBounds(circle.getBounds(), 40, 40, 40, 40);
      },
      getCenter: () => toPosition(native.getCenter()),
      getBounds() {
        const bounds = native.getBounds();
        return { contains: position => bounds.contain(latLng(position)) };
      },
      onIdle(handler) {
        maps.event.addListener(native, 'idle', handler);
        return () => maps.event.removeListener(native, 'idle', handler);
      },
      openPlace: placeId => setActive({ placeId }),
      openSharedPlace: index => setActive({ key: sharedMarkerKey(index) }),
      closePopup: () => setActive(null)
    });
    return () => setMap(null);
  }, [map, setMap]);

  const nearbyIds = new Set(nearby.map(({ result }) => String(result.id)));
  const markers = places.filter(place => !nearbyIds.has(String(place.kakaoId))).map(p => ({
    key: `saved-${p.id}`, placeId: p.id, position: [p.lat, p.lng], name: p.name,
    color: COLORS[p.status], tag: p.tag, style: pickIds.has(p.id) ? 'pin--pick' : '',
    zIndex: pickIds.has(p.id) ? 3 : 1,
    content: (
      <div className="popup">
        <PopupPhoto id={p.id} />
        <strong className="popup__name">{p.name}</strong>
        <span className="popup__meta">
          {LABELS[p.status]}{p.tag ? ` · ${p.tag}` : ''}{p.status === 'visited' && p.rating > 0 ? ` · ${'★'.repeat(p.rating)}` : ''}
        </span>
        {p.memo && <p className="popup__memo">{p.memo}</p>}
        <div className="popup__actions">
          <a className="link" href={directionsLink(p)} target="_blank" rel="noopener">길찾기</a>
          <a className="link" href={kakaoLink(p)} target="_blank" rel="noopener">카카오맵에서 보기</a>
          <button type="button" className="link-button" onClick={() => onEdit(p)}>수정</button>
        </div>
      </div>
    )
  }));

  for (const { result, saved, source } of nearby) {
    const address = result.road_address_name || result.address_name;
    markers.push({
      key: `nearby-${result.id}`, placeId: saved?.id,
      position: [Number(result.y), Number(result.x)], name: `주변 추천 ${result.place_name}`,
      color: '#087770', tag: saved?.tag || tagFromCategory(result.category_name), style: 'pin--nearby', zIndex: 4,
      content: (
        <div className="popup">
          <strong className="popup__name">{result.place_name}</strong>
          <span className="popup__meta">
            {source === 'map' ? '지도 중심에서' : '내 위치에서'} {formatDistance(result.distanceMeters)}
            {saved ? ` · ${LABELS[saved.status]}` : ''}
          </span>
          {address && <span className="popup__meta">{address}</span>}
          <div className="popup__actions">
            <a className="link" href={kakaoLink({ kakaoId: result.id })} target="_blank" rel="noopener">카카오맵</a>
            {saved ? (
              <button type="button" className="link-button" onClick={() => onEdit(saved)}>수정</button>
            ) : (
              <button type="button" className="link-button" onClick={() => onNearbySave(result)}>가고 싶은 곳에 저장</button>
            )}
          </div>
        </div>
      )
    });
  }

  shared?.forEach((s, i) => markers.push({
    key: sharedMarkerKey(i), position: [s.lat, s.lng], name: s.name, color: '#1e1b18', tag: s.tag,
    content: (
      <div className="popup">
        {s.photo && <img className="popup__photo" src={sharePhotoSrc(s.photo)} alt="친구가 보낸 메뉴 사진" />}
        <strong className="popup__name">{s.name}</strong>
        <span className="popup__meta">친구 추천{s.tag ? ` · ${s.tag}` : ''}</span>
        {s.memo && <p className="popup__memo">{s.memo}</p>}
      </div>
    )
  }));
  if (myPos) markers.push({
    key: 'location', position: myPos, name: '지금 내 위치', style: 'pin--location', zIndex: 0,
    content: <span>지금 내 위치</span>
  });

  const selected = active && markers.find(marker => active.placeId ? marker.placeId === active.placeId : marker.key === active.key);
  const popupPosition = selected?.position || addSpot;
  const closePopup = () => {
    setActive(null);
    if (addSpot) onCancelAdd();
  };

  useEffect(() => {
    if (!map) return;
    const { maps, native } = map;
    function handleClick(event) {
      if (document.querySelector('details.more[open]')) return;
      if (selected || addSpot) {
        setActive(null);
        if (addSpot) onCancelAdd();
      } else {
        setActive(null);
        onMapClick(toPosition(event.latLng));
      }
    }
    maps.event.addListener(native, 'click', handleClick);
    return () => maps.event.removeListener(native, 'click', handleClick);
  }, [map, selected, addSpot, onCancelAdd, onMapClick]);

  return (
    <>
      <div ref={container} className="map" />
      {failed && <div className="map-status" role="status">
        <p>카카오맵을 불러오지 못했어요.</p>
        <button type="button" className="btn btn--secondary" onClick={() => location.reload()}>다시 불러오기</button>
      </div>}
      {map && (
        <>
          <div className="map-zoom" role="group" aria-label="지도 확대와 축소">
            <button type="button" aria-label="지도 확대" onClick={() => map.native.setLevel(map.native.getLevel() - 1)}>＋</button>
            <button type="button" aria-label="지도 축소" onClick={() => map.native.setLevel(map.native.getLevel() + 1)}>−</button>
          </div>
          {near > 0 && myPos && <DistanceCircle map={map} position={myPos} radius={near} />}
          {markers.map(marker => (
            <MapOverlay key={marker.key} map={map} position={marker.position} zIndex={marker.zIndex}>
              <button type="button" className={`pin ${marker.style || ''}`} style={{ background: marker.color }}
                aria-label={marker.name} title={marker.name} aria-expanded={selected === marker} onClick={() => {
                  if (addSpot) onCancelAdd();
                  setActive(selected === marker ? null : { key: marker.key });
                }}>
                {marker.key !== 'location' && (TAG_ICONS[marker.tag] || NO_TAG_ICON)}
              </button>
            </MapOverlay>
          ))}
          {/* 새로 추가할 자리: 끝이 그 위치를 가리키는 빨간 물방울 핀 + 바닥에서 퍼지는 원 */}
          {draft && <MapOverlay map={map} position={draft} yAnchor={1} zIndex={6} clickable={false}>
            <span className="draft-pin" aria-hidden="true">
              <span className="draft-pin__ring" />
              <span className="draft-pin__head"><span>＋</span></span>
            </span>
          </MapOverlay>}
          {popupPosition && <MapOverlay map={map} position={popupPosition} yAnchor={1} zIndex={7} keepVisible>
            <div className={`map-balloon${selected ? ' map-balloon--pin' : ''}`} onKeyDown={event => {
              if (event.key === 'Escape') closePopup();
            }}>
              <button type="button" className="map-balloon__close" aria-label="지도 말풍선 닫기" onClick={closePopup}>×</button>
              {selected ? selected.content : (
                <div className="add-here">
                  <p>이 위치에 맛집을 추가할까요?</p>
                  <button type="button" className="btn btn--primary" onClick={() => onAddHere(addSpot)}>여기에 맛집 추가</button>
                </div>
              )}
            </div>
          </MapOverlay>}
        </>
      )}
    </>
  );
}
