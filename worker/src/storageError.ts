/** The configured database could not be used. Callers must surface this, never fall back to temporary storage. */
export class StorageError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'StorageError';
  }
}
