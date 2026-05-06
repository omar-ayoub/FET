export function getSyncErrorMessage(reason: string | null | undefined, t: (key: string) => string): string {
  if (!reason) return t('expenses.sync_error_generic');
  const r = reason.toLowerCase();
  if (r.includes('failed to fetch') || r.includes('network') || r.includes('connection') || r.includes('fetch')) {
    return t('expenses.sync_error_no_connection');
  }
  if (r.includes('401') || r.includes('auth') || r.includes('unauthorized')) {
    return t('expenses.sync_error_auth');
  }
  if (r.includes('500') || r.includes('502') || r.includes('503') || r.includes('server')) {
    return t('expenses.sync_error_server');
  }
  return t('expenses.sync_error_generic');
}
