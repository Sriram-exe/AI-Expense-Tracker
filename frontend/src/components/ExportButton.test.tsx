import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ExportButton from './ExportButton';
import { api } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    transactions: {
      export: vi.fn(),
    },
  },
}));

describe('ExportButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock URL.createObjectURL and URL.revokeObjectURL
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    global.URL.revokeObjectURL = vi.fn();
    
    // Mock document.createElement for download link
    const mockLink = {
      href: '',
      download: '',
      click: vi.fn(),
    };
    vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);
    vi.spyOn(document.body, 'appendChild').mockImplementation(() => mockLink as any);
    vi.spyOn(document.body, 'removeChild').mockImplementation(() => mockLink as any);
  });

  it('renders export button', () => {
    render(<ExportButton />);
    expect(screen.getByRole('button', { name: /export transactions/i })).toBeInTheDocument();
  });

  it('opens modal when export button is clicked', () => {
    render(<ExportButton />);
    
    const exportButton = screen.getByRole('button', { name: /export transactions/i });
    fireEvent.click(exportButton);
    
    expect(screen.getByText('Export Transactions')).toBeInTheDocument();
  });

  it('displays format selector with CSV and JSON options', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const formatSelect = screen.getByLabelText(/export format/i);
    expect(formatSelect).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /csv/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /json/i })).toBeInTheDocument();
  });

  it('displays date range selectors', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
  });

  it('defaults to CSV format', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const formatSelect = screen.getByLabelText(/export format/i) as HTMLSelectElement;
    expect(formatSelect.value).toBe('csv');
  });

  it('allows changing format to JSON', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const formatSelect = screen.getByLabelText(/export format/i);
    fireEvent.change(formatSelect, { target: { value: 'json' } });
    
    expect((formatSelect as HTMLSelectElement).value).toBe('json');
  });

  it('validates that start date is before end date', async () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const startDateInput = screen.getByLabelText(/start date/i);
    const endDateInput = screen.getByLabelText(/end date/i);
    
    fireEvent.change(startDateInput, { target: { value: '2024-12-31' } });
    fireEvent.change(endDateInput, { target: { value: '2024-01-01' } });
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.getByText(/start date must be before end date/i)).toBeInTheDocument();
    });
    
    expect(api.transactions.export).not.toHaveBeenCalled();
  });

  it('exports transactions with selected format', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockResolvedValue(mockBlob),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(api.transactions.export).toHaveBeenCalledWith('csv', {});
    });
  });

  it('exports transactions with date range filters', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockResolvedValue(mockBlob),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const startDateInput = screen.getByLabelText(/start date/i);
    const endDateInput = screen.getByLabelText(/end date/i);
    
    fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });
    fireEvent.change(endDateInput, { target: { value: '2024-12-31' } });
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(api.transactions.export).toHaveBeenCalledWith('csv', {
        startDate: '2024-01-01',
        endDate: '2024-12-31',
      });
    });
  });

  it('triggers file download on successful export', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockResolvedValue(mockBlob),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(global.URL.createObjectURL).toHaveBeenCalledWith(mockBlob);
    });
    
    const mockLink = document.createElement('a') as any;
    expect(mockLink.click).toHaveBeenCalled();
    expect(global.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('closes modal after successful export', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockResolvedValue(mockBlob),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Export Transactions')).not.toBeInTheDocument();
    });
  });

  it('displays error message on export failure', async () => {
    vi.mocked(api.transactions.export).mockRejectedValue(new Error('Export failed'));
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.getByText(/export failed/i)).toBeInTheDocument();
    });
  });

  it('closes modal when cancel button is clicked', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelButton);
    
    expect(screen.queryByText('Export Transactions')).not.toBeInTheDocument();
  });

  it('closes modal when clicking outside', () => {
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const modal = screen.getByText('Export Transactions').closest('div')?.parentElement;
    if (modal?.parentElement) {
      fireEvent.click(modal.parentElement);
    }
    
    expect(screen.queryByText('Export Transactions')).not.toBeInTheDocument();
  });

  it('disables buttons while exporting', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(mockBlob), 100))),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /exporting/i })).toBeDisabled();
    });
  });

  it('resets form after successful export', async () => {
    const mockBlob = new Blob(['test data'], { type: 'text/csv' });
    const mockResponse = {
      blob: vi.fn().mockResolvedValue(mockBlob),
    };
    
    vi.mocked(api.transactions.export).mockResolvedValue(mockResponse as any);
    
    render(<ExportButton />);
    
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const startDateInput = screen.getByLabelText(/start date/i);
    const endDateInput = screen.getByLabelText(/end date/i);
    
    fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });
    fireEvent.change(endDateInput, { target: { value: '2024-12-31' } });
    
    const exportButton = screen.getByRole('button', { name: /^export$/i });
    fireEvent.click(exportButton);
    
    await waitFor(() => {
      expect(screen.queryByText('Export Transactions')).not.toBeInTheDocument();
    });
    
    // Reopen modal and check that form is reset
    fireEvent.click(screen.getByRole('button', { name: /export transactions/i }));
    
    const newStartDateInput = screen.getByLabelText(/start date/i) as HTMLInputElement;
    const newEndDateInput = screen.getByLabelText(/end date/i) as HTMLInputElement;
    
    expect(newStartDateInput.value).toBe('');
    expect(newEndDateInput.value).toBe('');
  });
});
