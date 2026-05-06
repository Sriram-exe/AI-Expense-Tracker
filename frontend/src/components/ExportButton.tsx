import { useState, FormEvent, ChangeEvent } from 'react';
import { api } from '../utils/api';

/**
 * ExportButton Component
 * 
 * Provides an interface for exporting transaction data in CSV or JSON format.
 * Allows users to select format and optional date range filtering.
 * 
 * Requirements: 10.1, 10.2, 10.3, 10.4
 */
export default function ExportButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const handleFormatChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setFormat(e.target.value as 'csv' | 'json');
    setError('');
  };

  const handleStartDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setStartDate(e.target.value);
    setError('');
  };

  const handleEndDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setEndDate(e.target.value);
    setError('');
  };

  const validateDateRange = (): string | null => {
    if (startDate && endDate && startDate > endDate) {
      return 'Start date must be before end date';
    }
    return null;
  };

  const handleExport = async (e: FormEvent) => {
    e.preventDefault();

    const validationError = validateDateRange();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setIsExporting(true);
      setError('');

      const filters: { startDate?: string; endDate?: string } = {};
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const response = await api.transactions.export(format, filters);

      // Get the blob from the response
      const blob = await response.blob();
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      // Generate filename with current date
      const filename = `transactions-${new Date().toISOString().split('T')[0]}.${format}`;
      link.download = filename;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      // Close modal on success
      setIsOpen(false);
      
      // Reset form
      setStartDate('');
      setEndDate('');
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to export transactions');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleCancel = () => {
    setIsOpen(false);
    setError('');
    setStartDate('');
    setEndDate('');
  };

  return (
    <>
      {/* Export Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="btn-secondary"
        aria-label="Export transactions"
      >
        <svg
          className="w-5 h-5 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        Export
      </button>

      {/* Export Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={handleCancel}
        >
          <div
            className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Export Transactions
            </h2>

            <form onSubmit={handleExport} className="space-y-4" noValidate>
              {/* Format Selector */}
              <div>
                <label htmlFor="format" className="label">
                  Format
                </label>
                <select
                  id="format"
                  name="format"
                  value={format}
                  onChange={handleFormatChange}
                  disabled={isExporting}
                  className="input-field"
                  aria-label="Export format"
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
                <p className="text-sm text-gray-500 mt-1">
                  {format === 'csv'
                    ? 'Comma-separated values, compatible with Excel'
                    : 'JavaScript Object Notation, for programmatic use'}
                </p>
              </div>

              {/* Date Range Selector */}
              <div className="space-y-3">
                <p className="text-sm font-medium text-gray-700">
                  Date Range (Optional)
                </p>
                
                <div>
                  <label htmlFor="startDate" className="label">
                    Start Date
                  </label>
                  <input
                    id="startDate"
                    name="startDate"
                    type="date"
                    value={startDate}
                    onChange={handleStartDateChange}
                    disabled={isExporting}
                    className="input-field"
                    aria-label="Start date"
                  />
                </div>

                <div>
                  <label htmlFor="endDate" className="label">
                    End Date
                  </label>
                  <input
                    id="endDate"
                    name="endDate"
                    type="date"
                    value={endDate}
                    onChange={handleEndDateChange}
                    disabled={isExporting}
                    className="input-field"
                    aria-label="End date"
                  />
                </div>

                <p className="text-xs text-gray-500">
                  Leave empty to export all transactions
                </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="error-message" role="alert">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isExporting}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isExporting}
                  className="btn-primary flex-1"
                >
                  {isExporting ? 'Exporting...' : 'Export'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
