/**
 * 用户/会员状态（zustand）。
 */
import { create } from 'zustand';
import { loadMembership, isActive, Membership } from '../services/membership';

interface UserStore {
  membership: Membership;
  /** 从本地重新读取会员状态 */
  refresh: () => void;
  /** 支付成功后写入新会员状态 */
  setMembership: (m: Membership) => void;
}

export const useUserStore = create<UserStore>((set) => ({
  membership: loadMembership(),
  refresh: () => set({ membership: loadMembership() }),
  setMembership: (membership) => set({ membership }),
}));

/** 选择器：当前是否为有效会员 */
export function selectIsMember(s: UserStore): boolean {
  return isActive(s.membership);
}
