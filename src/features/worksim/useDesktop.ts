import { useEffect, useState } from 'react';

/** 實作題只開放電腦作答：畫面寬度至少 1024px */
const Q = '(min-width: 1024px)';
export function useDesktop() {
  const [ok, setOk] = useState(() => typeof window === 'undefined' || window.matchMedia(Q).matches);
  useEffect(() => {
    const m = window.matchMedia(Q);
    const on = () => setOk(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return ok;
}
