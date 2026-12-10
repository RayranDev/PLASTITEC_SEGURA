/** An error that is safe to show to the client. `message` is user-facing text. */
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
