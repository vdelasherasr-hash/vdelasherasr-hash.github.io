
import React from 'react';

interface IngredientChipProps {
  label: string;
  onRemove: () => void;
}

export const IngredientChip: React.FC<IngredientChipProps> = ({ label, onRemove }) => {
  return (
    <div className="flex items-center gap-2 bg-orange-100 text-orange-800 px-3 py-1.5 rounded-full text-sm font-medium animate-in fade-in zoom-in duration-200">
      {label}
      <button 
        onClick={onRemove}
        className="hover:text-orange-600 focus:outline-none"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
};
