import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Access } from './types';
import { createLocalStore } from './storage';

/**
 * 使用者身分。第一版只有訪客；會員登入、付費方案上線時，
 * 換掉 AuthProvider 的實作即可，各頁面一律透過 useAuth() 與 canUse() 判斷。
 */
export interface User {
  id: string;
  kind: 'guest' | 'member';
  displayName: string;
  plan: 'free' | 'paid';
}

interface AuthState {
  user: User;
  canUse: (access: Access) => boolean;
  /** 會員功能上線前為 false：導覽不顯示帳號入口，也沒有帳號頁 */
  accountsEnabled: boolean;
}

const AuthContext = createContext<AuthState | null>(null);
const store = createLocalStore('auth');

function guestId(): string {
  let id = store.get<string>('guestId', '');
  if (!id) {
    id = `guest-${Math.random().toString(36).slice(2, 10)}`;
    store.set('guestId', id);
  }
  return id;
}

export function canUseWith(user: User, access: Access): boolean {
  if (access === 'free') return true;
  if (access === 'member') return user.kind === 'member';
  return user.kind === 'member' && user.plan === 'paid';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useMemo<AuthState>(() => {
    const user: User = { id: guestId(), kind: 'guest', displayName: '訪客', plan: 'free' };
    return { user, canUse: (a) => canUseWith(user, a), accountsEnabled: false };
  }, []);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth 必須在 AuthProvider 裡使用');
  return v;
}
