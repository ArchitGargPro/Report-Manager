import React from 'react';
import { Column } from '@/services/api';
import { format } from 'date-fns';
import { MDViewer } from '@/components/MDViewer/MDViewer';

interface CellRendererProps {
  value: any;
  column: Column;
}

export function CellRenderer({ value, column }: CellRendererProps) {
  // Handle null/undefined values
  if (value === null || value === undefined) {
    return <span className="cell-empty">-</span>;
  }
  
  // Handle arrays (when single_value is false)
  const isArray = Array.isArray(value);
  if (isArray && !column.single_value) {
    if (value.length === 0) {
      return <span className="cell-empty">-</span>;
    }
    
    // Render each item in the array with proper formatting
    const formattedItems = value.map((item, index) => {
      if (item === null || item === undefined) {
        return '-';
      }
      
      // Handle boolean arrays
      if (column.type === 'boolean') {
        return item ? '✓' : '✗';
      }
      
      // Handle datetime/date/time arrays
      if (column.type === 'datetime' || column.type === 'date' || column.type === 'time') {
        try {
          let date: Date;
          if (typeof item === 'string') {
            date = new Date(item.trim());
          } else if (item instanceof Date) {
            date = item;
          } else {
            date = new Date(item);
          }
          
          if (isNaN(date.getTime())) {
            return 'Invalid date';
          }
          
          let dateFormat: string;
          if (column.format && 
              column.format.trim() !== '' && 
              column.format !== 'datetime' && 
              column.format !== 'date' && 
              column.format !== 'time') {
            dateFormat = column.format.trim();
          } else {
            if (column.type === 'time') {
              dateFormat = 'HH:mm';
            } else if (column.type === 'date') {
              dateFormat = 'dd/MM/yyyy';
            } else {
              dateFormat = 'dd/MM/yyyy HH:mm';
            }
          }
          
          if (column.type === 'datetime' && 
              dateFormat && 
              !dateFormat.match(/[Hhms]/)) {
            dateFormat = dateFormat + ' HH:mm';
          }
          
          try {
            return format(date, dateFormat);
          } catch (e) {
            const fallbackFormat = column.type === 'time' ? 'HH:mm' : column.type === 'date' ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm';
            try {
              return format(date, fallbackFormat);
            } catch {
              return 'Invalid date';
            }
          }
        } catch (e) {
          return 'Invalid date';
        }
      }
      
      // Handle number arrays
      if (column.type === 'number') {
        const num = parseFloat(item);
        if (isNaN(num)) {
          return '-';
        }
        if (column.format === 'currency') {
          return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        } else if (column.format === 'percent') {
          return `${(num * 100).toFixed(1)}%`;
        } else {
          return num.toLocaleString();
        }
      }
      
      // Handle string arrays (with formatting)
      let stringValue = String(item);
      if (column.format === 'uppercase') {
        stringValue = stringValue.toUpperCase();
      } else if (column.format === 'lowercase') {
        stringValue = stringValue.toLowerCase();
      } else if (column.format === 'capitalize') {
        stringValue = stringValue.charAt(0).toUpperCase() + stringValue.slice(1);
      }
      
      return stringValue;
    });
    
    return <span className="cell-array">{formattedItems.join(', ')}</span>;
  }
  
  // Handle boolean
  if (column.type === 'boolean') {
    return <span className="cell-boolean">{value ? '✓' : '✗'}</span>;
  }
  
  // Handle datetime, date, and time
  if (column.type === 'datetime' || column.type === 'date' || column.type === 'time') {
    try {
      // Handle null/undefined/empty values
      if (value === null || value === undefined || value === '') {
        return <span className="cell-empty">-</span>;
      }
      
      let date: Date;
      
      // Handle ISO format strings
      if (typeof value === 'string') {
        // Trim whitespace
        const trimmedValue = value.trim();
        
        // Check if it's already a valid ISO string
        if (!trimmedValue) {
          return <span className="cell-empty">-</span>;
        }
        
        // Parse ISO string: "2025-11-09T18:30:00+00:00" or "2025-11-09T18:30:00Z" or "2025-11-09"
        date = new Date(trimmedValue);
        
        // Validate the parsed date
        if (isNaN(date.getTime())) {
          console.warn('Invalid date string:', trimmedValue, 'for column:', column.key_path);
          return <span className="cell-error">Invalid date</span>;
        }
      } else if (value instanceof Date) {
        date = value;
        if (isNaN(date.getTime())) {
          return <span className="cell-error">Invalid date</span>;
        }
      } else if (typeof value === 'number') {
        // Handle timestamp
        date = new Date(value);
        if (isNaN(date.getTime())) {
          return <span className="cell-error">Invalid date</span>;
        }
      } else {
        // Try to convert to string and parse
        const stringValue = String(value);
        if (!stringValue || stringValue === 'null' || stringValue === 'undefined') {
          return <span className="cell-empty">-</span>;
        }
        date = new Date(stringValue);
        if (isNaN(date.getTime())) {
          console.warn('Invalid date value:', value, 'type:', typeof value, 'for column:', column.key_path);
          return <span className="cell-error">Invalid date</span>;
        }
      }
      
      // Use column format if available, otherwise use defaults based on type
      let dateFormat: string;
      
      // Check if format is explicitly set and not empty
      // Also exclude type names that might be mistakenly stored as format
      if (column.format && 
          column.format.trim() !== '' && 
          column.format !== 'datetime' && 
          column.format !== 'date' && 
          column.format !== 'time') {
        // Use the format from column config
        dateFormat = column.format.trim();
      } else {
        // Default formats based on type
        if (column.type === 'time') {
          dateFormat = 'HH:mm';
        } else if (column.type === 'date') {
          dateFormat = 'dd/MM/yyyy';
        } else {
          dateFormat = 'dd/MM/yyyy HH:mm';
        }
      }
      
      // For datetime type, ensure time is included if format doesn't specify it
      // Only append time if format doesn't already have time components
      if (column.type === 'datetime' && 
          dateFormat && 
          !dateFormat.match(/[Hhms]/)) {
        // No time component found, append default time format
        dateFormat = dateFormat + ' HH:mm';
      }
      
      // Validate format string before using it
      try {
        // Use date-fns format function with the format from column config
        const formatted = format(date, dateFormat);
        return <span className="cell-datetime">{formatted}</span>;
      } catch (formatError) {
        console.warn('Date format error:', formatError, 'format:', dateFormat, 'date:', date, 'value:', value, 'column:', column.key_path, 'column.format:', column.format);
        // Fallback to default format if custom format fails
        const fallbackFormat = column.type === 'time' ? 'HH:mm' : column.type === 'date' ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm';
        try {
          const formatted = format(date, fallbackFormat);
          return <span className="cell-datetime">{formatted}</span>;
        } catch (e) {
          console.error('Fallback format also failed:', e, 'date:', date, 'value:', value, 'fallbackFormat:', fallbackFormat);
          return <span className="cell-error">Invalid date</span>;
        }
      }
    } catch (e) {
      console.error('Date rendering error:', e, 'value:', value, 'column:', column.key_path, 'type:', column.type);
      return <span className="cell-error">Invalid date</span>;
    }
  }
  
  // Handle number with formatting
  if (column.type === 'number') {
    const num = parseFloat(value);
    if (isNaN(num)) {
      return <span className="cell-empty">-</span>;
    }
    
    if (column.format === 'currency') {
      return <span className="cell-number">${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>;
    } else if (column.format === 'percent') {
      return <span className="cell-number">{(num * 100).toFixed(1)}%</span>;
    } else {
      return <span className="cell-number">{num.toLocaleString()}</span>;
    }
  }
  
  // Handle array
  if (column.type === 'array' && Array.isArray(value)) {
    return <span className="cell-array">{value.join(', ')}</span>;
  }
  
  // Handle string - always use MDViewer for string type
  const stringValue = String(value);
  
  // Apply text formatting before markdown rendering
  let formattedValue = stringValue;
  if (column.format === 'uppercase') {
    formattedValue = formattedValue.toUpperCase();
  } else if (column.format === 'lowercase') {
    formattedValue = formattedValue.toLowerCase();
  } else if (column.format === 'capitalize') {
    formattedValue = formattedValue.charAt(0).toUpperCase() + formattedValue.slice(1);
  }
  
  // Use MDViewer for all string types
  return (
    <div className="cell-markdown">
      <MDViewer content={formattedValue} />
    </div>
  );
}

