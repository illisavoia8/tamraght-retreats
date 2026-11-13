export const REQUEST_STATUSES = [
  "NEW",
  "CONTACTED",
  "IN_REVIEW",
  "APPROVED",
  "DECLINED",
  "CONFIRMED",
  "CLOSED",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
  DECLINED: "Declined",
  CONFIRMED: "Confirmed",
  CLOSED: "Closed",
};

export function isRequestStatus(value: string): value is RequestStatus {
  return (REQUEST_STATUSES as readonly string[]).includes(value);
}

export const OPEN_REQUEST_STATUSES: RequestStatus[] = [
  "NEW",
  "CONTACTED",
  "IN_REVIEW",
  "APPROVED",
  "CONFIRMED",
];
