import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import { DEFAULT_OPTIONS } from '@/lib/config';
import { createWorkerClient, type WorkerClient } from '@/worker/workerClient';
import type { AppState, Options } from './types';
import {
  initialState,
  sanitizerReducer,
  type SanitizerAction,
} from './sanitizerReducer';

interface SanitizerContextValue {
  state: AppState;
  dispatch: Dispatch<SanitizerAction>;
}

const SanitizerContext = createContext<SanitizerContextValue | null>(null);

const TEXT_DEBOUNCE_MS = 150;

export function SanitizerProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(sanitizerReducer, initialState);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const workerRef = useRef<WorkerClient | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getWorker = useCallback((): WorkerClient => {
    if (!workerRef.current) {
      workerRef.current = createWorkerClient({
        onProgress: (processed, total) => {
          rawDispatch({
            type: 'SCAN_PROGRESS',
            payload: { processed, total },
          });
        },
        onScanResult: (document, scan, isCsvFallback) => {
          rawDispatch({
            type: 'SCAN_SUCCESS',
            payload: { document, scan, isCsvFallback },
          });
        },
        onRedactResult: (redaction) => {
          rawDispatch({
            type: 'REDACT_SUCCESS',
            payload: { redaction },
          });
        },
        onError: (_code, message) => {
          rawDispatch({
            type: 'WORKER_ERROR',
            payload: { message },
          });
        },
      });
    }
    return workerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const dispatch: Dispatch<SanitizerAction> = useCallback(
    (action: SanitizerAction) => {
      const current = stateRef.current;
      rawDispatch(action);

      const clearPendingDebounce = () => {
        if (debounceTimerRef.current !== null) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
      };

      const triggerScan = (
        kind: AppState['input']['kind'],
        text: string,
        opts: Options
      ) => {
        getWorker().scan(kind, text, opts, {
          requireIssuerPrefix: opts.requireIssuerPrefix,
          strictPhone: opts.strictPhone,
        });
      };

      switch (action.type) {
        case 'SET_INPUT': {
          clearPendingDebounce();
          const { text, kind, fileName } = action.payload;
          if (text.trim().length === 0) {
            getWorker().clear();
            return;
          }

          if (fileName === null && kind === 'text') {
            debounceTimerRef.current = setTimeout(() => {
              debounceTimerRef.current = null;
              triggerScan(kind, text, stateRef.current.options);
            }, TEXT_DEBOUNCE_MS);
          } else {
            triggerScan(kind, text, current.options);
          }
          break;
        }

        case 'SET_MODE': {
          if (current.input.text.trim().length > 0 && current.scan) {
            const nextOptions: Options = {
              ...current.options,
              mode: action.payload,
            };
            getWorker().redact(nextOptions);
          }
          break;
        }

        case 'TOGGLE_ENTITY_TYPE': {
          if (current.input.text.trim().length > 0 && current.scan) {
            const nextOptions: Options = {
              ...current.options,
              enabledTypes: {
                ...current.options.enabledTypes,
                [action.payload]: !current.options.enabledTypes[action.payload],
              },
            };
            getWorker().redact(nextOptions);
          }
          break;
        }

        case 'UPDATE_OPTIONS': {
          if (current.input.text.trim().length === 0) return;
          const nextOptions: Options = {
            ...current.options,
            ...action.payload,
          };
          const scanRulesChanged =
            (action.payload.requireIssuerPrefix !== undefined &&
              action.payload.requireIssuerPrefix !==
                current.options.requireIssuerPrefix) ||
            (action.payload.strictPhone !== undefined &&
              action.payload.strictPhone !== current.options.strictPhone);

          if (scanRulesChanged) {
            triggerScan(current.input.kind, current.input.text, nextOptions);
          } else if (current.scan) {
            getWorker().redact(nextOptions);
          }
          break;
        }

        case 'RESET_SETTINGS': {
          if (current.input.text.trim().length === 0) return;
          const scanRulesChanged =
            current.options.requireIssuerPrefix !==
              DEFAULT_OPTIONS.requireIssuerPrefix ||
            current.options.strictPhone !== DEFAULT_OPTIONS.strictPhone;

          if (scanRulesChanged) {
            triggerScan(
              current.input.kind,
              current.input.text,
              DEFAULT_OPTIONS
            );
          } else if (current.scan) {
            getWorker().redact(DEFAULT_OPTIONS);
          }
          break;
        }

        case 'CLEAR_ALL': {
          clearPendingDebounce();
          getWorker().clear();
          break;
        }
      }
    },
    [getWorker]
  );

  return (
    <SanitizerContext.Provider value={{ state, dispatch }}>
      {children}
    </SanitizerContext.Provider>
  );
}

export function useSanitizer(): SanitizerContextValue {
  const ctx = useContext(SanitizerContext);
  if (!ctx) {
    throw new Error('useSanitizer must be used inside a SanitizerProvider');
  }
  return ctx;
}
