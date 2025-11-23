import React from 'react';
import { Column } from '@/services/api';

interface ColumnHeaderProps {
  column: Column;
}

export function ColumnHeader({ column }: ColumnHeaderProps) {
  return (
    <div className="column-header">
      <span className="column-label">{column.label}</span>
      {column.filterable && <span className="filter-indicator" title="Filterable">⚡</span>}
    </div>
  );
}

