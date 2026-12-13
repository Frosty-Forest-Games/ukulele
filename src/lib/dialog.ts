// The app's own "Are you sure?" and "Type a name" boxes, in place of the
// browser's plain pop-ups. Any code can ask; <DialogHost/> shows the box.
import { useSyncExternalStore } from 'react';

export interface DialogRequest {
  kind: 'confirm' | 'name';
  message: string;
  /** Text on the main button, e.g. "Delete". */
  ok: string;
  /** Main button in warning colour (for deleting). */
  danger?: boolean;
  initial?: string;
  placeholder?: string;
  resolve: (value: string | boolean | null) => void;
}

let current: DialogRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function open(req: Omit<DialogRequest, 'resolve'>): Promise<string | boolean | null> {
  // A new question answers any open one with "cancel".
  current?.resolve(current.kind === 'confirm' ? false : null);
  return new Promise((resolve) => {
    current = {
      ...req,
      resolve: (v) => {
        current = null;
        emit();
        resolve(v);
      },
    };
    emit();
  });
}

/** Asks a yes/no question. Resolves true for the main button. */
export function askConfirm(message: string, ok = 'OK', danger = false): Promise<boolean> {
  return open({ kind: 'confirm', message, ok, danger }) as Promise<boolean>;
}

/** Asks for a name. Resolves with the text, or null when cancelled. */
export function askName(message: string, ok = 'Save', initial = '', placeholder = ''): Promise<string | null> {
  return open({ kind: 'name', message, ok, initial, placeholder }) as Promise<string | null>;
}

export function useDialog(): DialogRequest | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
