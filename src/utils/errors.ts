/**
 * Errors carry a user-facing code; screens translate the code, never the raw message.
 * Stack traces and provider messages are logged in development only.
 */
export type AppErrorCode =
  | 'offline'
  | 'timeout'
  | 'rate_limited'
  | 'provider_not_configured'
  | 'provider_auth'
  | 'provider_unavailable'
  | 'invalid_response'
  | 'camera_unavailable'
  | 'permission_denied'
  | 'ocr_failed'
  | 'ocr_unavailable'
  | 'no_text_found'
  | 'label_not_found'
  | 'barcode_not_found'
  | 'image_too_large'
  | 'image_unreadable'
  | 'database'
  | 'incomplete_nutrition'
  | 'validation'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly cause?: unknown;
  readonly retryable: boolean;
  /**
   * Short reason from an external service (model, HTTP status, the service's own message),
   * safe to show under the translated error so a failure can be understood and reported.
   * Never contains keys or personal data.
   */
  readonly detail?: string;

  constructor(code: AppErrorCode, message?: string, options: { cause?: unknown; retryable?: boolean; detail?: string } = {}) {
    super(message ?? code);
    this.name = 'AppError';
    this.code = code;
    this.cause = options.cause;
    this.detail = options.detail;
    this.retryable = options.retryable ?? ['offline', 'timeout', 'rate_limited', 'provider_unavailable'].includes(code);
  }
}

export function toAppError(error: unknown, fallback: AppErrorCode = 'unknown'): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error && error.name === 'AbortError') return new AppError('timeout', error.message, { cause: error });
  if (error instanceof TypeError && /network|fetch/i.test(error.message)) {
    return new AppError('offline', error.message, { cause: error });
  }
  return new AppError(fallback, error instanceof Error ? error.message : String(error), { cause: error });
}

export function logError(scope: string, error: unknown): void {
  if (__DEV__) {
    console.warn(`[${scope}]`, error);
  }
}
