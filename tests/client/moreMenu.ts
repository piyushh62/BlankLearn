import { fireEvent, screen } from '@testing-library/react';

/** Opens an item's ⋯ menu and picks one entry by its accessible name. */
export function pickMore(title: string, item: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name: `More for ${title}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
}

/** Opens an item page's "Ask AI" menu and picks one entry. */
export function pickAsk(item: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name: /^Ask AI about this/ }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
}
