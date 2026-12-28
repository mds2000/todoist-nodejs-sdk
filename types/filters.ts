/** Saved filter: a query with a name, shown in the Todoist apps. */
export interface Filter {
  id: string;
  name: string;
  /** Todoist filter query, e.g. `today | overdue`. */
  query: string;
  /** Can contain Markdown. Empty when the filter has none. */
  description: string;
  /** Color name, such as `berry_red`. Todoist can add more: show an unknown one as `charcoal`. */
  color: string;
  /**
   * Position in the filter list: filters sort by comparing keys as text. `null` in accounts that Todoist has not
   * migrated yet.
   */
  orderKey: string | null;
  isDeleted: boolean;
  isFavorite: boolean;
  /** Whether the filter cannot be modified, because it comes from a canceled subscription. */
  isFrozen: boolean;
}

export interface CreateFilterRequest {
  name: string;
  /** Todoist filter query, e.g. `today | overdue`. Todoist saves it without checking that it is valid. */
  query: string;
  /** Can contain Markdown. Todoist cuts it to 16,383 characters without an error. */
  description?: string;
  /** Color name, such as `berry_red`. `charcoal` by default. */
  color?: string;
  /** `false` by default. */
  isFavorite?: boolean;
  /**
   * Position in the filter list: filters sort by comparing keys as text. Omit it to add the filter at the bottom.
   * Todoist changes the key when another filter has it.
   */
  orderKey?: string;
}

/** Besides `filterId`, at least one field is required. */
export interface UpdateFilterRequest {
  filterId: string;
  name?: string;
  /** Todoist filter query, e.g. `today | overdue`. Todoist saves it without checking that it is valid. */
  query?: string;
  /** Can contain Markdown. `''` clears it. Todoist cuts it to 16,383 characters without an error. */
  description?: string;
  /** Color name, such as `berry_red`. */
  color?: string;
  isFavorite?: boolean;
  /**
   * Position in the filter list: filters sort by comparing keys as text. Todoist changes the key when another filter
   * has it.
   */
  orderKey?: string;
}
