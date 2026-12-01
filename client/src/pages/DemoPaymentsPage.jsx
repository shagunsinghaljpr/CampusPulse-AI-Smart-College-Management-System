import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  ArrowDownToLine,
  BadgeCheck,
  Banknote,
  Building2,
  CreditCard,
  LoaderCircle,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  WalletCards
} from 'lucide-react';
import CampusAppFrame from '../components/CampusAppFrame';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const paymentMethods = [
  { id: 'demo_upi', title: 'Demo UPI', description: 'Simulated UPI checkout', icon: Smartphone },
  { id: 'demo_card', title: 'Demo Card', description: 'No card details required', icon: CreditCard },
  { id: 'demo_netbanking', title: 'Demo Net Banking', description: 'Simulated bank redirect', icon: Building2 }
];

function formatAmount(amountPaise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format((amountPaise || 0) / 100);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN');
}

function statusLabel(status) {
  return status === 'success' ? 'Successful' : status === 'failed' ? 'Failed' : 'Pending';
}

function downloadReceipt(transaction) {
  const receipt = [
    'CAMPUSPULSE AI — DEMO PAYMENT RECEIPT',
    'DEMO MODE – No real money will be deducted.',
    '',
    `Transaction ID: ${transaction.transactionId}`,
    `Fee: ${transaction.feeTitle}`,
    `Amount: ${formatAmount(transaction.amountPaise)}`,
    `Payment method: ${paymentMethods.find((method) => method.id === transaction.method)?.title || 'Demo payment'}`,
    `Status: ${statusLabel(transaction.status)}`,
    `Role: ${transaction.userRole}`,
    `Created: ${formatDate(transaction.createdAt)}`,
    `Completed: ${formatDate(transaction.completedAt)}`,
    '',
    'This receipt confirms a simulated transaction only. It is not proof of a real payment.'
  ].join('\r\n');
  const file = new Blob(['\uFEFF', receipt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${transaction.transactionId}-demo-receipt.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TransactionHistory({ transactions, admin = false }) {
  if (!transactions.length) {
    return <p className="app-empty">No demo transactions match this view yet.</p>;
  }
  return (
    <div className="demo-payment-table-wrap">
      <table className="demo-payment-table">
        <thead>
          <tr>
            {admin && <th>User / role</th>}
            <th>Transaction</th>
            <th>Fee</th>
            <th>Amount</th>
            <th>Method</th>
            <th>Status</th>
            <th>Date</th>
            {!admin && <th>Receipt</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => (
            <tr key={transaction.id}>
              {admin && (
                <td>
                  <strong>{transaction.user?.name || 'Account unavailable'}</strong>
                  <small>{transaction.userRole}{transaction.user?.studentId ? ` · ${transaction.user.studentId}` : ''}</small>
                </td>
              )}
              <td><code>{transaction.transactionId}</code></td>
              <td>{transaction.feeTitle}</td>
              <td>{formatAmount(transaction.amountPaise)}</td>
              <td>{paymentMethods.find((method) => method.id === transaction.method)?.title || transaction.method}</td>
              <td><span className={`demo-payment-status ${transaction.status}`}>{statusLabel(transaction.status)}</span></td>
              <td>{formatDate(transaction.createdAt)}</td>
              {!admin && (
                <td>
                  {transaction.status !== 'pending' && (
                    <button
                      type="button"
                      className="demo-payment-receipt-button"
                      onClick={() => downloadReceipt(transaction)}
                      aria-label={`Download receipt for ${transaction.transactionId}`}
                    >
                      <ArrowDownToLine size={15} /> Receipt
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdminPaymentView({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = {};
    if (role) params.role = role;
    if (status) params.status = status;
    axios.get(`${API_BASE}/demo-payments/admin`, {
      headers: { Authorization: `Bearer ${token}` },
      params,
      signal: controller.signal
    }).then(({ data: response }) => {
      setData(response.data);
      setError('');
    }).catch((requestError) => {
      if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError') return;
      setError(requestError.response?.data?.message || 'Could not load payment analytics.');
    });
    return () => controller.abort();
  }, [refreshKey, role, status, token]);

  const summary = data?.summary;
  const roleStats = useMemo(() => [
    ['Students', summary?.byRole.student],
    ['Faculty', summary?.byRole.faculty]
  ], [summary]);

  return (
    <>
      <section className="demo-payment-metrics" aria-label="Demo payment analytics">
        {[
          ['Successful', summary?.success ?? 0, 'success'],
          ['Failed', summary?.failed ?? 0, 'failed'],
          ['Pending', summary?.pending ?? 0, 'pending'],
          ['Successful demo value', formatAmount(summary?.successfulAmountPaise), 'amount']
        ].map(([label, value, kind]) => (
          <article className={`demo-payment-metric ${kind}`} key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </section>

      <section className="app-panel demo-payment-admin-role-grid" aria-label="Payment totals by user role">
        {roleStats.map(([label, stats]) => (
          <div key={label}>
            <h2>{label}</h2>
            <p>{stats?.totalTransactions ?? 0} transactions · {stats?.success ?? 0} successful · {stats?.failed ?? 0} failed · {stats?.pending ?? 0} pending</p>
            <strong>{formatAmount(stats?.successfulAmountPaise)} successful demo value</strong>
          </div>
        ))}
      </section>

      <section className="app-panel demo-payment-history-panel">
        <div className="app-panel-heading">
          <div>
            <span className="app-panel-kicker">Read-only analytics</span>
            <h2>All demo transactions</h2>
          </div>
          <button type="button" className="demo-payment-refresh" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </button>
        </div>
        <div className="demo-payment-filters">
          <label>
            User role
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="">All roles</option>
              <option value="student">Students</option>
              <option value="faculty">Faculty</option>
            </select>
          </label>
          <label>
            Payment status
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              <option value="success">Successful</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </select>
          </label>
        </div>
        {error && <p className="demo-payment-error" role="alert">{error}</p>}
        {!data && !error ? <p className="app-empty" role="status">Loading analytics…</p> : (
          <TransactionHistory transactions={data?.transactions || []} admin />
        )}
        <p className="demo-payment-disclaimer">Read-only simulated records. Admins cannot convert or mark these as real payments.</p>
      </section>
    </>
  );
}

export default function DemoPaymentsPage() {
  const { user, token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selectedFeeId, setSelectedFeeId] = useState('');
  const [method, setMethod] = useState('demo_upi');
  const [outcome, setOutcome] = useState('success');
  const [paying, setPaying] = useState(false);
  const [result, setResult] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (user?.role === 'admin') return undefined;
    const controller = new AbortController();
    axios.get(`${API_BASE}/demo-payments`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    }).then(({ data: response }) => {
      setData(response.data);
      setSelectedFeeId((current) => current || response.data.fees.find((fee) => fee.status === 'due')?.id || '');
      setError('');
    }).catch((requestError) => {
      if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError') return;
      setError(requestError.response?.data?.message || 'Could not load your demo fees and payment history.');
    });
    return () => controller.abort();
  }, [refreshKey, token, user?.role]);

  const selectedFee = data?.fees.find((fee) => fee.id === selectedFeeId);
  const submitPayment = async (event) => {
    event.preventDefault();
    if (!selectedFee || paying) return;
    setPaying(true);
    setResult(null);
    setError('');
    try {
      const response = await axios.post(`${API_BASE}/demo-payments`, {
        feeId: selectedFee.id,
        method,
        outcome
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResult(response.data.data);
      setRefreshKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Demo payment could not be completed. Please retry.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <CampusAppFrame currentPage="Demo Payments">
      <main className="demo-payments-page">
        <header className="demo-payment-intro">
          <span className="demo-payment-eyebrow"><WalletCards size={16} /> Student & faculty services</span>
          <h1>Demo fee payments</h1>
          <p>Try a simulated checkout and review your own transaction history. No card, UPI ID, or bank information is requested.</p>
          <div className="demo-payment-mode-notice" role="note">
            <ShieldCheck size={19} />
            <strong>DEMO MODE – No real money will be deducted.</strong>
          </div>
        </header>

        {user?.role === 'admin' ? (
          <AdminPaymentView token={token} />
        ) : (
          <>
            <section className="demo-fee-grid" aria-label="Demo fee catalogue">
              {!data && !error && <p className="app-empty" role="status">Loading demo fees…</p>}
              {data?.fees.map((fee) => (
                <button
                  type="button"
                  className={`demo-fee-card ${selectedFeeId === fee.id ? 'selected' : ''} ${fee.status}`}
                  key={fee.id}
                  onClick={() => fee.status === 'due' && setSelectedFeeId(fee.id)}
                  disabled={fee.status === 'paid' || paying}
                  aria-pressed={selectedFeeId === fee.id}
                >
                  <span className="demo-fee-status">{fee.status === 'paid' ? <><BadgeCheck size={14} /> Paid</> : 'Demo fee'}</span>
                  <strong>{fee.title}</strong>
                  <span className="demo-fee-amount">{formatAmount(fee.amountPaise)}</span>
                  <small>Fictional example amount — not an official balance</small>
                </button>
              ))}
            </section>

            <div className="demo-payment-layout">
              <section className="app-panel demo-payment-checkout">
                <div className="app-panel-heading">
                  <div>
                    <span className="app-panel-kicker">Secure simulation</span>
                    <h2>Choose demo payment method</h2>
                  </div>
                  <ShieldCheck size={21} />
                </div>
                <form onSubmit={submitPayment}>
                  <fieldset className="demo-payment-methods">
                    <legend>Payment method</legend>
                    {paymentMethods.map(({ id, title, description, icon: Icon }) => (
                      <label className={`demo-payment-method ${method === id ? 'selected' : ''}`} key={id}>
                        <input type="radio" name="demo-payment-method" value={id} checked={method === id} onChange={() => setMethod(id)} />
                        <span className="demo-payment-method-icon"><Icon size={19} /></span>
                        <span><strong>{title}</strong><small>{description}</small></span>
                      </label>
                    ))}
                  </fieldset>

                  <label className="demo-payment-outcome">
                    Simulate result
                    <select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
                      <option value="success">Successful payment</option>
                      <option value="failed">Failed payment</option>
                    </select>
                  </label>

                  {selectedFee && (
                    <div className="demo-payment-total">
                      <span>{selectedFee.title}</span>
                      <strong>{formatAmount(selectedFee.amountPaise)}</strong>
                    </div>
                  )}
                  {error && <p className="demo-payment-error" role="alert">{error}</p>}
                  {result && (
                    <motion.div
                      className={`demo-payment-result ${result.status}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      role="status"
                    >
                      {result.status === 'success' ? <BadgeCheck size={20} /> : <Banknote size={20} />}
                      <span>
                        <strong>{result.status === 'success' ? 'Demo payment successful' : 'Demo payment failed'}</strong>
                        <small>Transaction ID: {result.transactionId}</small>
                      </span>
                      <button type="button" onClick={() => downloadReceipt(result)}><ArrowDownToLine size={15} /> Receipt</button>
                    </motion.div>
                  )}
                  <button className="primary-btn wide demo-pay-now" type="submit" disabled={!selectedFee || paying || selectedFee.status === 'paid'}>
                    {paying ? <><LoaderCircle size={17} className="demo-payment-spinner" /> Simulating…</> : `Pay Now · ${selectedFee ? formatAmount(selectedFee.amountPaise) : 'Select a fee'}`}
                  </button>
                  <p className="demo-payment-no-details"><ShieldCheck size={14} /> Never enter real financial details. This demo stores only the method and simulated result.</p>
                </form>
              </section>

              <section className="app-panel demo-payment-history-panel">
                <div className="app-panel-heading">
                  <div>
                    <span className="app-panel-kicker"><ReceiptText size={13} /> Private to your account</span>
                    <h2>My payment history</h2>
                  </div>
                  <button type="button" className="demo-payment-refresh" onClick={() => setRefreshKey((key) => key + 1)} disabled={!data}>
                    Refresh
                  </button>
                </div>
                {error && !data && <p className="demo-payment-error" role="alert">{error}</p>}
                {!data ? <p className="app-empty" role="status">Your transactions will appear here.</p> : (
                  <TransactionHistory transactions={data.transactions} />
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </CampusAppFrame>
  );
}
