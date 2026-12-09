import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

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
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function authenticate(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (sentTo) {
        const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' });
        if (error) throw error;
        setSentTo('');
        setCode('');
      } else {
        const address = email.trim();
        const { error } = await supabase.auth.signInWithOtp({ email: address });
        if (error) throw error;
        setSentTo(address);
      }
    } catch {
      setMessage(sentTo ? '코드가 맞는지 확인하거나 새 코드를 요청해 주세요.' : '코드를 보내지 못했어요. 잠시 후 다시 시도해 주세요.');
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

  return (
    <details className="notice sync-controls">
      <summary>기기 간 동기화{account && status === 'synced' && ' · 완료'}</summary>
      {!supabase && <p className="muted">동기화 서버가 연결되면 같은 계정으로 여러 기기에서 기록을 볼 수 있어요.</p>}
      {supabase && !ready && <p className="muted">로그인 상태를 확인하고 있어요.</p>}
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
      {supabase && ready && !account && (
        <form className="form-row" onSubmit={authenticate}>
          {sentTo ? (
            <>
              <label htmlFor="sync-code">{sentTo}로 보낸 인증 코드</label>
              <input id="sync-code" className="field" value={code} onChange={e => setCode(e.target.value)}
                required disabled={busy} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" />
            </>
          ) : (
            <>
              <label htmlFor="sync-email">다른 기기에서 사용할 이메일</label>
              <input id="sync-email" className="field" type="email" value={email}
                onChange={e => setEmail(e.target.value)} required disabled={busy} autoComplete="email" />
            </>
          )}
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={busy}>{sentTo ? '로그인' : '인증 코드 받기'}</button>
            {sentTo && <button type="button" className="btn btn--secondary" disabled={busy}
              onClick={() => { setSentTo(''); setCode(''); setMessage(''); }}>이메일 다시 입력</button>}
          </div>
        </form>
      )}
      {message && <p role="alert">{message}</p>}
    </details>
  );
}
