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
