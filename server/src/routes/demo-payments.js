import { Router } from 'express';
import { randomUUID } from 'node:crypto';

const demoFees = {
  student: [
    { id: 'student-demo-tuition', title: 'Demo semester tuition', amountPaise: 2500000 },
    { id: 'student-demo-library', title: 'Demo library and lab fee', amountPaise: 200000 }
  ],
  faculty: [
    { id: 'faculty-demo-development', title: 'Demo faculty development fee', amountPaise: 500000 },
    { id: 'faculty-demo-resource', title: 'Demo faculty resource fee', amountPaise: 150000 }
  ]
};

const paymentMethods = new Set(['demo_upi', 'demo_card', 'demo_netbanking']);
const simulatedOutcomes = new Set(['success', 'failed']);
const DEMO_PROCESSING_DELAY_MS = 500;

function waitForDemoProcessing() {
  return new Promise((resolve) => setTimeout(resolve, DEMO_PROCESSING_DELAY_MS));
}

function getUserFees(user, transactions) {
  return (demoFees[user.role] || []).map((fee) => {
    const paidTransaction = transactions.find((transaction) =>
      transaction.feeId === fee.id && transaction.status === 'success'
    );
    return {
      ...fee,
      currency: 'INR',
      status: paidTransaction ? 'paid' : 'due',
      paidTransactionId: paidTransaction?.id || null
    };
  });
}

function summarizePayments(transactions) {
  const summary = {
    totalTransactions: transactions.length,
    success: 0,
    failed: 0,
    pending: 0,
    successfulAmountPaise: 0,
    byRole: {
      student: { totalTransactions: 0, success: 0, failed: 0, pending: 0, successfulAmountPaise: 0 },
      faculty: { totalTransactions: 0, success: 0, failed: 0, pending: 0, successfulAmountPaise: 0 }
    }
  };

  for (const transaction of transactions) {
    summary[transaction.status] += 1;
    const roleSummary = summary.byRole[transaction.userRole];
    if (roleSummary) {
      roleSummary.totalTransactions += 1;
      roleSummary[transaction.status] += 1;
    }
    if (transaction.status === 'success') {
      summary.successfulAmountPaise += transaction.amountPaise;
      if (roleSummary) roleSummary.successfulAmountPaise += transaction.amountPaise;
    }
  }
  return summary;
}

export function createDemoPaymentRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  findUserById
}) {
  const router = Router();

  router.get('/admin', requireAuth, requireRole('admin'), (req, res) => {
    const roleFilter = req.query.role;
    const statusFilter = req.query.status;
    if (roleFilter !== undefined && !['student', 'faculty'].includes(roleFilter)) {
      return res.status(400).json({ message: 'Choose student or faculty as the role filter.' });
    }
    if (statusFilter !== undefined && !['success', 'failed', 'pending'].includes(statusFilter)) {
      return res.status(400).json({ message: 'Choose success, failed, or pending as the status filter.' });
    }

    const transactions = appState.demoPayments
      .filter((transaction) => !roleFilter || transaction.userRole === roleFilter)
      .filter((transaction) => !statusFilter || transaction.status === statusFilter)
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .map((transaction) => {
        const user = findUserById(transaction.userId);
        return {
          ...transaction,
          user: user
            ? {
                name: user.name,
                email: user.email,
                studentId: user.studentId || user.rollNo || user.enrollmentNumber || null
              }
            : null
        };
      });

    return res.json({
      data: {
        summary: summarizePayments(appState.demoPayments),
        transactions
      }
    });
  });

  router.get('/', requireAuth, requireRole('student', 'faculty'), (req, res) => {
    const transactions = appState.demoPayments
      .filter((transaction) => transaction.userId === req.user.id)
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
    return res.json({
      data: {
        fees: getUserFees(req.user, transactions),
        transactions
      }
    });
  });

  router.post('/', requireAuth, requireRole('student', 'faculty'), asyncHandler(async (req, res) => {
    const { feeId, method, outcome } = req.body;
    if (typeof feeId !== 'string' || typeof method !== 'string' || typeof outcome !== 'string') {
      return res.status(400).json({ message: 'Choose a demo fee, payment method, and simulated outcome.' });
    }
    if (!paymentMethods.has(method)) {
      return res.status(400).json({ message: 'Choose Demo UPI, Demo Card, or Demo Net Banking.' });
    }
    if (!simulatedOutcomes.has(outcome)) {
      return res.status(400).json({ message: 'Choose a simulated successful or failed payment.' });
    }

    const fee = (demoFees[req.user.role] || []).find((item) => item.id === feeId);
    if (!fee) return res.status(400).json({ message: 'This demo fee is not available for your account role.' });
    const existingFeePayment = appState.demoPayments.find((transaction) =>
      transaction.userId === req.user.id &&
      transaction.feeId === fee.id &&
      ['pending', 'success'].includes(transaction.status)
    );
    if (existingFeePayment) {
      return res.status(409).json({
        message: existingFeePayment.status === 'pending'
          ? 'A demo payment for this fee is already processing.'
          : 'This demo fee has already been paid.'
      });
    }
    if (req.body.amountPaise !== undefined && req.body.amountPaise !== fee.amountPaise) {
      return res.status(400).json({ message: 'The demo fee amount is fixed by the server and cannot be changed.' });
    }

    const createdAt = new Date().toISOString();
    const transaction = {
      id: randomUUID(),
      transactionId: `DEMO-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`,
      userId: req.user.id,
      userRole: req.user.role,
      feeId: fee.id,
      feeTitle: fee.title,
      amountPaise: fee.amountPaise,
      currency: 'INR',
      method,
      status: 'pending',
      demoMode: true,
      createdAt,
      completedAt: null
    };

    appState.demoPayments.push(transaction);
    try {
      await persistItem('demoPayments', transaction);
    } catch (error) {
      appState.demoPayments = appState.demoPayments.filter((entry) => entry.id !== transaction.id);
      throw error;
    }
    await waitForDemoProcessing();

    const completedTransaction = {
      ...transaction,
      status: outcome,
      completedAt: new Date().toISOString()
    };
    await persistItem('demoPayments', completedTransaction);
    const transactionIndex = appState.demoPayments.findIndex((entry) => entry.id === transaction.id);
    if (transactionIndex !== -1) appState.demoPayments[transactionIndex] = completedTransaction;

    return res.status(201).json({ data: completedTransaction });
  }));

  return router;
}
