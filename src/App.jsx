import { useState, useEffect } from 'react';
import './App.css';
import { Bar } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// Backend configuration
const BACKEND_PORT = 9091; // Change this to configure backend port
const BACKEND_URL = `http://raspberrypi:${BACKEND_PORT}`;

function App() {
  const [tab, setTab] = useState('home');

  return (
    <div className="container">
      <nav className="tabs">
        <button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>Home</button>
        <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>Dashboard</button>
        <button className={tab === 'report' ? 'active' : ''} onClick={() => setTab('report')}>Report</button>
      </nav>
      <div className="tab-content">
        {tab === 'home' && <HomeTab />}
        {tab === 'dashboard' && <DashboardTab />}
        {tab === 'report' && <ReportTab />}
      </div>
    </div>
  );
}

function HomeTab() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    paidFor: '',
    amount: '',
    paidBy: '',
    category: '',
    transactionDate: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch categories on mount
  useEffect(() => {
    fetch(`${BACKEND_URL}/expense/category`)
      .then(res => res.json())
      .then(data => {
        setCategories(data.categories || []);
      })
      .catch(() => setError('Failed to load categories'));
  }, []);

  const handleChange = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        ...form,
        transactionDate: form.transactionDate || new Date().toISOString()
      };
      const res = await fetch(`${BACKEND_URL}/expense`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to submit expense');
      setSuccess('Expense submitted successfully!');
      setForm({ paidFor: '', amount: '', paidBy: '', category: '', transactionDate: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2>Submit Expense</h2>
      <form onSubmit={handleSubmit} className="expense-form">
        <input name="paidFor" value={form.paidFor} onChange={handleChange} placeholder="Paid For" required />
        <input name="amount" type="number" value={form.amount} onChange={handleChange} placeholder="Amount" required />
        <input name="paidBy" value={form.paidBy} onChange={handleChange} placeholder="Paid By" required />
        <select name="category" value={form.category} onChange={handleChange} required>
          <option value="">Select Category</option>
          {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
        </select>
        <input name="transactionDate" type="datetime-local" value={form.transactionDate} onChange={handleChange} required />
        <button type="submit" disabled={loading}>Submit</button>
      </form>
      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}
    </div>
  );
}

function DashboardTab() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [pagination, setPagination] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState({
    paidFor: '',
    amount: '',
    paidBy: '',
    category: '',
    transactionDate: ''
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    fetch(`${BACKEND_URL}/expense?page=${page}&size=${size}`)
      .then(res => res.json())
      .then(data => {
        setExpenses(data.expenseList || []);
        setPagination(data.pagination || null);
      })
      .catch(() => setError('Failed to load expenses'))
      .finally(() => setLoading(false));
  }, [page, size]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this expense?')) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BACKEND_URL}/expense/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete expense');
      setExpenses(expenses.filter(e => e.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (exp) => {
    setEditId(exp.id);
    setEditForm({
      paidFor: exp.paidFor,
      amount: exp.amount,
      paidBy: exp.paidBy,
      category: exp.category,
      transactionDate: getValidDateTimeLocal(exp.transactionDate)
    });
    setEditError('');
    setEditSuccess('');
  };

  const handleEditChange = e => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const handleEditSubmit = async e => {
    e.preventDefault();
    setEditLoading(true);
    setEditError('');
    setEditSuccess('');
    try {
      const res = await fetch(`${BACKEND_URL}/expense/${editId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      if (!res.ok) throw new Error('Failed to update expense');
      setEditSuccess('Expense updated!');
      setEditId(null);
      setEditForm({ paidFor: '', amount: '', paidBy: '', category: '', transactionDate: '' });
      // Refresh list
      setLoading(true);
      fetch(`${BACKEND_URL}/expense?page=${page}&size=${size}`)
        .then(res => res.json())
        .then(data => {
          setExpenses(data.expenseList || []);
          setPagination(data.pagination || null);
        })
        .catch(() => setError('Failed to load expenses'))
        .finally(() => setLoading(false));
    } catch (err) {
      setEditError(err.message);
    } finally {
      setEditLoading(false);
    }
  };

  // Helper to format ISO date to yyyy-MM-ddTHH:mm for input[type=datetime-local]
  function getValidDateTimeLocal(dateStr) {
    if (!dateStr) return '';
    // Try to parse as ISO or fallback
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const pad = n => n.toString().padStart(2, '0');
    // If string is already in yyyy-MM-ddTHH:mm format, return as is
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateStr)) return dateStr;
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  return (
    <div>
      <h2>Expenses</h2>
      {loading && <div>Loading...</div>}
      {error && <div className="error">{error}</div>}
      <table className="expense-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Paid For</th>
            <th>Amount</th>
            <th>Paid By</th>
            <th>Category</th>
            <th>Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map(exp => (
            <tr key={exp.id}>
              <td>{exp.id}</td>
              <td>{exp.paidFor}</td>
              <td>{exp.amount}</td>
              <td>{exp.paidBy}</td>
              <td>{exp.category}</td>
              <td>{exp.transactionDate}</td>
              <td>
                <button onClick={() => startEdit(exp)} style={{ marginRight: '0.5rem' }}>Edit</button>
                <button onClick={() => handleDelete(exp.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {pagination && (
        <div className="pagination">
          <button onClick={() => setPage(page - 1)} disabled={page === 0}>Prev</button>
          <span>Page {pagination.page + 1} of {pagination.totalPages}</span>
          <button onClick={() => setPage(page + 1)} disabled={page + 1 >= pagination.totalPages}>Next</button>
          <label style={{ marginLeft: '1rem', marginRight: '0.5rem' }}>Page Size:</label>
          <select value={size} onChange={e => setSize(Number(e.target.value))}>
            {[5, 10, 20, 50].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      )}
      {editId && (
        <>
          <div className="modal-backdrop" />
          <div className="modal-dialog">
            <form onSubmit={handleEditSubmit} className="expense-form" style={{ marginTop: 0 }}>
              <h3>Edit Expense</h3>
              <input name="paidFor" value={editForm.paidFor} onChange={handleEditChange} placeholder="Paid For" required />
              <input name="amount" type="number" value={editForm.amount} onChange={handleEditChange} placeholder="Amount" required />
              <input name="paidBy" value={editForm.paidBy} onChange={handleEditChange} placeholder="Paid By" required />
              <input name="category" value={editForm.category} onChange={handleEditChange} placeholder="Category" required />
              <input name="transactionDate" type="datetime-local" value={editForm.transactionDate} onChange={handleEditChange} required />
              <button type="submit" disabled={editLoading}>Update</button>
              <button type="button" onClick={() => setEditId(null)} style={{ marginLeft: '1rem' }}>Cancel</button>
              {editError && <div className="error">{editError}</div>}
              {editSuccess && <div className="success">{editSuccess}</div>}
            </form>
          </div>
        </>
      )}
    </div>
  );
}

function ReportTab() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [selectedMonthYear, setSelectedMonthYear] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    fetch(`${BACKEND_URL}/api/reports`)
      .then(res => res.json())
      .then(data => {
        setReport(data);
        // Set current month/year as default if available
        if (data && data.categoryWiseReport) {
          const now = new Date();
          const currentMonthYear = `${now.getFullYear()}/${now.getMonth() + 1}`;
          const availableMonths = data.categoryWiseReport.map(r => r.monthYear);
          if (availableMonths.includes(currentMonthYear)) {
            setSelectedMonthYear(currentMonthYear);
          } else if (availableMonths.length > 0) {
            setSelectedMonthYear(availableMonths[availableMonths.length - 1]);
          }
        }
      })
      .catch(() => setError('Failed to load reports'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!report) return <div>No report data available.</div>;

  // Category-wise chart data
  const categoryLabels = report.categoryWiseReport.map(r => r.monthYear);
  const allCategories = Array.from(new Set(report.categoryWiseReport.flatMap(r => Object.keys(r.categoryWiseExpense))));

  // Filtered category-wise data for selected monthYear
  const filteredCategoryReport = selectedMonthYear
    ? report.categoryWiseReport.find(r => r.monthYear === selectedMonthYear)
    : null;
  const filteredCategoryDataSets = filteredCategoryReport
    ? allCategories
        .filter(cat => (filteredCategoryReport.categoryWiseExpense[cat] || 0) > 0)
        .map(cat => ({
          label: cat,
          data: [filteredCategoryReport.categoryWiseExpense[cat]],
          backgroundColor: `rgba(${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},0.7)`
        }))
    : [];

  // Contributor-wise chart data
  const contributorLabels = report.contributorWiseReport.map(r => r.monthYear);
  const contributorDataSets = [];
  const allContributors = Array.from(new Set(report.contributorWiseReport.flatMap(r => Object.keys(r.contributorWiseExpense))));
  allContributors.forEach(con => {
    contributorDataSets.push({
      label: con,
      data: report.contributorWiseReport.map(r => r.contributorWiseExpense[con] || 0),
      backgroundColor: `rgba(${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},${Math.floor(Math.random()*255)},0.7)`
    });
  });

  // Monthly expense chart data (from categoryWiseReport)
  const monthlyLabels = report.categoryWiseReport.map(r => r.monthYear);
  const monthlyTotals = report.categoryWiseReport.map(r => r.totalExpense);
  const monthlyChartData = {
    labels: monthlyLabels,
    datasets: [
      {
        label: 'Total Expense',
        data: monthlyTotals,
        backgroundColor: 'rgba(54, 162, 235, 0.7)'
      }
    ]
  };

  return (
    <div className="reports-container">
      <h2>Reports</h2>
      <div className="chart-block">
        <h3>Monthly Total Expenses</h3>
        <Bar
          data={monthlyChartData}
          options={{
            responsive: true,
            plugins: {
              legend: { position: 'top' },
              title: { display: true, text: 'Monthly Total Expenses' }
            }
          }}
        />
      </div>
      <div className="chart-block">
        <h3>Category-wise Expenses</h3>
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ marginRight: '0.5rem' }}>Select Month/Year:</label>
          <select value={selectedMonthYear} onChange={e => setSelectedMonthYear(e.target.value)}>
            <option value="">-- Select --</option>
            {categoryLabels.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        {selectedMonthYear && filteredCategoryReport ? (
          <Bar
            data={{
              labels: [selectedMonthYear],
              datasets: filteredCategoryDataSets
            }}
            options={{
              responsive: true,
              plugins: {
                legend: { position: 'top' },
                title: { display: true, text: `Category-wise Expenses for ${selectedMonthYear}` }
              }
            }}
          />
        ) : (
          <div style={{ color: '#bbb' }}>Select a month/year to view category-wise expenses.</div>
        )}
      </div>
      <div className="chart-block">
        <h3>Contributor-wise Expenses</h3>
        <Bar
          data={{
            labels: contributorLabels,
            datasets: contributorDataSets
          }}
          options={{
            responsive: true,
            plugins: {
              legend: { position: 'top' },
              title: { display: true, text: 'Contributor-wise Expenses by Month' }
            }
          }}
        />
      </div>
    </div>
  );
}

export default App;
