document.addEventListener('DOMContentLoaded', () => {
    // --- State ---
    let transactions = Utils.getTransactions();
    let currentEditId = null;
    let currentChartType = 'category';
    let budgetLimit = Utils.getBudgetLimit();

    // --- DOM Elements ---
    const editBudgetBtn = document.getElementById('edit-budget-btn');
    const budgetLimitDisplay = document.getElementById('budget-limit-display');
    const budgetProgressBar = document.getElementById('budget-progress-bar');
    const budgetStatusText = document.getElementById('budget-status-text');

    const toggleBlurBtn = document.getElementById('toggle-blur-btn');
    const blurIcon = document.getElementById('blur-icon');
    let isBlurred = localStorage.getItem('trackr_blur') === 'true';

    const allowanceLeftDisplay = document.getElementById('allowance-left-display');
    const allowanceProgressBar = document.getElementById('allowance-progress-bar');
    const allowanceStatusText = document.getElementById('allowance-status-text');

    const themeToggleBtn = document.getElementById('theme-toggle');
    const transactionForm = document.getElementById('transaction-form');
    const typeSelect = document.getElementById('type');
    const categorySelect = document.getElementById('category');

    const totalBalanceEl = document.getElementById('total-balance');
    const totalIncomeEl = document.getElementById('total-income');
    const totalExpenseEl = document.getElementById('total-expense');
    const budgetWarningEl = document.getElementById('budget-warning');

    const transactionListEl = document.getElementById('transaction-list');
    const tableEmptyState = document.getElementById('table-empty-state');

    const filterCategory = document.getElementById('filter-category');
    const filterDate = document.getElementById('filter-date');
    const sortBy = document.getElementById('sort-by');

    const chartTypeSelector = document.getElementById('chart-type-selector');
    const exportCsvBtn = document.getElementById('export-csv');

    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    const submitBtn = document.getElementById('submit-btn');
    const formTitle = document.getElementById('form-title');

    // --- Options Data ---
    const incomeCategories = ['Salary', 'Investments', 'Freelance', 'Bonus', 'Other'];
    const expenseCategories = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Other'];

    // --- Init ---
    initTheme();
    updateDashboard();
    setupEventListeners();

    // --- Functions ---
    function initTheme() {
        const savedTheme = Utils.getTheme();
        document.body.className = savedTheme;
        updateThemeIcon(savedTheme);
        updateChartTheme();
    }

    function toggleTheme() {
        const isDark = document.body.classList.contains('dark-mode');
        const newTheme = isDark ? 'light-mode' : 'dark-mode';
        document.body.className = newTheme;
        Utils.saveTheme(newTheme);
        updateThemeIcon(newTheme);
        updateChartTheme();
    }

    function updateThemeIcon(theme) {
        const icon = themeToggleBtn.querySelector('i');
        if (theme === 'dark-mode') {
            icon.className = 'fa-solid fa-sun';
        } else {
            icon.className = 'fa-solid fa-moon';
        }
    }

    function updateChartTheme() {
        ChartManager.initOrUpdate(getFilteredTransactions(), currentChartType);
    }

    function updateDashboard() {
        Utils.saveTransactions(transactions);

        let sumIncome = 0;
        let sumGlobalExpense = 0;

        const expensesByWeek = {};
        const allowancesByWeek = {};

        const currentWeekKey = Utils.getWeekStart(new Date());

        transactions.forEach(t => {
            const d = new Date(t.date);
            d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
            const wk = Utils.getWeekStart(d);

            if (t.type === 'income') {
                sumIncome += t.amount;
            } else if (t.type === 'expense') {
                sumGlobalExpense += t.amount;
                expensesByWeek[wk] = (expensesByWeek[wk] || 0) + t.amount;
            } else if (t.type === 'allowance') {
                allowancesByWeek[wk] = (allowancesByWeek[wk] || 0) + t.amount;
            }
        });

        let totalSavings = sumIncome;
        let currentWeekRemaining = 0;
        let currentAllowanceTotal = allowancesByWeek[currentWeekKey] || 0;
        let currentWeekExpense = expensesByWeek[currentWeekKey] || 0;

        const allWeeks = new Set([...Object.keys(allowancesByWeek), ...Object.keys(expensesByWeek)]);

        allWeeks.forEach(wk => {
            const allw = allowancesByWeek[wk] || 0;
            const exp = expensesByWeek[wk] || 0;

            if (wk === currentWeekKey) {
                // Current week: Allowance does NOT hit savings yet!
                currentWeekRemaining = Math.max(0, allw - exp);

                // If overdraft, pull exactly the difference from savings
                if (exp > allw) {
                    totalSavings -= (exp - allw);
                }
            } else {
                // Past weeks end logic: unspent enters total balance
                totalSavings += (allw - exp);
            }
        });

        totalIncomeEl.textContent = `+${Utils.formatCurrency(sumIncome)}`;
        totalExpenseEl.textContent = `-${Utils.formatCurrency(sumGlobalExpense)}`;

        document.querySelector('.balance h3').textContent = 'Total Savings / Balance';
        totalBalanceEl.textContent = Utils.formatCurrency(totalSavings);

        if (allowanceLeftDisplay) {
            const displayVal = currentWeekRemaining >= 0
                ? Utils.formatCurrency(currentWeekRemaining)
                : `-${Utils.formatCurrency(Math.abs(currentWeekRemaining))}`;

            allowanceLeftDisplay.textContent = displayVal;

            const percentUsedAllowance = currentAllowanceTotal > 0 ? (currentWeekExpense / currentAllowanceTotal) * 100 : 0;
            allowanceProgressBar.style.width = Math.min(percentUsedAllowance, 100) + '%';
            if (percentUsedAllowance >= 90) {
                allowanceProgressBar.className = 'progress-fill danger';
            } else if (percentUsedAllowance >= 75) {
                allowanceProgressBar.className = 'progress-fill warning';
            } else {
                allowanceProgressBar.className = 'progress-fill';
            }
            allowanceStatusText.textContent = `${percentUsedAllowance.toFixed(1)}% used`;
        }

        updateBlur();

        // Budget Logic Update
        let expense = sumGlobalExpense; // for budget logic to reuse
        if (budgetLimitDisplay) {
            budgetLimitDisplay.textContent = Utils.formatCurrency(budgetLimit);
            const percentUsed = budgetLimit > 0 ? (expense / budgetLimit) * 100 : 0;

            budgetProgressBar.style.width = Math.min(percentUsed, 100) + '%';
            if (percentUsed >= 90) {
                budgetProgressBar.className = 'progress-fill danger';
            } else if (percentUsed >= 75) {
                budgetProgressBar.className = 'progress-fill warning';
            } else {
                budgetProgressBar.className = 'progress-fill';
            }
            budgetStatusText.textContent = `${percentUsed.toFixed(1)}% used`;
        }

        // Budget Warning Check
        if (expense > budgetLimit) {
            budgetWarningEl.classList.remove('hidden');
        } else {
            budgetWarningEl.classList.add('hidden');
        }

        renderTransactions();
        ChartManager.initOrUpdate(getFilteredTransactions(), currentChartType);
    }

    function getFilteredTransactions() {
        let filtered = [...transactions];

        // Category Filter
        const catVal = filterCategory.value;
        if (catVal !== 'All') {
            filtered = filtered.filter(t => t.category === catVal);
        }

        // Date Filter
        const dateVal = filterDate.value;
        const now = new Date();
        if (dateVal !== 'all') {
            filtered = filtered.filter(t => {
                const d = new Date(t.date);
                if (dateVal === 'this_month') {
                    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                } else if (dateVal === 'last_month') {
                    // Fix last month logic to handle year wrap
                    let lastMonth = now.getMonth() - 1;
                    let lastYear = now.getFullYear();
                    if (lastMonth < 0) { lastMonth = 11; lastYear--; }
                    return d.getMonth() === lastMonth && d.getFullYear() === lastYear;
                } else if (dateVal === 'this_year') {
                    return d.getFullYear() === now.getFullYear();
                }
                return true;
            });
        }

        // Sorting
        const sortVal = sortBy.value;
        filtered.sort((a, b) => {
            if (sortVal === 'date_desc') return new Date(b.date) - new Date(a.date);
            if (sortVal === 'date_asc') return new Date(a.date) - new Date(b.date);
            if (sortVal === 'amount_desc') return b.amount - a.amount;
            if (sortVal === 'amount_asc') return a.amount - b.amount;
            return 0;
        });

        return filtered;
    }

    function renderTransactions() {
        const toRender = getFilteredTransactions();

        transactionListEl.innerHTML = '';

        if (toRender.length === 0) {
            tableEmptyState.classList.remove('hidden');
            transactionListEl.parentElement.style.display = 'none';
        } else {
            tableEmptyState.classList.add('hidden');
            transactionListEl.parentElement.style.display = 'table';

            toRender.forEach(tx => {
                const tr = document.createElement('tr');
                tr.className = 'animate-fade';
                tr.innerHTML = `
                    <td>${Utils.formatDate(tx.date)}</td>
                    <td class="tx-title">${tx.title}</td>
                    <td><span class="tx-category">${tx.category}</span></td>
                    <td class="text-right amount ${tx.type}">${tx.type === 'income' ? '+' : '-'}${Utils.formatCurrency(tx.amount)}</td>
                    <td class="text-right">
                        <div class="tx-actions">
                            <button class="action-btn edit" data-id="${tx.id}" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
                            <button class="action-btn delete" data-id="${tx.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </td>
                `;
                transactionListEl.appendChild(tr);
            });
        }
    }

    function updateCategoryOptions() {
        const t = typeSelect.value;
        let options = [];
        if (t === 'income') options = incomeCategories;
        else if (t === 'expense') options = expenseCategories;
        else if (t === 'allowance') options = ['Weekly Allowance'];

        // Preserve current selection if it exists in new options array
        const currentSelection = categorySelect.value;

        categorySelect.innerHTML = '';
        options.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            // Map our arrays to correct display labels we used in HTML
            if (cat === 'Food') opt.textContent = 'Food & Dining';
            else if (cat === 'Transport') opt.textContent = 'Transportation';
            else if (cat === 'Bills') opt.textContent = 'Bills & Utilities';
            else if (cat === 'Health') opt.textContent = 'Healthcare';

            categorySelect.appendChild(opt);
        });

        if (options.includes(currentSelection)) {
            categorySelect.value = currentSelection;
        }
    }

    function handleFormSubmit(e) {
        e.preventDefault();

        const title = document.getElementById('title').value.trim();
        const amount = parseFloat(document.getElementById('amount').value);
        const type = document.getElementById('type').value;
        const category = document.getElementById('category').value;
        const date = document.getElementById('date').value;

        if (!title || isNaN(amount) || amount <= 0 || !date) {
            alert('Please fill in all valid details.');
            return;
        }

        if (currentEditId) {
            // Edit mode
            const idx = transactions.findIndex(t => t.id === currentEditId);
            if (idx !== -1) {
                transactions[idx] = { id: currentEditId, title, amount, type, category, date };
            }
            exitEditMode();
        } else {
            // Add mode
            transactions.push({
                id: Utils.generateId(),
                title, amount, type, category, date
            });
        }

        transactionForm.reset();
        document.getElementById('date').valueAsDate = new Date();
        updateCategoryOptions();
        updateDashboard();
    }

    function populateFormForEdit(id) {
        const tx = transactions.find(t => t.id === id);
        if (!tx) return;

        currentEditId = id;
        formTitle.textContent = 'Edit Transaction';
        submitBtn.textContent = 'Update Transaction';
        cancelEditBtn.classList.remove('hidden');

        document.getElementById('edit-id').value = tx.id;
        document.getElementById('title').value = tx.title;
        document.getElementById('amount').value = tx.amount;

        const typeEl = document.getElementById('type');
        typeEl.value = tx.type;
        updateCategoryOptions(); // Synchronize options before setting category value

        document.getElementById('category').value = tx.category;
        document.getElementById('date').value = tx.date;

        document.querySelector('.transaction-form-container').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function exitEditMode() {
        currentEditId = null;
        formTitle.textContent = 'Add Transaction';
        submitBtn.textContent = 'Save Transaction';
        cancelEditBtn.classList.add('hidden');
        transactionForm.reset();
        document.getElementById('date').valueAsDate = new Date();
        updateCategoryOptions();
    }

    function handleDelete(id) {
        if (confirm('Are you sure you want to delete this transaction?')) {
            transactions = transactions.filter(t => t.id !== id);
            updateDashboard();
        }
    }

    function setupEventListeners() {
        themeToggleBtn.addEventListener('click', toggleTheme);
        transactionForm.addEventListener('submit', handleFormSubmit);
        cancelEditBtn.addEventListener('click', exitEditMode);

        typeSelect.addEventListener('change', updateCategoryOptions);

        // Default date to today
        document.getElementById('date').valueAsDate = new Date();

        // Filters and Sort
        filterCategory.addEventListener('change', () => {
            renderTransactions();
            ChartManager.initOrUpdate(getFilteredTransactions(), currentChartType);
        });
        filterDate.addEventListener('change', () => {
            renderTransactions();
            ChartManager.initOrUpdate(getFilteredTransactions(), currentChartType);
        });
        sortBy.addEventListener('change', renderTransactions);

        chartTypeSelector.addEventListener('change', (e) => {
            currentChartType = e.target.value;
            ChartManager.initOrUpdate(getFilteredTransactions(), currentChartType);
        });

        // Event delegation for table buttons
        transactionListEl.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.edit');
            const deleteBtn = e.target.closest('.delete');

            if (editBtn) {
                populateFormForEdit(editBtn.dataset.id);
            } else if (deleteBtn) {
                handleDelete(deleteBtn.dataset.id);
            }
        });

        exportCsvBtn.addEventListener('click', () => {
            Utils.exportCSV(getFilteredTransactions());
        });

        if (editBudgetBtn) {
            editBudgetBtn.addEventListener('click', () => {
                const newLimit = prompt('Enter your new monthly budget target:', budgetLimit);
                if (newLimit !== null) {
                    const parsed = parseFloat(newLimit);
                    if (!isNaN(parsed) && parsed > 0) {
                        budgetLimit = parsed;
                        Utils.saveBudgetLimit(budgetLimit);
                        updateDashboard();
                    } else {
                        alert('Please enter a valid amount greater than 0.');
                    }
                }
            });
        }

        if (toggleBlurBtn) {
            toggleBlurBtn.addEventListener('click', () => {
                isBlurred = !isBlurred;
                localStorage.setItem('trackr_blur', isBlurred);
                updateBlur();
            });
        }

        // Initial setup for category options
        updateCategoryOptions();
    }

    function updateBlur() {
        if (!totalBalanceEl || !blurIcon) return;
        if (isBlurred) {
            totalBalanceEl.classList.add('blurred');
            if (totalIncomeEl) totalIncomeEl.classList.add('blurred');
            blurIcon.className = 'fa-solid fa-eye';
        } else {
            totalBalanceEl.classList.remove('blurred');
            if (totalIncomeEl) totalIncomeEl.classList.remove('blurred');
            blurIcon.className = 'fa-solid fa-eye-slash';
        }
    }
});
