export type PostkeyErrorCode = "INVALID_INPUT" | "UNSUPPORTED_ENVIRONMENT";

/** Every error the SDK throws on purpose. Messages never contain key material or the rejected value. */
export class PostkeyError extends Error {
  override readonly name = "PostkeyError";
  readonly code: PostkeyErrorCode;

  constructor(code: PostkeyErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}
