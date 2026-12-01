import { useEffect, useState } from 'react';
import { ArrowRight, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function formatAmount(amountPaise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format((amountPaise || 0) / 100);
}

export default function DemoPaymentSummary({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    axios.get(`${API_BASE}/demo-payments`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal
    }).then(({ data: response }) => {
      setData(response.data);
      setError('');
    }).catch((requestError) => {
      if (requestError?.code === 'ERR_CANCELED' || requestError?.name === 'CanceledError') return;
      setError(requestError.response?.data?.message || 'Payment status is currently unavailable.');
    });
    return () => controller.abort();
  }, [token]);

  const unpaidTotal = data?.fees
    ?.filter((fee) => fee.status === 'due')
    .reduce((total, fee) => total + fee.amountPaise, 0) || 0;
  const latest = data?.transactions?.[0];

  return (
    <section className="app-panel demo-payment-summary" aria-labelledby="demo-payment-summary-title">
      <div className="app-panel-heading">
        <div>
          <span className="app-panel-kicker"><ReceiptText size={13} /> Demo payments</span>
          <h2 id="demo-payment-summary-title">Fee payment status</h2>
        </div>
        <Link to="/payments" className="app-text-link">Open payments <ArrowRight size={14} /></Link>
      </div>
      {error ? (
        <p className="demo-payment-summary-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="app-empty" role="status">Loading demo payment status…</p>
      ) : (
        <div className="demo-payment-summary-content">
          <div>
            <span>Unpaid demo fees</span>
            <strong>{formatAmount(unpaidTotal)}</strong>
          </div>
          <div>
            <span>Successful payments</span>
            <strong>{data.transactions.filter((transaction) => transaction.status === 'success').length}</strong>
          </div>
          <div>
            <span>Latest payment</span>
            <strong className={`demo-payment-status-text ${latest?.status || 'none'}`}>
              {latest ? latest.status : 'No payments yet'}
            </strong>
          </div>
        </div>
      )}
      <p className="demo-payment-disclaimer">Demo only — not an official account balance. No real money is charged.</p>
    </section>
  );
}
