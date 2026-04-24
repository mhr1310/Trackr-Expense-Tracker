const LS_KEY = 'trackr_transactions';
const THEME_KEY = 'trackr_theme';

const Utils = {
    // Storage
    getTransactions: () => JSON.parse(localStorage.getItem(LS_KEY)) || [],
    saveTransactions: (txs) => localStorage.setItem(LS_KEY, JSON.stringify(txs)),

    getTheme: () => localStorage.getItem(THEME_KEY) || 'light-mode',
    saveTheme: (theme) => localStorage.setItem(THEME_KEY, theme),

    getBudgetLimit: () => {
        const stored = localStorage.getItem('trackr_budget');
        return stored ? parseFloat(stored) : 5000;
    },
    saveBudgetLimit: (limit) => localStorage.setItem('trackr_budget', limit.toString()),

    getAllowances: () => {
        const stored = localStorage.getItem('trackr_allowances');
        return stored ? JSON.parse(stored) : {};
    },
    setAllowanceForWeek: (weekKey, amount) => {
        const stored = localStorage.getItem('trackr_allowances');
        const allowances = stored ? JSON.parse(stored) : {};
        allowances[weekKey] = amount;
        localStorage.setItem('trackr_allowances', JSON.stringify(allowances));
    },
    getWeekStart: (dateInput) => {
        const d = dateInput ? new Date(dateInput) : new Date();
        if (typeof dateInput === 'string' && dateInput.length === 10) {
            d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
        }
        d.setHours(0, 0, 0, 0);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        d.setDate(diff);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${dd}`;
    },

    // Formatting
    formatCurrency: (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    },

    formatDate: (dateStr) => {
        const d = new Date(dateStr);
        // Correct time zone offset issues with input type="date"
        d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
        return new Intl.DateTimeFormat('en-US', {
            month: 'short', day: 'numeric', year: 'numeric'
        }).format(d);
    },

    generateId: () => '_' + Math.random().toString(36).substr(2, 9),

    // Export CSV
    exportCSV: (transactions) => {
        if (transactions.length === 0) {
            alert('No transactions to export.');
            return;
        }

        const headers = ['ID', 'Date', 'Title', 'Category', 'Type', 'Amount'];
        const csvRows = [headers.join(',')];

        transactions.forEach(tx => {
            // Escape quotes inside title to maintain CSV valid structure
            const escapedTitle = tx.title.replace(/"/g, '""');
            const row = [
                tx.id,
                tx.date,
                `"${escapedTitle}"`,
                tx.category,
                tx.type,
                tx.amount
            ];
            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.hidden = true;
        a.href = url;
        a.download = `transactions_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
};
