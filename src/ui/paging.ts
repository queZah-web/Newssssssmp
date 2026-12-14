import { CONFIG } from "../config";
import { raw, t } from "../lang/i18n";
import type { Step } from "./navigator";
import type { Menu } from "./screen";

export interface Page<T> {
  readonly items: readonly T[];
  /** zero-based, clamped to the valid range */
  readonly page: number;
  readonly pages: number;
}

export function paginate<T>(all: readonly T[], page: number, size: number = CONFIG.ui.pageSize): Page<T> {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const p = Math.min(Math.max(0, Math.trunc(page)), pages - 1);
  return { items: all.slice(p * size, p * size + size), page: p, pages };
}

/**
 * Adds previous/next page buttons (only when there is more than one page).
 * With `label`, a "Page x / y" caption precedes them (list template only).
 */
export function addPager(menu: Menu, p: Page<unknown>, goto: (page: number) => Step, label = false): void {
  if (p.pages <= 1) return;
  if (label) menu.label(raw("§8", t("ui.page.of", p.page + 1, p.pages)));
  menu.page(t("ui.page.prev"), () => goto(p.page - 1), p.page === 0);
  menu.page(t("ui.page.next"), () => goto(p.page + 1), p.page >= p.pages - 1);
}
