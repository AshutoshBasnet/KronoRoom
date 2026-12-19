import React from 'react';
import { Search, X } from 'lucide-react';

export const FilterBar = ({
  search,
  setSearch,
  selectedBuilding,
  setSelectedBuilding,
  selectedType,
  setSelectedType,
  minCapacity,
  setMinCapacity,
  onlyAvailable,
  setOnlyAvailable,
  buildings = [],
  totalRooms = 0,
  filteredCount = 0
}) => {
  const isFiltered =
    search ||
    selectedBuilding !== 'all' ||
    selectedType !== 'all' ||
    minCapacity > 0 ||
    onlyAvailable;

  const handleReset = () => {
    setSearch('');
    setSelectedBuilding('all');
    setSelectedType('all');
    setMinCapacity(0);
    setOnlyAvailable(false);
  };

  const categories = [
    { id: 'all', label: `All Venues (${totalRooms})` },
    { id: 'written_exam_hall', label: 'Alumni Block Halls (3)' },
    { id: 'computer_lab', label: 'Computer Labs (3)' }
  ];

  return (
    <div className="krono-card rounded-lg p-4 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by room code, block, or equipment..."
            className="w-full bg-white border border-slate-300 rounded-md pl-9 pr-8 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented Type Filter + Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedType(cat.id)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  selectedType === cat.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <select
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value)}
            className="bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Blocks</option>
            {buildings.map((b, i) => (
              <option key={i} value={b}>
                {b}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={() => setOnlyAvailable(!onlyAvailable)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <span>Unoccupied only</span>
          </label>

          {isFiltered && (
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-medium text-blue-700 hover:underline px-1.5 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          Showing <strong className="text-slate-800 font-semibold">{filteredCount}</strong> of{' '}
          <strong className="text-slate-800 font-semibold">{totalRooms}</strong> configured venues
        </span>
        <span className="font-mono">Alumni Block (30 seats) &middot; Computer Labs (20 seats)</span>
      </div>
    </div>
  );
};

export default FilterBar;
