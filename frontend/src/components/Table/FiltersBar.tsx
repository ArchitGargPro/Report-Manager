import React from 'react';
import { FilterParam, Column } from '@/services/api';

interface FiltersBarProps {
  filters: FilterParam[];
  columns: Column[];
  onFiltersChange: (filters: FilterParam[]) => void;
}

export function FiltersBar({ filters, columns, onFiltersChange }: FiltersBarProps) {
  const handleRemoveFilter = (index: number) => {
    const newFilters = filters.filter((_, i) => i !== index);
    onFiltersChange(newFilters);
  };
  
  const handleClearAll = () => {
    onFiltersChange([]);
  };
  
  const getColumnLabel = (keyPath: string) => {
    const column = columns.find(c => c.key_path === keyPath);
    return column?.label || keyPath;
  };
  
  const formatFilterValue = (filter: FilterParam) => {
    const opLabels: Record<string, string> = {
      eq: '=',
      ne: '≠',
      lt: 'before',
      gt: 'after',
      lte: 'on or before',
      gte: 'on or after',
      contains: 'contains',
      in: 'in',
    };
    
    const op = opLabels[filter.op] || filter.op;
    let value = Array.isArray(filter.value) ? filter.value.join(', ') : filter.value;
    
    // Format date/time values for display
    const column = columns.find(c => c.key_path === filter.key);
    if (column && (column.type === 'datetime' || column.type === 'date' || column.type === 'time')) {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          if (column.type === 'time') {
            value = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
          } else if (column.type === 'date') {
            value = date.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
          } else {
            value = date.toLocaleString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
          }
        }
      } catch (e) {
        // Keep original value if parsing fails
      }
    }
    
    return `${getColumnLabel(filter.key)} ${op} ${value}`;
  };
  
  return (
    <div className="filters-bar">
      <div className="filters-chips">
        <span className="filters-label">Active Filters:</span>
        {filters.map((filter, index) => (
          <div key={index} className="filter-chip">
            <span>{formatFilterValue(filter)}</span>
            <button
              className="filter-chip-remove"
              onClick={() => handleRemoveFilter(index)}
              aria-label="Remove filter"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button className="btn btn-sm" onClick={handleClearAll}>
        Clear All
      </button>
    </div>
  );
}

