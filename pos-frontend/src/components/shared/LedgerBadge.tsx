import React from 'react';
import { FaWallet } from 'react-icons/fa';

const LedgerBadge: React.FC = () => {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-full bg-dhaba-orange/15 px-2 py-0.5 text-xs font-bold text-dhaba-orange">
      <FaWallet /> Ledger
    </span>
  );
};

export default LedgerBadge;
