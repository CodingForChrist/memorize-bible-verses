import {
  AwanaBookStorageSchema,
  BibleTranslationStorageSchema,
  FavoriteVerseSchema,
  MemorizedVerseSchema,
  ProfileNameSchema,
  SessionProfileSchema,
  SessionsStorageSchema,
  type AwanaBookForLocalStorage,
  type BibleTranslationForLocalStorage,
  type FavoriteVerse,
  type MemorizedVerse,
  type SessionProfile,
} from "../schemas/session-schema";
import { getLocalStorageItem, setLocalStorageItem } from "./local-storage";

export type {
  FavoriteVerse,
  MemorizedVerse,
  SessionProfile,
} from "../schemas/session-schema";

const sessionsLocalStorageKey = "sessions";
export const DEFAULT_SESSION_ID = "default";
export const DEFAULT_SESSION_NAME = "Player 1";

type SessionsState = {
  activeSessionId: string;
  sessions: SessionProfile[];
};

function createDefaultSession(): SessionProfile {
  return {
    id: DEFAULT_SESSION_ID,
    name: DEFAULT_SESSION_NAME,
    memorizedVerses: [],
    favoriteVerses: [],
  };
}

function createDefaultState(): SessionsState {
  return {
    activeSessionId: DEFAULT_SESSION_ID,
    sessions: [createDefaultSession()],
  };
}

function parseMemorizedVerses(entries: unknown[]): MemorizedVerse[] {
  return entries.flatMap((entry) => {
    const result = MemorizedVerseSchema.safeParse(entry);
    return result.success ? [result.data] : [];
  });
}

function parseFavoriteVerses(entries: unknown[]): FavoriteVerse[] {
  return entries.flatMap((entry) => {
    const result = FavoriteVerseSchema.safeParse(entry);
    return result.success ? [result.data] : [];
  });
}

function isSameFavoriteVerse(
  entry: FavoriteVerse,
  reference: string,
  bibleAbbreviation: string,
) {
  return (
    entry.reference.trim().toLowerCase() === reference.trim().toLowerCase() &&
    entry.bibleAbbreviation.trim().toUpperCase() ===
      bibleAbbreviation.trim().toUpperCase()
  );
}

function parseSessions(entries: unknown[]): SessionProfile[] {
  const sessions: SessionProfile[] = [];
  for (const entry of entries) {
    const result = SessionProfileSchema.safeParse(entry);
    if (!result.success) {
      continue;
    }

    const bibleTranslationResult = BibleTranslationStorageSchema.safeParse(
      result.data.bibleTranslation,
    );
    const awanaBookResult = AwanaBookStorageSchema.safeParse(
      result.data.awanaBook,
    );
    const memorizedVerses = Array.isArray(result.data.memorizedVerses)
      ? parseMemorizedVerses(result.data.memorizedVerses)
      : [];
    const favoriteVerses = Array.isArray(result.data.favoriteVerses)
      ? parseFavoriteVerses(result.data.favoriteVerses)
      : [];

    sessions.push({
      id: result.data.id,
      name: result.data.name,
      bibleTranslation: bibleTranslationResult.success
        ? bibleTranslationResult.data
        : undefined,
      awanaBook: awanaBookResult.success ? awanaBookResult.data : undefined,
      memorizedVerses,
      favoriteVerses,
    });
  }
  return sessions;
}

function readSessionsState(): SessionsState {
  const result = SessionsStorageSchema.safeParse(
    getLocalStorageItem(sessionsLocalStorageKey),
  );
  if (!result.success) {
    return createDefaultState();
  }

  const sessions = parseSessions(result.data.sessions);
  if (sessions.length === 0) {
    return createDefaultState();
  }

  const activeSession = sessions.find(
    (session) => session.id === result.data.activeSessionId,
  );
  return {
    activeSessionId: activeSession?.id ?? sessions[0].id,
    sessions,
  };
}

function writeSessionsState(state: SessionsState) {
  setLocalStorageItem(sessionsLocalStorageKey, state);
}

function updateActiveSession(
  updater: (session: SessionProfile) => SessionProfile,
) {
  const state = readSessionsState();
  const updatedSessions = state.sessions.map((session) =>
    session.id === state.activeSessionId ? updater(session) : session,
  );
  writeSessionsState({
    ...state,
    sessions: updatedSessions,
  });
}

function findActiveSession(state: SessionsState): SessionProfile {
  return (
    state.sessions.find((session) => session.id === state.activeSessionId) ??
    state.sessions[0]
  );
}

function isNameTakenInSessions(
  sessions: SessionProfile[],
  name: string,
  excludeSessionId?: string,
) {
  const normalizedName = name.trim().toLowerCase();
  return sessions.some(
    (session) =>
      session.id !== excludeSessionId &&
      session.name.trim().toLowerCase() === normalizedName,
  );
}

export function getSessions(): SessionProfile[] {
  return readSessionsState().sessions;
}

export function getActiveSession(): SessionProfile {
  return findActiveSession(readSessionsState());
}

export function getActiveSessionDisplayName(): string | undefined {
  const state = readSessionsState();
  const activeSession = findActiveSession(state);
  if (
    state.sessions.length === 1 &&
    activeSession.name === DEFAULT_SESSION_NAME
  ) {
    return;
  }
  return activeSession.name;
}

export function setActiveSession(sessionId: string) {
  const state = readSessionsState();
  const target = state.sessions.find((session) => session.id === sessionId);
  if (!target) {
    return;
  }

  writeSessionsState({
    ...state,
    activeSessionId: target.id,
  });
  return target;
}

export function isSessionNameTaken(name: string, excludeSessionId?: string) {
  return isNameTakenInSessions(getSessions(), name, excludeSessionId);
}

export function createSession(name: string) {
  const parsedName = ProfileNameSchema.safeParse(name);
  if (!parsedName.success) {
    return;
  }
  const trimmedName = parsedName.data;
  const state = readSessionsState();
  if (isNameTakenInSessions(state.sessions, trimmedName)) {
    return;
  }

  const newSession: SessionProfile = {
    id: crypto.randomUUID(),
    name: trimmedName,
    memorizedVerses: [],
    favoriteVerses: [],
  };
  writeSessionsState({
    activeSessionId: newSession.id,
    sessions: [...state.sessions, newSession],
  });
  return newSession;
}

export function renameSession(sessionId: string, name: string) {
  const parsedName = ProfileNameSchema.safeParse(name);
  if (!parsedName.success) {
    return;
  }
  const trimmedName = parsedName.data;
  const state = readSessionsState();
  if (isNameTakenInSessions(state.sessions, trimmedName, sessionId)) {
    return;
  }

  let updatedSession: SessionProfile | undefined;
  const sessions = state.sessions.map((session) => {
    if (session.id !== sessionId) {
      return session;
    }
    updatedSession = { ...session, name: trimmedName };
    return updatedSession;
  });

  if (!updatedSession) {
    return;
  }

  writeSessionsState({
    ...state,
    sessions,
  });
  return updatedSession;
}

export function deleteSession(sessionId: string) {
  const state = readSessionsState();
  if (state.sessions.length <= 1) {
    return false;
  }

  const remainingSessions = state.sessions.filter(
    (session) => session.id !== sessionId,
  );
  if (remainingSessions.length === state.sessions.length) {
    return false;
  }

  const nextActiveId =
    state.activeSessionId === sessionId
      ? remainingSessions[0].id
      : state.activeSessionId;

  writeSessionsState({
    activeSessionId: nextActiveId,
    sessions: remainingSessions,
  });
  return true;
}

export function getBibleTranslationFromLocalStorage() {
  return getActiveSession().bibleTranslation;
}

export function setBibleTranslationInLocalStorage({
  id,
  abbreviation,
}: BibleTranslationForLocalStorage) {
  updateActiveSession((session) => ({
    ...session,
    bibleTranslation: { id, abbreviation },
  }));
}

export function getAwanaBookFromLocalStorage() {
  return getActiveSession().awanaBook;
}

export function setAwanaBookInLocalStorage({
  awanaBookId,
}: AwanaBookForLocalStorage) {
  updateActiveSession((session) => ({
    ...session,
    awanaBook: { awanaBookId },
  }));
}

export function getMemorizedVersesFromLocalStorage(): MemorizedVerse[] {
  return getActiveSession().memorizedVerses;
}

export function setMemorizedVersesInLocalStorage(verses: MemorizedVerse[]) {
  updateActiveSession((session) => ({
    ...session,
    memorizedVerses: verses,
  }));
}

export function clearMemorizedVersesFromLocalStorage() {
  updateActiveSession((session) => ({
    ...session,
    memorizedVerses: [],
  }));
}

export function getFavoriteVersesFromLocalStorage(): FavoriteVerse[] {
  return getActiveSession().favoriteVerses;
}

export function isFavoriteVerse(reference: string, bibleAbbreviation: string) {
  return getFavoriteVersesFromLocalStorage().some((entry) =>
    isSameFavoriteVerse(entry, reference, bibleAbbreviation),
  );
}

export function toggleFavoriteVerse({
  reference,
  bibleAbbreviation,
}: {
  reference: string;
  bibleAbbreviation: string;
}) {
  const trimmedReference = reference.trim();
  const trimmedAbbreviation = bibleAbbreviation.trim();
  if (!trimmedReference || !trimmedAbbreviation) {
    return false;
  }

  let isNowFavorite = false;
  updateActiveSession((session) => {
    const exists = session.favoriteVerses.some((entry) =>
      isSameFavoriteVerse(entry, trimmedReference, trimmedAbbreviation),
    );
    if (exists) {
      isNowFavorite = false;
      return {
        ...session,
        favoriteVerses: session.favoriteVerses.filter(
          (entry) =>
            !isSameFavoriteVerse(entry, trimmedReference, trimmedAbbreviation),
        ),
      };
    }

    isNowFavorite = true;
    return {
      ...session,
      favoriteVerses: [
        ...session.favoriteVerses,
        {
          reference: trimmedReference,
          bibleAbbreviation: trimmedAbbreviation,
          favoritedAt: new Date().toISOString(),
        },
      ],
    };
  });
  return isNowFavorite;
}

export function removeFavoriteVerse({
  reference,
  bibleAbbreviation,
}: {
  reference: string;
  bibleAbbreviation: string;
}) {
  updateActiveSession((session) => ({
    ...session,
    favoriteVerses: session.favoriteVerses.filter(
      (entry) => !isSameFavoriteVerse(entry, reference, bibleAbbreviation),
    ),
  }));
}
