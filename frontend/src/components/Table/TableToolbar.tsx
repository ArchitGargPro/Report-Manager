import React, { useState } from 'react';
import { Column, FilterParam } from '@/services/api';
import { Modal } from '@/components/Modal/Modal';
import './TableToolbar.css';

interface TableToolbarProps {
  columns: Column[];
  onColumnVisibilityChange: (columnKey: string) => void;
  onFilterAdd: (filter: FilterParam) => void;
  onAddEntry?: () => void;
  onExport?: () => void;
  activeFilters: FilterParam[];
  canAddEntry?: boolean;
  onManageColumns?: () => void;
  columnVisibility?: Record<string, boolean>;
}

export function TableToolbar({
  columns,
  onColumnVisibilityChange,
  onFilterAdd,
  onAddEntry,
  onExport,
  activeFilters,
  canAddEntry = false,
  onManageColumns,
  columnVisibility,
}: TableToolbarProps) {
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState<Column | null>(null);
  const [filterOp, setFilterOp] = useState<string>('eq');
  const [filterValue, setFilterValue] = useState<string>('');
  
  const handleAddFilter = () => {
    if (selectedColumn && filterValue.trim()) {
      // Convert value based on column type
      let processedValue: any = filterValue.trim();
      let finalOp = filterOp;
      
      if (selectedColumn.type === 'number') {
        processedValue = parseFloat(processedValue);
        if (isNaN(processedValue)) {
          alert('Please enter a valid number');
          return;
        }
      } else if (selectedColumn.type === 'boolean') {
        processedValue = processedValue === 'true';
      } else if (filterOp === 'in' && selectedColumn.type === 'string') {
        // Split comma-separated values for 'in' operator
        processedValue = processedValue.split(',').map((v: string) => v.trim()).filter(Boolean);
      } else if (selectedColumn.type === 'datetime' || selectedColumn.type === 'date' || selectedColumn.type === 'time') {
        // Convert date/time strings to ISO format
        // Map "before" to "lt" and "after" to "gt" for backend compatibility
        if (filterOp === 'before') {
          finalOp = 'lt';
        } else if (filterOp === 'after') {
          finalOp = 'gt';
        }
        
        // Parse date/time value and convert to ISO string
        try {
          const date = new Date(processedValue);
          if (isNaN(date.getTime())) {
            alert('Please enter a valid date/time');
            return;
          }
          // Convert to ISO string for backend
          processedValue = date.toISOString();
        } catch (e) {
          alert('Please enter a valid date/time');
          return;
        }
      }
      
      onFilterAdd({
        key: selectedColumn.key_path,
        op: finalOp as any,
        value: processedValue,
      });
      setShowFilterModal(false);
      setSelectedColumn(null);
      setFilterValue('');
      setFilterOp('eq');
    }
  };
  
  return (
    <div className="table-toolbar">
      <div className="table-toolbar-left">
        {activeFilters.length > 0 && (
          <span className="text-muted text-sm">
            {activeFilters.length} filter{activeFilters.length !== 1 ? 's' : ''} active
          </span>
        )}
      </div>
      
      <div className="table-toolbar-right">
        <button
          className="btn btn-icon-text"
          onClick={() => setShowFilterModal(true)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
          Add Filter
        </button>
        
        <button
          className="btn btn-icon-text"
          onClick={() => setShowColumnsMenu(!showColumnsMenu)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7"></rect>
            <rect x="14" y="3" width="7" height="7"></rect>
            <rect x="14" y="14" width="7" height="7"></rect>
            <rect x="3" y="14" width="7" height="7"></rect>
          </svg>
          Columns
        </button>
        
        {showColumnsMenu && (
          <div className="columns-dropdown">
            <div className="columns-dropdown-header">
              <strong>Show/Hide Columns</strong>
              <button onClick={() => setShowColumnsMenu(false)}>✕</button>
            </div>
            <div className="columns-list">
              {columns.map((col) => {
                // Check actual visibility state from columnVisibility prop or fallback to !col.hidden
                const isVisible = columnVisibility 
                  ? columnVisibility[col.key_path] !== false 
                  : !col.hidden;
                return (
                  <label key={col.id} className="column-item">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={() => onColumnVisibilityChange(col.key_path)}
                    />
                    <span>{col.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
        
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
        
        {canAddEntry && onAddEntry && (
          <button className="btn btn-primary btn-icon-text" onClick={onAddEntry}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Add Entry
          </button>
        )}
      </div>
      
      {showFilterModal && (
        <Modal
          isOpen={showFilterModal}
          onClose={() => {
            setShowFilterModal(false);
            setSelectedColumn(null);
            setFilterValue('');
            setFilterOp('eq');
          }}
          title="Add Filter"
          size="md"
          footer={
            <>
              <button 
                className="btn" 
                onClick={() => {
                  setShowFilterModal(false);
                  setSelectedColumn(null);
                  setFilterValue('');
                  setFilterOp('eq');
                }}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleAddFilter}
                disabled={!selectedColumn || !filterValue.trim()}
              >
                Add Filter
              </button>
            </>
          }
        >
          <div className="filter-form">
            <div className="form-group">
              <label htmlFor="filter-column-select">Column *</label>
              <select
                id="filter-column-select"
                className="input"
                value={selectedColumn?.id || ''}
                onChange={(e) => {
                  const colId = e.target.value;
                  if (colId) {
                    const col = columns.find(c => c.id === parseInt(colId));
                    setSelectedColumn(col || null);
                    // Reset filter value when column changes
                    setFilterValue('');
                    // Set default operator based on column type
                    if (col) {
                      if (col.type === 'number') {
                        setFilterOp('eq');
                      } else if (col.type === 'datetime' || col.type === 'date' || col.type === 'time') {
                        setFilterOp('eq');
                      } else {
                        setFilterOp('contains');
                      }
                    }
                  } else {
                    setSelectedColumn(null);
                    setFilterValue('');
                  }
                }}
              >
                <option value="">Select column...</option>
                {columns.filter(c => c.filterable !== false).map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>
            
            {selectedColumn && (
              <>
                <div className="form-group">
                  <label htmlFor="filter-operator-select">Operator *</label>
                  <select
                    id="filter-operator-select"
                    className="input"
                    value={filterOp}
                    onChange={(e) => setFilterOp(e.target.value)}
                  >
                    {selectedColumn.filter_ui?.ops?.length ? (
                      selectedColumn.filter_ui.ops.map((op) => (
                        <option key={op} value={op}>
                          {op === 'eq' ? 'Equals' :
                           op === 'ne' ? 'Not Equals' :
                           op === 'lt' || op === 'before' ? 'Before' :
                           op === 'gt' || op === 'after' ? 'After' :
                           op === 'lte' ? 'On or Before' :
                           op === 'gte' ? 'On or After' :
                           op === 'contains' ? 'Contains' :
                           op === 'in' ? 'In' : op}
                        </option>
                      ))
                    ) : (
                      // Default operators based on column type
                      <>
                        {selectedColumn.type === 'number' && (
                          <>
                            <option value="eq">Equals</option>
                            <option value="ne">Not Equals</option>
                            <option value="lt">Less Than</option>
                            <option value="gt">Greater Than</option>
                            <option value="lte">Less Than or Equal</option>
                            <option value="gte">Greater Than or Equal</option>
                          </>
                        )}
                        {(selectedColumn.type === 'datetime' || selectedColumn.type === 'date' || selectedColumn.type === 'time') && (
                          <>
                            <option value="eq">Equals</option>
                            <option value="ne">Not Equals</option>
                            <option value="before">Before</option>
                            <option value="after">After</option>
                            <option value="lte">On or Before</option>
                            <option value="gte">On or After</option>
                          </>
                        )}
                        {selectedColumn.type === 'string' && (
                          <>
                            <option value="eq">Equals</option>
                            <option value="ne">Not Equals</option>
                            <option value="contains">Contains</option>
                            <option value="in">In (comma-separated)</option>
                          </>
                        )}
                        {selectedColumn.type === 'boolean' && (
                          <>
                            <option value="eq">Equals</option>
                            <option value="ne">Not Equals</option>
                          </>
                        )}
                      </>
                    )}
                  </select>
                </div>
                
                <div className="form-group">
                  <label htmlFor="filter-value-input">Value *</label>
                  {(selectedColumn.type === 'datetime' || selectedColumn.type === 'date' || selectedColumn.type === 'time') ? (
                    <>
                      {selectedColumn.type === 'time' ? (
                        <input
                          id="filter-value-input"
                          type="time"
                          className="input"
                          value={filterValue}
                          onChange={(e) => setFilterValue(e.target.value)}
                          placeholder="Select time..."
                        />
                      ) : selectedColumn.type === 'datetime' ? (
                        <input
                          id="filter-value-input"
                          type="datetime-local"
                          className="input"
                          value={filterValue}
                          onChange={(e) => setFilterValue(e.target.value)}
                          placeholder="Select date and time..."
                        />
                      ) : (
                        <input
                          id="filter-value-input"
                          type="date"
                          className="input"
                          value={filterValue}
                          onChange={(e) => setFilterValue(e.target.value)}
                          placeholder="Select date..."
                        />
                      )}
                    </>
                  ) : selectedColumn.type === 'boolean' ? (
                    <select
                      id="filter-value-input"
                      className="input"
                      value={filterValue}
                      onChange={(e) => setFilterValue(e.target.value)}
                    >
                      <option value="">Select...</option>
                      <option value="true">True</option>
                      <option value="false">False</option>
                    </select>
                  ) : (
                    <input
                      id="filter-value-input"
                      type={selectedColumn.type === 'number' ? 'number' : 'text'}
                      className="input"
                      value={filterValue}
                      onChange={(e) => setFilterValue(e.target.value)}
                      placeholder={selectedColumn.type === 'number' ? 'Enter number...' : 'Enter value...'}
                    />
                  )}
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

