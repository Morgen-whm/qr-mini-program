/**
 * 会员状态（客户端）。
 *
 * 核心原则：**服务端是唯一权威**。
 *  - 是否会员由云函数返回的 active 决定，客户端不自己比较到期时间
 *    （否则用户改设备时间就能延长会员）。
 *  - 本地缓存只用于「离线展示」，绝不用于解锁权益：
 *    解锁必须依据本次会话内一次成功的服务端校验（见 status === 'verified'）。
 *  - 校验失败时按非会员处理（fail closed），但 UI 会区分「非会员」与「校验失败」，
 *    避免真付费用户被当成白嫖用户。
 */
import Taro from '@tarojs/taro';
import { FEATURES } from '../config/features';

const CACHE_KEY = 'qr_member_cache';

/** 校验结果的有效期：超过则需重新向服务端确认 */
export const VERIFY_TTL = 5 * 60 * 1000;

export type MembershipStatus = 'unknown' | 'verifying' | 'verified' | 'error';

export interface Membership {
  status: MembershipStatus;
  /** 仅当 status === 'verified' 时可信；用于权益判定 */
  active: boolean;
  /** 套餐 id，仅展示用 */
  plan: string | null;
  /** 到期时间(ms)，仅展示用 */
  expireAt: number;
  /** 最近一次成功校验的本地时刻 */
  checkedAt: number;
  /** 校验失败原因（status === 'error' 时有值） */
  error?: string;
}

export const EMPTY_MEMBERSHIP: Membership = {
  status: 'unknown',
  active: false,
  plan: null,
  expireAt: 0,
  checkedAt: 0,
};

/**
 * 权益判定的唯一入口。
 * 必须同时满足：服务端校验成功、结果未过期、active 为真。
 */
export function canUsePremium(m: Membership): boolean {
  return (
    m.status === 'verified' &&
    m.active &&
    Date.now() - m.checkedAt < VERIFY_TTL
  );
}

/** 是否需要（重新）向服务端校验 */
export function needsVerify(m: Membership): boolean {
  if (m.status === 'unknown' || m.status === 'error') return true;
  if (m.status === 'verifying') return false;
  return Date.now() - m.checkedAt >= VERIFY_TTL;
}

/** 读取缓存（仅用于首屏展示，status 一律降级为 unknown，不能直接解锁） */
export function loadCache(): Membership {
  try {
    const raw = Taro.getStorageSync(CACHE_KEY);
    if (raw && typeof raw.expireAt === 'number') {
      return {
        ...EMPTY_MEMBERSHIP,
        plan: raw.plan ?? null,
        expireAt: raw.expireAt,
        // 关键：缓存不带 verified 状态，避免篡改缓存即可解锁
        status: 'unknown',
        active: false,
      };
    }
  } catch {
    /* ignore */
  }
  return { ...EMPTY_MEMBERSHIP };
}

function saveCache(m: Membership): void {
  try {
    Taro.setStorageSync(CACHE_KEY, { plan: m.plan, expireAt: m.expireAt });
  } catch {
    /* 缓存失败不影响主流程 */
  }
}

/** 服务端返回的会员视图 */
interface ServerMembership {
  active: boolean;
  plan: string | null;
  expireAt: number;
  serverTime: number;
}

/**
 * 向服务端校验会员状态。
 * 演示模式(mockPay)下读取本地模拟状态，仅用于无商户号时体验流程。
 */
export async function verifyMembership(): Promise<Membership> {
  if (FEATURES.mockPay) {
    return verifyMock();
  }

  const res = await Taro.cloud.callFunction({
    name: 'membership',
    data: { action: 'get' },
  });
  const result = res.result as { ok?: boolean; membership?: ServerMembership } | undefined;
  if (!result || !result.ok || !result.membership) {
    throw new Error('会员状态校验失败');
  }

  const s = result.membership;
  const m: Membership = {
    status: 'verified',
    active: !!s.active,
    plan: s.plan ?? null,
    expireAt: Number(s.expireAt) || 0,
    checkedAt: Date.now(),
  };
  saveCache(m);
  return m;
}

// —— 以下仅用于演示模式（mockPay），上线走真实云函数后不会执行 ——

const MOCK_KEY = 'qr_member_mock';

/** 演示模式：把「已开通」记在本地，模拟服务端返回 */
export function mockGrant(days: number, plan: string): Membership {
  const prev = Taro.getStorageSync(MOCK_KEY) as { expireAt?: number } | '' | null;
  const prevExpire = prev && typeof prev.expireAt === 'number' ? prev.expireAt : 0;
  const base = Math.max(Date.now(), prevExpire);
  const expireAt = base + days * 24 * 3600 * 1000;
  Taro.setStorageSync(MOCK_KEY, { plan, expireAt });
  const m: Membership = {
    status: 'verified',
    active: true,
    plan,
    expireAt,
    checkedAt: Date.now(),
  };
  saveCache(m);
  return m;
}

function verifyMock(): Membership {
  const raw = Taro.getStorageSync(MOCK_KEY) as { plan?: string; expireAt?: number } | '' | null;
  const expireAt = raw && typeof raw.expireAt === 'number' ? raw.expireAt : 0;
  const active = expireAt > Date.now();
  const m: Membership = {
    status: 'verified',
    active,
    plan: active ? raw && raw.plan ? raw.plan : null : null,
    expireAt,
    checkedAt: Date.now(),
  };
  saveCache(m);
  return m;
}
