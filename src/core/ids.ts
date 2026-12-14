/**
 * Compact unique identifiers: <prefix><time base36><counter base36><random base36>.
 * Monotonic within a session, collision-resistant across restarts.
 */
let counter = 0;

export function newId(prefix = ""): string {
  counter = (counter + 1) % 1296; // 2 base36 chars
  const time = Date.now().toString(36);
  const seq = counter.toString(36).padStart(2, "0");
  const rand = Math.floor(Math.random() * 46656)
    .toString(36)
    .padStart(3, "0");
  return `${prefix}${time}${seq}${rand}`;
}
