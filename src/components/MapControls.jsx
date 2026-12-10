// 지도 위에 떠 있는 버튼들: 내 위치(오른쪽 아래), 핀 옮기기 안내, "이 지도 안의 맛집만 보기", 주변 추천 표시
import { useEffect, useRef } from 'react';

export default function MapControls({
  moving, sheetOpen, hasPlaces, mapReady, mapAreaOnly, nearbyCount, nearbySource,
  onLocate, onToggleMapArea, onHideNearby, onPlaceAtCenter, onFinishMoving
}) {
  const pinPrompt = useRef(null);
  useEffect(() => {
    if (moving) pinPrompt.current?.focus();
  }, [moving]);

  return (
    <>
      {/* 지도 앱에서 익숙한 자리(오른쪽 아래)에 둔 내 위치 버튼 */}
      {!moving && (
        <button type="button" className="map-locate" aria-label="내 위치로 지도 이동" onClick={onLocate}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span>내 위치</span>
        </button>
      )}
      <div className={`map-controls${sheetOpen ? ' map-controls--sheet-open' : ''}`}>
        {moving ? (
          <div ref={pinPrompt} className="map-pick" role="group" aria-label="핀 위치 선택" tabIndex={-1}
            onKeyDown={event => { if (event.key === 'Escape') onFinishMoving(); }}>
            <p>지도에서 새 위치를 눌러 주세요.</p>
            <div className="btn-row">
              <button type="button" className="btn btn--primary" onClick={onPlaceAtCenter}>지도 중심에 놓기</button>
              <button type="button" className="btn btn--secondary" onClick={() => onFinishMoving()}>취소</button>
            </div>
          </div>
        ) : (
          <>
            {hasPlaces && (
              <button type="button" className="btn map-controls__area" aria-pressed={mapAreaOnly}
                disabled={!mapReady} onClick={onToggleMapArea}>
                {mapAreaOnly ? '지도 범위 필터 해제' : '이 지도 안의 맛집만 보기'}
              </button>
            )}
            {nearbyCount > 0 && (
              <div className="map-nearby">
                <span role="status">{nearbySource === 'map' ? '지도 중심 추천' : '주변 추천'} {nearbyCount}곳</span>
                <button type="button" className="link-button" onClick={onHideNearby}>추천 핀 숨기기</button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
