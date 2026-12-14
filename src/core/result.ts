/** Small Result type so economic operations never throw across module boundaries. */
export type Ok<T> = { ok: true; value: T };
export type Err<E extends string = string> = { ok: false; error: E; detail?: string };
export type Result<T, E extends string = string> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E extends string>(error: E, detail?: string): Err<E> {
  return detail === undefined ? { ok: false, error } : { ok: false, error, detail };
}
