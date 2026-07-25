/**
 * 用户/会员状态（zustand）。
 * 会员是否有效以服务端校验结果为准，见 services/membership。
 */
import { create } from 'zustand';
import {
  Membership,
  EMPTY_MEMBERSHIP,
  loadCache,
  verifyMembership,
  canUsePremium,
  needsVerify,
} from '../services/membership';

interface UserStore {
  membership: Membership;
  /** 向服务端校验会员状态；force 为 true 时忽略 TTL 强制校验 */
  verify: (force?: boolean) => Promise<void>;
  /** 支付成功后直接写入已校验状态 */
  setMembership: (m: Membership) => void;
}

export const useUserStore = create<UserStore>((set, get) => ({
  // 首屏先用缓存展示到期时间等信息，但 status 为 unknown，不具备解锁能力
  membership: loadCache(),

  verify: async (force = false) => {
    const cur = get().membership;
    if (!force && !needsVerify(cur)) return;
    if (cur.status === 'verifying') return;

    set({ membership: { ...cur, status: 'verifying', error: undefined } });
    try {
      set({ membership: await verifyMembership() });
    } catch (e: any) {
      // 失败按非会员处理，但保留缓存里的展示信息并标记 error，
      // 便于 UI 提示「网络异常，会员状态待确认」而不是直接说你不是会员
      set({
        membership: {
          ...EMPTY_MEMBERSHIP,
          plan: cur.plan,
          expireAt: cur.expireAt,
          status: 'error',
          error: e?.message || '校验失败',
        },
      });
    }
  },

  setMembership: (membership) => set({ membership }),
}));

/** 选择器：是否可使用会员权益（服务端已校验且未过期） */
export function selectIsMember(s: UserStore): boolean {
  return canUsePremium(s.membership);
}

/** 选择器：会员校验状态，供 UI 区分「非会员」与「校验失败」 */
export function selectMembershipStatus(s: UserStore) {
  return s.membership.status;
}
