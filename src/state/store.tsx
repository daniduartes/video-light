import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import { translate, type Locale, type MsgKey } from '../i18n/messages';
import type { Flag, LightSettings, Modifier, UserLook } from './types';
import { defaultSettings, newLookId } from './presets';
import { normalizeSettings, snapshotSettings } from './storage';

const STORAGE_KEY = 'video-light:v1';

interface State {
  settings: LightSettings;
  looks: UserLook[];
  locale: Locale;
  coachDismissed: boolean;
  keepAwake: boolean;
}

type Action =
  | { type: 'settings'; patch: Partial<LightSettings>; transition?: boolean }
  | { type: 'modifier'; patch: Partial<Modifier> }
  | { type: 'flag'; index: 0 | 1 | 2 | 3; patch: Partial<Flag> }
  | { type: 'look'; settings: LightSettings }
  | { type: 'saveLook'; name: string }
  | { type: 'deleteLook'; id: string }
  | { type: 'importLooks'; looks: UserLook[] }
  | { type: 'locale'; locale: Locale }
  | { type: 'dismissCoach' }
  | { type: 'keepAwake'; on: boolean }
  | { type: 'reset' };

interface StoreValue {
  state: State;
  dispatch: Dispatch<Action>;
  t: (key: MsgKey) => string;
  takeTransition: () => boolean;
}

const StoreContext = createContext<StoreValue | null>(null);

function load(): State {
  const fallback: State = {
    settings: defaultSettings(),
    looks: [],
    locale: 'pt',
    coachDismissed: false,
    keepAwake: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<State> & { version?: number };
    return {
      settings: normalizeSettings(parsed.settings),
      looks: Array.isArray(parsed.looks)
        ? parsed.looks
            .map((look) => {
              if (!look || typeof look !== 'object') return null;
              const item = look as UserLook;
              if (typeof item.name !== 'string' || !item.name.trim()) return null;
              return {
                id: typeof item.id === 'string' ? item.id : newLookId(),
                name: item.name.trim().slice(0, 48),
                settings: normalizeSettings(item.settings),
              };
            })
            .filter((look): look is UserLook => look !== null)
            .slice(0, 48)
        : [],
      locale: parsed.locale === 'en' ? 'en' : 'pt',
      coachDismissed: Boolean(parsed.coachDismissed),
      keepAwake: parsed.keepAwake !== false,
    };
  } catch {
    return fallback;
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'settings': {
      const merged: LightSettings = { ...state.settings, ...action.patch };
      if (
        (action.patch.cct !== undefined || action.patch.gm !== undefined) &&
        action.patch.sourceId === undefined
      ) {
        merged.sourceId = null;
      }
      return { ...state, settings: normalizeSettings(merged) };
    }
    case 'modifier': {
      const flags = state.settings.modifier.flags.map((flag) => ({ ...flag })) as Modifier['flags'];
      if (action.patch.id === 'flags' && flags.every((flag) => !flag.on)) {
        flags[0] = { ...flags[0], on: true };
        flags[1] = { ...flags[1], on: true };
      }
      const modifier = normalizeSettings({
        ...state.settings,
        modifier: { ...state.settings.modifier, ...action.patch, flags: action.patch.flags ?? flags },
      }).modifier;
      return { ...state, settings: { ...state.settings, modifier } };
    }
    case 'flag': {
      const flags = state.settings.modifier.flags.map((flag, index) =>
        index === action.index ? { ...flag, ...action.patch } : { ...flag },
      ) as Modifier['flags'];
      const modifier = normalizeSettings({
        ...state.settings,
        modifier: { ...state.settings.modifier, flags },
      }).modifier;
      return { ...state, settings: { ...state.settings, modifier } };
    }
    case 'look': {
      const recalled = normalizeSettings(action.settings);
      recalled.curve = state.settings.curve;
      recalled.smooth = state.settings.smooth;
      recalled.fadeSec = state.settings.fadeSec;
      return { ...state, settings: recalled };
    }
    case 'saveLook': {
      const name = action.name.trim().slice(0, 48);
      if (!name) return state;
      const look: UserLook = {
        id: newLookId(),
        name,
        settings: snapshotSettings(state.settings),
      };
      return { ...state, looks: [look, ...state.looks].slice(0, 48) };
    }
    case 'deleteLook':
      return { ...state, looks: state.looks.filter((look) => look.id !== action.id) };
    case 'importLooks': {
      const incoming = action.looks.map((look) => ({
        ...look,
        id: newLookId(),
        settings: snapshotSettings(look.settings),
      }));
      return { ...state, looks: [...incoming, ...state.looks].slice(0, 48) };
    }
    case 'locale':
      return { ...state, locale: action.locale };
    case 'dismissCoach':
      return { ...state, coachDismissed: true };
    case 'keepAwake':
      return { ...state, keepAwake: action.on };
    case 'reset':
      return { ...state, settings: defaultSettings() };
    default:
      return state;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, undefined, load);
  const transitionRef = useRef(false);

  const dispatch = useCallback<Dispatch<Action>>((action) => {
    if (action.type === 'look' || (action.type === 'settings' && action.transition)) {
      transitionRef.current = true;
    }
    rawDispatch(action);
  }, []);

  const takeTransition = useCallback(() => {
    const pending = transitionRef.current;
    transitionRef.current = false;
    return pending;
  }, []);

  useEffect(() => {
    const payload = {
      version: 1 as const,
      settings: state.settings,
      looks: state.looks,
      locale: state.locale,
      coachDismissed: state.coachDismissed,
      keepAwake: state.keepAwake,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [state]);

  useEffect(() => {
    document.documentElement.lang = state.locale === 'pt' ? 'pt-BR' : 'en';
  }, [state.locale]);

  const t = useCallback((key: MsgKey) => translate(state.locale, key), [state.locale]);

  const value = useMemo(
    () => ({ state, dispatch, t, takeTransition }),
    [state, dispatch, t, takeTransition],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
