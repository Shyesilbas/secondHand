// Same card width as the listing grid: five columns on wide screens, two full rows.
export const HOME_GRID_COLUMNS = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
export const HOME_GRID_GAP = 'gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8';
export const HOME_GRID_SIZE = 10;
// The hero and the featured section read one request: the first listing leads the page, the rest fill the grid.
export const HOME_SHOWCASE_QUERY = { page: 0, size: HOME_GRID_SIZE + 1 };
