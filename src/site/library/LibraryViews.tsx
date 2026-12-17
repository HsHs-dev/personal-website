/**
 * The Library's two ways to look at the books, as a little pill at the bottom of the screen: the
 * bookcase, or one book at a time (with its index, in that view). On a book's own page too.
 */
export function LibraryViews({ view, index }: { view?: 'bookcase' | 'browse'; index?: { open: boolean; toggle: () => void } }) {
  return (
    <nav className="library-views" aria-label="Library views">
      <a href="/library" aria-current={view === 'bookcase' ? 'page' : undefined} data-press="hi75-soft">Bookcase</a>
      <a href="/library/browse" aria-current={view === 'browse' ? 'page' : undefined} data-press="hi75-soft">Browse</a>
      {index && (
        <button type="button" aria-expanded={index.open} onClick={index.toggle} data-press="hi75-soft">
          Index <span aria-hidden="true" className="library-views-caret" />
        </button>
      )}
    </nav>
  );
}
