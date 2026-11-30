const isSafeInternalPath = (value: string) =>
  value.startsWith("/") && !value.startsWith("//") && !/[\\\u0000-\u001f\u007f]/.test(value);

export const getSafeRedirectPath = (
  redirectTo?: string | null,
  fallback = "/"
) => {
  if (!redirectTo) {
    return fallback;
  }

  return isSafeInternalPath(redirectTo) ? redirectTo : fallback;
};
