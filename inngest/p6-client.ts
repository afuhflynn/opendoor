import { serviceCall } from "@/lib/research/serviceClient";

export function p6Call<T>(
  operation: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  return serviceCall<T>("/service/p6", { operation, data });
}

export const NOTIFICATION_EVENT = "opendoor/notification.request";

export function notificationEvents(
  ids: readonly (string | null | undefined)[],
) {
  return ids
    .filter((id): id is string => Boolean(id))
    .map((deliveryId) => ({
      name: NOTIFICATION_EVENT,
      data: { deliveryId },
    }));
}
