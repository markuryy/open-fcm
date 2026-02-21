export class FcmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FcmError";
  }
}
