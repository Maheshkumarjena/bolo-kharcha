export interface RoomMemberProfile {
  user_id: string;
  display_name: string;
  role: 'owner' | 'member';
  joined_at: string;
}

export interface RoomExpenseItem {
  id: string;
  room_id: string;
  paid_by: string;
  paid_by_name?: string;
  amount: number;
  title: string;
  category_slug?: string;
  split_type: 'equal' | 'custom';
  split_details?: Record<string, number> | null;
  occurred_on: string;
  created_at: string;
}

export interface MemberBalance {
  user_id: string;
  display_name: string;
  totalPaid: number;
  totalShare: number;
  netBalance: number; // positive = is owed, negative = owes
}

export interface SettlementStep {
  from_id: string;
  from_name: string;
  to_id: string;
  to_name: string;
  amount: number;
}

/**
 * Generate a clean, unique 6-character room join code (e.g. GOA892)
 */
export function generateRoomCode(prefixName?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  if (prefixName && prefixName.trim().length >= 3) {
    const cleanPrefix = prefixName.trim().replace(/[^A-Za-z0-9]/g, '').substring(0, 3).toUpperCase();
    if (cleanPrefix.length === 3) code = cleanPrefix;
  }
  while (code.length < 6) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Calculate member balances and debt settlements for a room
 */
export function calculateRoomBalances(
  members: RoomMemberProfile[],
  expenses: RoomExpenseItem[]
): {
  balances: MemberBalance[];
  settlements: SettlementStep[];
  totalGroupSpend: number;
} {
  const memberMap = new Map<string, RoomMemberProfile>();
  const balancesMap = new Map<string, { totalPaid: number; totalShare: number }>();

  members.forEach((m) => {
    memberMap.set(m.user_id, m);
    balancesMap.set(m.user_id, { totalPaid: 0, totalShare: 0 });
  });

  let totalGroupSpend = 0;

  expenses.forEach((exp) => {
    const amt = Number(exp.amount || 0);
    totalGroupSpend += amt;

    // Credit the payer
    const payerStats = balancesMap.get(exp.paid_by);
    if (payerStats) {
      payerStats.totalPaid += amt;
    }

    // Debit the members based on split
    if (exp.split_type === 'custom' && exp.split_details && Object.keys(exp.split_details).length > 0) {
      Object.entries(exp.split_details).forEach(([uId, shareAmt]) => {
        const stats = balancesMap.get(uId);
        if (stats) {
          stats.totalShare += Number(shareAmt || 0);
        }
      });
    } else {
      // Equal split among all current room members
      const activeMemberCount = members.length || 1;
      const sharePerMember = amt / activeMemberCount;
      members.forEach((m) => {
        const stats = balancesMap.get(m.user_id);
        if (stats) {
          stats.totalShare += sharePerMember;
        }
      });
    }
  });

  const balances: MemberBalance[] = members.map((m) => {
    const stats = balancesMap.get(m.user_id) || { totalPaid: 0, totalShare: 0 };
    return {
      user_id: m.user_id,
      display_name: m.display_name,
      totalPaid: Math.round(stats.totalPaid * 100) / 100,
      totalShare: Math.round(stats.totalShare * 100) / 100,
      netBalance: Math.round((stats.totalPaid - stats.totalShare) * 100) / 100,
    };
  });

  // Calculate settlement steps (Greedy debtor-creditor matching)
  const debtors: { user_id: string; name: string; amount: number }[] = [];
  const creditors: { user_id: string; name: string; amount: number }[] = [];

  balances.forEach((b) => {
    if (b.netBalance < -0.01) {
      debtors.push({ user_id: b.user_id, name: b.display_name, amount: Math.abs(b.netBalance) });
    } else if (b.netBalance > 0.01) {
      creditors.push({ user_id: b.user_id, name: b.display_name, amount: b.netBalance });
    }
  });

  const settlements: SettlementStep[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const settleAmt = Math.min(debtor.amount, creditor.amount);
    if (settleAmt > 0.01) {
      settlements.push({
        from_id: debtor.user_id,
        from_name: debtor.name,
        to_id: creditor.user_id,
        to_name: creditor.name,
        amount: Math.round(settleAmt * 100) / 100,
      });
    }

    debtor.amount -= settleAmt;
    creditor.amount -= settleAmt;

    if (debtor.amount <= 0.01) dIdx++;
    if (creditor.amount <= 0.01) cIdx++;
  }

  return {
    balances,
    settlements,
    totalGroupSpend: Math.round(totalGroupSpend * 100) / 100,
  };
}
