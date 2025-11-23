import { FilterParam } from '@/services/api';

export interface TableURLState {
  page?: number;
  per_page?: number;
  sort?: string;
  filters?: FilterParam[];
  columns_order?: string[];
  columns_widths?: Record<string, number>;
  hidden_columns?: string[];
  pinned_columns?: {
    left?: string[];
    right?: string[];
  };
  pinned_rows?: number[];
}

/**
 * Serialize table state to URL query parameters
 */
export function serializeTableState(state: TableURLState): URLSearchParams {
  const params = new URLSearchParams();
  
  if (state.page) params.set('page', state.page.toString());
  if (state.per_page) params.set('per_page', state.per_page.toString());
  if (state.sort) params.set('sort', state.sort);
  
  if (state.filters && state.filters.length > 0) {
    const encoded = btoa(JSON.stringify(state.filters));
    params.set('filters', encoded);
  }
  
  if (state.columns_order && state.columns_order.length > 0) {
    params.set('columns_order', state.columns_order.join(','));
  }
  
  if (state.columns_widths && Object.keys(state.columns_widths).length > 0) {
    const widthsStr = Object.entries(state.columns_widths)
      .map(([key, width]) => `${key}:${width}`)
      .join(',');
    params.set('columns_widths', widthsStr);
  }
  
  if (state.hidden_columns && state.hidden_columns.length > 0) {
    params.set('hidden_columns', state.hidden_columns.join(','));
  }
  
  if (state.pinned_columns?.left && state.pinned_columns.left.length > 0) {
    params.set('pinned_columns', state.pinned_columns.left.join(','));
  }
  
  if (state.pinned_rows && state.pinned_rows.length > 0) {
    params.set('pinned_rows', state.pinned_rows.join(','));
  }
  
  return params;
}

/**
 * Parse table state from URL query parameters
 */
export function parseTableState(searchParams: URLSearchParams): TableURLState {
  const state: TableURLState = {};
  
  const page = searchParams.get('page');
  if (page) state.page = parseInt(page, 10);
  
  const perPage = searchParams.get('per_page');
  if (perPage) state.per_page = parseInt(perPage, 10);
  
  const sort = searchParams.get('sort');
  if (sort) state.sort = sort;
  
  const filters = searchParams.get('filters');
  if (filters) {
    try {
      const decoded = atob(filters);
      state.filters = JSON.parse(decoded);
    } catch (e) {
      console.error('Failed to parse filters from URL:', e);
    }
  }
  
  const columnsOrder = searchParams.get('columns_order');
  if (columnsOrder) {
    state.columns_order = columnsOrder.split(',').filter(Boolean);
  }
  
  const columnsWidths = searchParams.get('columns_widths');
  if (columnsWidths) {
    state.columns_widths = {};
    columnsWidths.split(',').forEach((pair) => {
      const [key, width] = pair.split(':');
      if (key && width) {
        state.columns_widths![key] = parseInt(width, 10);
      }
    });
  }
  
  const hiddenColumns = searchParams.get('hidden_columns');
  if (hiddenColumns) {
    state.hidden_columns = hiddenColumns.split(',').filter(Boolean);
  }
  
  const pinnedColumns = searchParams.get('pinned_columns');
  if (pinnedColumns) {
    state.pinned_columns = {
      left: pinnedColumns.split(',').filter(Boolean),
      right: [],
    };
  }
  
  const pinnedRows = searchParams.get('pinned_rows');
  if (pinnedRows) {
    state.pinned_rows = pinnedRows.split(',').map(id => parseInt(id, 10)).filter(id => !isNaN(id));
  }
  
  return state;
}

/**
 * Generate shareable URL for current table state
 */
export function generateShareURL(baseURL: string, state: TableURLState): string {
  const params = serializeTableState(state);
  return `${baseURL}?${params.toString()}`;
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    return false;
  }
}

