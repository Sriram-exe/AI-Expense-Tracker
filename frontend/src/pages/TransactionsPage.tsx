import { useState } from 'react';
import TransactionEntry from '../components/TransactionEntry';
import TransactionList from '../components/TransactionList';
import TransactionEditModal from '../components/TransactionEditModal';
import { Transaction } from '../utils/api';

export default function TransactionsPage() {
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Transactions</h1>
      
      <div className="space-y-6">
        {/* Transaction Entry Form */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Transaction</h2>
          <TransactionEntry />
        </div>

        {/* Transaction List with Filters */}
        <TransactionList onEdit={handleEdit} />
      </div>

      {/* Edit Modal */}
      <TransactionEditModal
        transaction={editingTransaction}
        isOpen={isModalOpen}
        onClose={handleModalClose}
        onSuccess={handleModalClose}
      />
    </div>
  );
}
