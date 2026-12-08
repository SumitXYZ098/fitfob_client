export interface NotificationRouteTarget {
  pathname: string;
  params?: Record<string, string>;
  dedupeKey?: string;
  isCheckinVisit: boolean;
}

let pendingTarget: NotificationRouteTarget | null = null;
const handledKeys = new Set<string>();
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

function recordHandledKey(key?: string): boolean {
  if (!key) return true;
  if (handledKeys.has(key)) return false;
  handledKeys.add(key);
  if (handledKeys.size > 50) {
    const first = handledKeys.values().next().value;
    if (first) handledKeys.delete(first);
  }
  return true;
}

export function extractNotificationData(payload: any): Record<string, any> {
  if (!payload) return {};
  if (payload?.notification?.request?.content?.data) {
    return payload.notification.request.content.data;
  }
  if (payload?.request?.content?.data) {
    return payload.request.content.data;
  }
  if (payload?.data && typeof payload.data === 'object') {
    return payload.data;
  }
  return typeof payload === 'object' ? payload : {};
}

export function extractNotificationIdentifier(payload: any): string {
  return String(
    payload?.messageId ||
      payload?.notification?.request?.identifier ||
      payload?.request?.identifier ||
      ''
  ).trim();
}

export function resolveClientNotificationTarget(
  payload: any
): NotificationRouteTarget | null {
  const data = extractNotificationData(payload);
  const msgId = extractNotificationIdentifier(payload);

  const type = String(data?.type || '').trim().toUpperCase();
  const screen = String(data?.screen || '').trim();
  const route = String(data?.route || '').trim();

  const isCheckinVisit =
    type === 'QR_CHECKIN_SUCCESS' ||
    screen === 'VisitScreen' ||
    route === '/(tabs)/transactions';

  if (isCheckinVisit) {
    const checkinId = data?.checkinId ? String(data.checkinId).trim() : '';
    const checkinTime = data?.checkinTime ? String(data.checkinTime).trim() : '';
    const uniqueSuffix = checkinId || checkinTime || msgId;
    const params: Record<string, string> = {
      tab: String(data?.tab || 'visits'),
      refreshTs: String(Date.now()),
    };
    if (checkinId) {
      params.checkinId = checkinId;
    }

    return {
      pathname: '/(tabs)/transactions',
      params,
      dedupeKey: uniqueSuffix ? `visit:${uniqueSuffix}` : undefined,
      isCheckinVisit: true,
    };
  }

  if (screen === 'QRScreen' || type === 'MEMBERSHIP_APPROVED') {
    return {
      pathname: '/(tabs)/scan',
      dedupeKey: msgId ? `qr:${msgId}` : undefined,
      isCheckinVisit: false,
    };
  }

  if (screen === 'GymDetailScreen' || type === 'MEMBERSHIP_REJECTED') {
    const gymId = String(data?.gymId || data?.clubId || '').trim();
    if (gymId) {
      return {
        pathname: '/gym/gym-detail',
        params: { id: gymId },
        dedupeKey: msgId ? `gym:${gymId}:${msgId}` : undefined,
        isCheckinVisit: false,
      };
    }
    return {
      pathname: '/(tabs)/membership',
      dedupeKey: msgId ? `membership:${msgId}` : undefined,
      isCheckinVisit: false,
    };
  }

  if (route.startsWith('/')) {
    const gymId = String(data?.gymId || data?.clubId || '').trim();
    return {
      pathname: route,
      params: route === '/gym/gym-detail' && gymId ? { id: gymId } : undefined,
      dedupeKey: msgId ? `route:${route}:${msgId}` : undefined,
      isCheckinVisit: false,
    };
  }

  return null;
}

export function queueNotificationTarget(target: NotificationRouteTarget | null): boolean {
  if (!target) return false;
  if (!recordHandledKey(target.dedupeKey)) return false;
  pendingTarget = target;
  notifySubscribers();
  return true;
}

export function hasPendingNotificationTarget(): boolean {
  return Boolean(pendingTarget);
}

export function consumePendingNotificationTarget(): NotificationRouteTarget | null {
  const current = pendingTarget;
  pendingTarget = null;
  return current;
}

export function subscribePendingNotificationTarget(listener: () => void): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}
