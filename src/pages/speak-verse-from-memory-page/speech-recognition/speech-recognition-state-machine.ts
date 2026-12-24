import { logger } from "../../../services/logger";
import {
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionState,
} from "./speech-recognition-types";

const {
  INITIAL,
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

const ACTIVE_STATES: ReadonlySet<SpeechRecognitionState> = new Set([
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
]);

const VALID_TRANSITIONS: Record<
  SpeechRecognitionState,
  ReadonlySet<SpeechRecognitionState>
> = {
  [INITIAL]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [WAITING_FOR_MICROPHONE_ACCESS]: new Set([
    WAITING_FOR_FIRST_SPEECH_INPUT,
    LISTENING,
    STOPPING,
    REJECTED,
    DESTROYED,
  ]),
  [WAITING_FOR_FIRST_SPEECH_INPUT]: new Set([
    LISTENING,
    STOPPING,
    REJECTED,
    DESTROYED,
  ]),
  [LISTENING]: new Set([STOPPING, RESOLVED, REJECTED, DESTROYED]),
  [STOPPING]: new Set([RESOLVED, REJECTED, DESTROYED]),
  [RESOLVED]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [REJECTED]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [DESTROYED]: new Set(),
};

export class SpeechRecognitionStateMachine {
  #state: SpeechRecognitionState = INITIAL;
  #onTransition: (nextState: SpeechRecognitionState) => void;

  constructor(onTransition: (nextState: SpeechRecognitionState) => void) {
    this.#onTransition = onTransition;
  }

  get state() {
    return this.#state;
  }

  get isActive() {
    return ACTIVE_STATES.has(this.#state);
  }

  get isDestroyed() {
    return this.#state === DESTROYED;
  }

  transitionTo(nextState: SpeechRecognitionState) {
    if (this.#state === nextState) {
      return false;
    }

    if (!VALID_TRANSITIONS[this.#state].has(nextState)) {
      logger.warn({
        message: "Ignored invalid speech recognition state transition",
        payload: { from: this.#state, to: nextState },
      });
      return false;
    }

    this.#state = nextState;
    this.#onTransition(nextState);
    return true;
  }
}
