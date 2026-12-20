// Module-level store for portfolio File objects during onboarding.
// sessionStorage can't hold binary File objects, so we keep them here.
// These are cleared after account creation or on page refresh.
let _files: File[] = [];

// Password must never enter sessionStorage / localStorage / cookies (clear-text storage).
// Keep it in memory only for the active onboarding session.
let _pendingSignupPassword: string | null = null;

export function setPendingPortfolioFiles(files: File[]) {
  _files = [...files];
}

export function getPendingPortfolioFiles(): File[] {
  return _files;
}

export function clearPendingPortfolioFiles() {
  _files = [];
}

export function setPendingSignupPassword(password: string) {
  _pendingSignupPassword = password;
}

export function getPendingSignupPassword(): string | null {
  return _pendingSignupPassword;
}

export function clearPendingSignupPassword() {
  _pendingSignupPassword = null;
}
