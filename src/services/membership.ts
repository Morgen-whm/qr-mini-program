/**
 * 会员状态（本地持久化）。真实开通以服务端为准，本地缓存用于快速判定与离线展示。
 */
import Taro from '@tarojs/taro';

const KEY = 'qr_member';

export interface Membership {
  /** 当前套餐 id，null 表示非会员 */
  plan: string | null;
  /** 到期时间(ms 时间戳)，0 表示无 */
  expireAt: number;
}

export const EMPTY_MEMBERSHIP: Membership = { plan: null, expireAt: 0 };

export function loadMembership(): Membership {
  try {
    const raw = Taro.getStorageSync(KEY);
    if (raw && typeof raw.expireAt === 'number') return raw as Membership;
  } catch {
    /* ignore */
  }
  return { ...EMPTY_MEMBERSHIP };
}

export function saveMembership(m: Membership): void {
  Taro.setStorageSync(KEY, m);
}

/** 是否为有效会员 */
export function isActive(m: Membership): boolean {
  return !!m.plan && m.expireAt > Date.now();
}

/**
 * 开通/续费：在现有到期时间(或当前时间，取较大者)基础上叠加天数。
 * 注意：这只是本地开通逻辑，真实场景应由支付回调在服务端执行后下发。
 */
export function grant(days: number, plan: string): Membership {
  const cur = loadMembership();
  const base = Math.max(Date.now(), isActive(cur) ? cur.expireAt : 0);
  const m: Membership = { plan, expireAt: base + days * 24 * 3600 * 1000 };
  saveMembership(m);
  return m;
}
