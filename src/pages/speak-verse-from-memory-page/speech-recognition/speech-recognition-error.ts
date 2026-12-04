type CustomErrorCode = "not-supported" | "in-use" | "destroyed";

type SpeechRecognitionErrorOptions = {
  code: SpeechRecognitionErrorCode | CustomErrorCode;
  message?: string;
};

export class SpeechRecognitionError extends Error {
  public readonly code: SpeechRecognitionErrorOptions["code"];

  constructor({ code, message }: SpeechRecognitionErrorOptions) {
    super(message || `Speech recognition failed with error: ${code}`);
    this.name = "SpeechRecognitionError";
    this.code = code;
    Object.setPrototypeOf(this, SpeechRecognitionError.prototype);
  }
}
