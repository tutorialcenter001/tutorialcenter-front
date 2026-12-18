import axios from "axios";

const DEFAULT_API_BASE =
  process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test";

export function resolveApiBaseUrl(overrideUrl) {
  return String(overrideUrl || DEFAULT_API_BASE).replace(/\/+$/, "");
}

export function resolveAuthToken(overrideToken) {
  if (overrideToken) return overrideToken;
  if (typeof window === "undefined") return undefined;
  return (
    localStorage.getItem("student_token") ||
    localStorage.getItem("guardian_token") ||
    localStorage.getItem("token") ||
    undefined
  );
}

/**
 * Persist student/course/subject selection in the database before opening Paystack
 * so webhook or callback verification never loses JAMB subjects if metadata is stripped.
 */
export async function initiatePaystackTransaction({
  apiBaseUrl,
  payload,
  token,
}) {
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);
  const authToken = resolveAuthToken(token);
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await axios.post(
      `${baseUrl}/api/payments/paystack/initiate`,
      payload,
      { headers, timeout: 25000 }
    );
    return response.data;
  } catch (err) {
    const validation = Object.values(err?.response?.data?.errors || {})
      .flat()
      .join(" ");
    const message =
      validation ||
      err?.response?.data?.message ||
      err?.message ||
      "Could not prepare payment session. Please retry.";
    throw new Error(message);
  }
}
