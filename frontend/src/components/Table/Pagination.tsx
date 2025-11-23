import React from 'react';

interface PaginationProps {
  currentPage: number;
  perPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
}

export function Pagination({
  currentPage,
  perPage,
  total,
  onPageChange,
  onPerPageChange,
}: PaginationProps) {
  const totalPages = Math.ceil(total / perPage);
  const startItem = (currentPage - 1) * perPage + 1;
  const endItem = Math.min(currentPage * perPage, total);
  
  const handlePrevious = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };
  
  const handleNext = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };
  
  const handlePerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onPerPageChange(parseInt(e.target.value, 10));
  };
  
  return (
    <div className="pagination">
      <div className="pagination-info">
        <span className="text-sm text-muted">
          Showing {startItem} to {endItem} of {total} entries
        </span>
      </div>
      
      <div className="pagination-controls">
        <select
          className="pagination-select"
          value={perPage}
          onChange={handlePerPageChange}
        >
          <option value="10">10 per page</option>
          <option value="25">25 per page</option>
          <option value="50">50 per page</option>
          <option value="100">100 per page</option>
        </select>
        
        <div className="pagination-buttons">
          <button
            className="btn btn-sm"
            onClick={handlePrevious}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          
          <span className="pagination-current">
            Page {currentPage} of {totalPages}
          </span>
          
          <button
            className="btn btn-sm"
            onClick={handleNext}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

