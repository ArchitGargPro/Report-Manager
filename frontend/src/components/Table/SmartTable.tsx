import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  ColumnDef,
  flexRender,
  ColumnResizeMode,
} from '@tanstack/react-table';
import { Column as APIColumn, Entry, FilterParam } from '@/services/api';
import { TableURLState } from '@/utils/urlState';
import { ColumnHeader } from './ColumnHeader';
import { CellRenderer } from './CellRenderer';
import { FiltersBar } from './FiltersBar';
import { Pagination } from './Pagination';
import { TableToolbar } from './TableToolbar';
import './SmartTable.css';

export interface SmartTableProps {
  reportId: number;
  columnsConfig: APIColumn[];
  entries: Entry[];
  totalEntries: number;
  currentPage: number;
  perPage: number;
  loading?: boolean;
  urlState?: TableURLState;
  onStateChange: (state: Partial<TableURLState>) => void;
  onColumnConfigChange?: (columns: APIColumn[]) => void;
  canAddEntry?: boolean;
  onAddEntry?: () => void;
  onManageColumns?: () => void;
  canEditEntry?: boolean;
  onEditEntry?: (entryId: number, entry: Entry) => void;
  onDeleteEntry?: (entryId: number) => void;
}

export function SmartTable({
  reportId,
  columnsConfig,
  entries,
  totalEntries,
  currentPage,
  perPage,
  loading = false,
  urlState = {},
  onStateChange,
  onColumnConfigChange,
  canAddEntry = false,
  onAddEntry,
  onManageColumns,
  canEditEntry = false,
  onEditEntry,
  onDeleteEntry,
}: SmartTableProps) {
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});
  const [columnSizing, setColumnSizing] = useState<Record<string, number>>({});
  const [activeFilters, setActiveFilters] = useState<FilterParam[]>(urlState.filters || []);
  const [pinnedRows, setPinnedRows] = useState<number[]>(urlState.pinned_rows || []);
  const [pinnedColumns, setPinnedColumns] = useState<string[]>(
    urlState.pinned_columns?.left || []
  );
  const [rowMenuOpen, setRowMenuOpen] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);
  const menuRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  
  // Close menu when clicking outside
  useEffect(() => {
    if (rowMenuOpen === null) {
      setMenuPosition(null);
      return;
    }
    
    const handleClickOutside = (event: MouseEvent) => {
      const menuElement = menuRefs.current.get(rowMenuOpen);
      if (menuElement && !menuElement.contains(event.target as Node)) {
        setRowMenuOpen(null);
        setMenuPosition(null);
      }
    };
    
    // Use capture phase to catch clicks before they bubble
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
    };
  }, [rowMenuOpen]);

  // Initialize column order, visibility, and sizing from URL state or config
  useEffect(() => {
    let order: string[];
    if (urlState.columns_order && urlState.columns_order.length > 0) {
      order = urlState.columns_order;
    } else {
      order = columnsConfig
        .sort((a, b) => a.order - b.order)
        .map(col => col.key_path);
    }

    // Ensure pinned columns are at the start
    if (pinnedColumns.length > 0) {
      const unpinned = order.filter(key => !pinnedColumns.includes(key));
      order = [...pinnedColumns, ...unpinned];
    }

    setColumnOrder(order);

    const visibility: Record<string, boolean> = {};
    columnsConfig.forEach(col => {
      // If column is in hidden_columns URL state, it's hidden (false)
      // Otherwise check col.hidden property
      if (urlState.hidden_columns?.includes(col.key_path)) {
        visibility[col.key_path] = false;
      } else {
        visibility[col.key_path] = !col.hidden;
      }
    });
    setColumnVisibility(visibility);

    if (urlState.columns_widths) {
      setColumnSizing(urlState.columns_widths);
    }
  }, [columnsConfig, urlState, pinnedColumns]);

  // Define table columns
  const columns = useMemo<ColumnDef<Entry>[]>(() => {
    return columnsConfig.map((col) => ({
      id: col.key_path,
      accessorKey: col.key_path,
      header: () => <ColumnHeader column={col} />,
      cell: (info) => {
        const value = info.row.original.cell_value_map?.[col.key_path];
        // Log for debugging date issues
        if ((col.type === 'datetime' || col.type === 'date' || col.type === 'time') && value !== undefined && value !== null) {
          if (typeof value === 'string' && value.trim() && isNaN(new Date(value.trim()).getTime())) {
            console.warn('Invalid date value in cell_value_map:', {
              value,
              type: typeof value,
              column: col.key_path,
              columnType: col.type,
              entryId: info.row.original.id,
            });
          }
        }
        return <CellRenderer value={value} column={col} />;
      },
      size: Math.max(col.width || columnSizing[col.key_path] || 150, 120),
      enableResizing: true,
      enableSorting: true,
    }));
  }, [columnsConfig, columnSizing]);

  // Separate pinned and unpinned rows, then combine with pinned first
  const sortedEntries = useMemo(() => {
    if (pinnedRows.length === 0) return entries;
    
    const pinned = entries.filter(e => pinnedRows.includes(e.id));
    const unpinned = entries.filter(e => !pinnedRows.includes(e.id));
    return [...pinned, ...unpinned];
  }, [entries, pinnedRows]);
  
  const table = useReactTable({
    data: sortedEntries,
    columns,
    getCoreRowModel: getCoreRowModel(),
    columnResizeMode: 'onChange' as ColumnResizeMode,
    state: {
      columnOrder,
      columnVisibility,
      columnSizing,
    },
    onColumnOrderChange: setColumnOrder,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
  });

  // Handle sort change
  const handleSort = (columnKey: string, direction: 'asc' | 'desc') => {
    onStateChange({ sort: `${columnKey}.${direction}`, page: 1 });
  };

  // Handle filter change
  const handleFilterChange = (filters: FilterParam[]) => {
    setActiveFilters(filters);
    onStateChange({ filters, page: 1 });
  };

  // Handle filter add
  const handleFilterAdd = (filter: FilterParam) => {
    const newFilters = [...activeFilters, filter];
    handleFilterChange(newFilters);
  };

  // Handle row pinning
  const handleToggleRowPin = (entryId: number) => {
    const newPinnedRows = pinnedRows.includes(entryId)
      ? pinnedRows.filter(id => id !== entryId)
      : [...pinnedRows, entryId];
    setPinnedRows(newPinnedRows);
    onStateChange({ pinned_rows: newPinnedRows });
  };

  // Handle column pinning (left only)
  const handleToggleColumnPin = (columnKey: string) => {
    const newPinned = pinnedColumns.includes(columnKey)
      ? pinnedColumns.filter(k => k !== columnKey)
      : [...pinnedColumns, columnKey];

    setPinnedColumns(newPinned);

    // Reorder columns to put pinned ones first
    const unpinned = columnOrder.filter(key => !newPinned.includes(key));
    const newOrder = [...newPinned, ...unpinned];
    setColumnOrder(newOrder);

    onStateChange({
      pinned_columns: { left: newPinned, right: [] },
      columns_order: newOrder
    });
  };

  // Handle column visibility toggle
  const handleColumnVisibilityToggle = (columnKey: string) => {
    const currentVisibility = columnVisibility[columnKey] !== false; // Default to true if not set
    const newVisibility = { ...columnVisibility, [columnKey]: !currentVisibility };
    setColumnVisibility(newVisibility);
    
    const hiddenColumns = Object.keys(newVisibility).filter(key => newVisibility[key] === false);
    onStateChange({ hidden_columns: hiddenColumns });
  };

  // Handle column reorder (simplified - would use dnd-kit in full implementation)
  const handleColumnReorder = (draggedColumn: string, targetColumn: string) => {
    const newOrder = [...columnOrder];
    const draggedIndex = newOrder.indexOf(draggedColumn);
    const targetIndex = newOrder.indexOf(targetColumn);

    newOrder.splice(draggedIndex, 1);
    newOrder.splice(targetIndex, 0, draggedColumn);

    setColumnOrder(newOrder);
    onStateChange({ columns_order: newOrder });
  };

  // Handle pagination
  const handlePageChange = (page: number) => {
    onStateChange({ page });
  };

  const handlePerPageChange = (perPage: number) => {
    onStateChange({ per_page: perPage, page: 1 });
  };

  // Sync column sizing to URL state (debounced to prevent infinite loop)
  useEffect(() => {
    if (Object.keys(columnSizing).length > 0) {
      const timeoutId = setTimeout(() => {
        onStateChange({ columns_widths: columnSizing });

        // Optionally persist to backend if onColumnConfigChange is provided
        if (onColumnConfigChange) {
          // This would trigger backend updates - for now just sync to URL
          // Full implementation would call columnsAPI.update for each changed column
        }
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [columnSizing]);

  if (loading) {
    return (
      <div className="smart-table-loading">
        <div className="spinner"></div>
        <p>Loading data...</p>
      </div>
    );
  }

  // Always show table structure, even when empty or no columns
  const showEmptyState = sortedEntries.length === 0 || columnsConfig.length === 0;

  return (
    <div className="smart-table-container">
      {!showEmptyState && (
        <TableToolbar
          columns={columnsConfig}
          onColumnVisibilityChange={handleColumnVisibilityToggle}
          onFilterAdd={handleFilterAdd}
          activeFilters={activeFilters}
          canAddEntry={canAddEntry}
          onAddEntry={onAddEntry}
          onManageColumns={onManageColumns}
          columnVisibility={columnVisibility}
        />
      )}

      {showEmptyState && canAddEntry && (
        <div className="table-toolbar">
          <div className="table-toolbar-left"></div>
          <div className="table-toolbar-right">
            {onManageColumns && (
              <button className="btn btn-icon-text" onClick={onManageColumns}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7"></rect>
                  <rect x="14" y="3" width="7" height="7"></rect>
                  <rect x="14" y="14" width="7" height="7"></rect>
                  <rect x="3" y="14" width="7" height="7"></rect>
                </svg>
                Manage Columns
              </button>
            )}
            {onAddEntry && (
              <button className="btn btn-primary btn-icon-text" onClick={onAddEntry}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Add Entry
              </button>
            )}
          </div>
        </div>
      )}

      {activeFilters.length > 0 && (
        <FiltersBar
          filters={activeFilters}
          columns={columnsConfig}
          onFiltersChange={handleFilterChange}
        />
      )}

      <div className="table-wrapper">
        <table className="smart-table">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const column = columnsConfig.find(c => c.key_path === header.id);
                  if (!column) return null;

                  const currentSort = urlState?.sort;
                  const isSortedAsc = currentSort === `${header.id}.asc`;
                  const isSortedDesc = currentSort === `${header.id}.desc`;
                  const isPinned = pinnedColumns.includes(header.id);
                  const thClassName = isPinned ? 'th-pinned-left' : '';

                  return (
                    <th
                      key={header.id}
                      className={thClassName}
                      style={{
                        width: header.getSize(),
                        position: isPinned ? 'sticky' : 'relative',
                        left: isPinned ? 0 : 'auto',
                        zIndex: isPinned ? 15 : 'auto',
                      }}
                    >
                      <div className="th-content">
                        <span
                          className="th-label"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('columnKey', header.id);
                            e.currentTarget.classList.add('dragging');
                          }}
                          onDragEnd={(e) => {
                            e.currentTarget.classList.remove('dragging');
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.add('drag-over');
                          }}
                          onDragLeave={(e) => {
                            e.currentTarget.classList.remove('drag-over');
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove('drag-over');
                            const draggedKey = e.dataTransfer.getData('columnKey');
                            if (draggedKey && draggedKey !== header.id) {
                              handleColumnReorder(draggedKey, header.id);
                            }
                          }}
                        >
                          <svg className="drag-handle" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="9" cy="5" r="1.5" />
                            <circle cx="9" cy="12" r="1.5" />
                            <circle cx="9" cy="19" r="1.5" />
                            <circle cx="15" cy="5" r="1.5" />
                            <circle cx="15" cy="12" r="1.5" />
                            <circle cx="15" cy="19" r="1.5" />
                          </svg>
                          <span className="th-label-text">{column.label}</span>
                        </span>

                        <div className="th-actions-group">
                          <div className="th-actions-group-left">
                            <button
                              className={`pin-btn ${isPinned ? 'active' : ''}`}
                              onClick={() => handleToggleColumnPin(header.id)}
                              title={isPinned ? 'Unpin column' : 'Pin column to left'}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 17v5M5 5h14M5 5l-1-1h16l-1 1M5 5v10a2 2 0 002 2h10a2 2 0 002-2V5" />
                              </svg>
                            </button>
                          </div>
                          <div className="th-actions-group-right">
                            <button
                              className={`sort-btn sort-btn-up ${isSortedAsc ? 'active' : ''}`}
                              onClick={() => handleSort(header.id, 'asc')}
                              title="Sort ascending"
                            >
                              <svg width="10" height="6" viewBox="0 0 10 6" fill="currentColor">
                                <path d="M5 0L0 5h10L5 0z" />
                              </svg>
                            </button>
                            <button
                              className={`sort-btn sort-btn-down ${isSortedDesc ? 'active' : ''}`}
                              onClick={() => handleSort(header.id, 'desc')}
                              title="Sort descending"
                            >
                              <svg width="10" height="6" viewBox="0 0 10 6" fill="currentColor">
                                <path d="M5 6L0 1h10L5 6z" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Resize handle */}
                      <div
                        className="resize-handle"
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                      />
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {showEmptyState ? (
              <tr>
                <td colSpan={columnsConfig.length > 0 ? table.getAllColumns().length : 1} className="empty-state-cell">
                  <div className="table-empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <h3>No entries yet</h3>
                    {columnsConfig.length === 0 ? (
                      <p>This report needs columns configured to display data</p>
                    ) : activeFilters.length > 0 ? (
                      <p>No entries match your current filters</p>
                    ) : (
                      <p>This report doesn't have any entries yet</p>
                    )}
                    <div className="empty-state-actions">
                      {activeFilters.length > 0 && (
                        <button className="btn btn-sm" onClick={() => handleFilterChange([])}>
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const entryId = row.original.id;
                const isPinned = pinnedRows.includes(entryId);

                return (
                  <tr key={row.id} className={isPinned ? 'row-pinned' : ''} data-row-id={entryId}>
                    {row.getVisibleCells().map((cell, cellIndex) => {
                      const isColumnPinned = pinnedColumns.includes(cell.column.id);
                      const className = isColumnPinned ? 'cell-pinned-left' : '';
                      const isLastCell = cellIndex === row.getVisibleCells().length - 1;

                      return (
                        <td
                          key={cell.id}
                          style={{ width: cell.column.getSize() }}
                          className={className}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-xs)' }}>
                            <div style={{ flex: 1 }}>
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </div>
                            {isLastCell && (
                              <div 
                                style={{ position: 'relative' }} 
                                ref={(el) => {
                                  if (el) menuRefs.current.set(entryId, el);
                                  else menuRefs.current.delete(entryId);
                                }}
                              >
                                <button
                                  className="row-menu-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const buttonRect = e.currentTarget.getBoundingClientRect();
                                    const tableRect = e.currentTarget.closest('table')?.getBoundingClientRect();
                                    if (rowMenuOpen === entryId) {
                                      setRowMenuOpen(null);
                                      setMenuPosition(null);
                                    } else {
                                      setRowMenuOpen(entryId);
                                      setMenuPosition({
                                        top: buttonRect.bottom + 4,
                                        right: tableRect ? tableRect.right - buttonRect.right : 0,
                                      });
                                    }
                                  }}
                                  title="Row actions"
                                >
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="1"></circle>
                                    <circle cx="12" cy="5" r="1"></circle>
                                    <circle cx="12" cy="19" r="1"></circle>
                                  </svg>
                                </button>
                                
                                {rowMenuOpen === entryId && menuPosition && (
                                  <div 
                                    className="row-menu-dropdown"
                                    style={{
                                      position: 'fixed',
                                      top: `${menuPosition.top}px`,
                                      right: `${menuPosition.right}px`,
                                    }}
                                  >
                                    {/* Pin/Unpin Row - visible to all users */}
                                    <button
                                      className="row-menu-item"
                                      onClick={() => {
                                        handleToggleRowPin(entryId);
                                        setRowMenuOpen(null);
                                        setMenuPosition(null);
                                      }}
                                    >
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M12 17v5M5 5h14M5 5l-1-1h16l-1 1M5 5v10a2 2 0 002 2h10a2 2 0 002-2V5"></path>
                                      </svg>
                                      {isPinned ? 'Unpin Row' : 'Pin Row'}
                                    </button>
                                    
                                    {/* Edit/Delete Entry - only visible to admins */}
                                    {canEditEntry && onEditEntry && (
                                      <button
                                        className="row-menu-item"
                                        onClick={() => {
                                          onEditEntry(entryId, row.original);
                                          setRowMenuOpen(null);
                                          setMenuPosition(null);
                                        }}
                                      >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"></path>
                                          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                        </svg>
                                        Edit Entry
                                      </button>
                                    )}
                                    {canEditEntry && onDeleteEntry && (
                                      <button
                                        className="row-menu-item"
                                        onClick={() => {
                                          if (confirm('Are you sure you want to delete this entry?')) {
                                            onDeleteEntry(entryId);
                                          }
                                          setRowMenuOpen(null);
                                          setMenuPosition(null);
                                        }}
                                      >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                          <polyline points="3 6 5 6 21 6"></polyline>
                                          <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                                        </svg>
                                        Delete Entry
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!showEmptyState && (
        <Pagination
          currentPage={currentPage}
          perPage={perPage}
          total={totalEntries}
          onPageChange={handlePageChange}
          onPerPageChange={handlePerPageChange}
        />
      )}
    </div>
  );
}

