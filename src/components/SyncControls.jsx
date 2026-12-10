import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

// 만료됐거나 이미 쓴 링크로 들어오면 주소 뒤에 #error=… 가 붙는다. 안내를 띄우고 주소는 지운다.
const linkError = (() => {
  if (typeof location === 'undefined' || !/^#(.*&)?error(_description|_code)?=/.test(location.hash)) return '';
  history.replaceState(history.state, '', location.pathname + location.search);
  return '로그인 링크가 만료됐거나 이미 사용됐어요. 링크를 다시 받아 주세요.';
})();

const STATUS = {
  pending: '동기화 대기 중',
  syncing: '동기화 중…',
  synced: '동기화 완료',
  offline: '오프라인이에요. 연결되면 다시 동기화해요.',
  error: '동기화하지 못했어요. 이 기기에 변경사항을 저장했어요.'
};

export default function SyncControls({ account, ready, status, syncNow, deviceCount, copyDevicePlaces }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(linkError);

  async function authenticate(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const address = email.trim();
      // 링크를 누르면 지금 보고 있는 이 주소(로컬이면 localhost, 배포면 github.io)로 돌아온다
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: location.origin + location.pathname }
      });
      if (error) throw error;
      setSentTo(address);
    } catch {
      setMessage('메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      setEmail('');
    } catch {
      setMessage('로그아웃하지 못했어요. 연결 상태를 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  if (!supabase) return null;

  return (
    <details className="notice sync-controls">
      <summary>기기 간 동기화{account && status === 'synced' && ' · 완료'}</summary>
      {!ready && <p className="muted">로그인 상태를 확인하고 있어요.</p>}
      {ready && account && (
        <>
          <p className="muted">{account.email}</p>
          <p role="status">{STATUS[status]}</p>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" disabled={status === 'syncing' || busy} onClick={syncNow}>지금 동기화</button>
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={signOut}>로그아웃</button>
          </div>
          {deviceCount > 0 && (
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={copyDevicePlaces}>
              이 기기의 맛집 {deviceCount}곳 가져오기
            </button>
          )}
        </>
      )}
      {ready && !account && (sentTo ? (
        <>
          <p role="status">{sentTo}로 로그인 링크를 보냈어요. 메일에서 링크를 누르면 로그인돼요.</p>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={() => setSentTo('')}>이메일 다시 입력</button>
          </div>
        </>
      ) : (
        <form className="form-row" onSubmit={authenticate}>
          <label htmlFor="sync-email">다른 기기에서 사용할 이메일</label>
          <input id="sync-email" className="field" type="email" value={email}
            onChange={e => setEmail(e.target.value)} required disabled={busy} autoComplete="email" />
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={busy}>로그인 링크 받기</button>
          </div>
        </form>
      ))}
      {message && <p role="alert">{message}</p>}
    </details>
  );
}
