const ChartManager = {
    chartInstance: null,

    initOrUpdate: (transactions, type = 'category') => {
        const canvas = document.getElementById('main-chart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const emptyState = document.getElementById('chart-empty-state');
        const canvasContainer = document.querySelector('.canvas-container');

        if (transactions.length === 0) {
            emptyState.classList.remove('hidden');
            canvasContainer.style.display = 'none';
            return;
        } else {
            emptyState.classList.add('hidden');
            canvasContainer.style.display = 'flex';
        }

        if (ChartManager.chartInstance) {
            ChartManager.chartInstance.destroy();
        }

        if (type === 'category') {
            ChartManager.renderCategoryChart(ctx, transactions);
        } else {
            ChartManager.renderMonthlyChart(ctx, transactions);
        }
    },

    renderCategoryChart: (ctx, transactions) => {
        // Only include expenses for category chart, group by category
        const expenses = transactions.filter(t => t.type === 'expense');

        if (expenses.length === 0) {
            // Show placeholder or default if no expenses
            const emptyState = document.getElementById('chart-empty-state');
            const canvasContainer = document.querySelector('.canvas-container');
            emptyState.classList.remove('hidden');
            emptyState.querySelector('p').textContent = 'Add some expenses to see category breakdown.';
            canvasContainer.style.display = 'none';
            return;
        }

        const categories = {};
        expenses.forEach(tx => {
            categories[tx.category] = (categories[tx.category] || 0) + tx.amount;
        });

        const labels = Object.keys(categories);
        const data = Object.values(categories);

        const isDark = document.body.classList.contains('dark-mode');
        const textColor = isDark ? '#f8fafc' : '#1e293b';

        ChartManager.chartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'
                    ],
                    borderWidth: isDark ? 2 : 2,
                    borderColor: isDark ? '#1e293b' : '#ffffff',
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: textColor, padding: 20, font: { family: "'Inter', sans-serif" } }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                let label = context.label || '';
                                if (label) { label += ': '; }
                                if (context.parsed !== null) {
                                    label += new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(context.parsed);
                                }
                                return label;
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    },

    renderMonthlyChart: (ctx, transactions) => {
        // Group by YYYY-MM
        const monthly = {};

        transactions.forEach(tx => {
            const month = tx.date.substring(0, 7); // YYYY-MM
            if (!monthly[month]) {
                monthly[month] = { income: 0, expense: 0 };
            }
            monthly[month][tx.type] += tx.amount;
        });

        const sortedMonths = Object.keys(monthly).sort();
        const labels = [];
        const incomes = [];
        const expenses = [];

        sortedMonths.forEach(m => {
            // format label: 'Jan 2023'
            const d = new Date(m + '-01');
            d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
            labels.push(d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
            incomes.push(monthly[m].income);
            expenses.push(monthly[m].expense);
        });

        const isDark = document.body.classList.contains('dark-mode');
        const textColor = isDark ? '#f8fafc' : '#1e293b';

        ChartManager.chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Income',
                        data: incomes,
                        backgroundColor: '#10b981', // green
                        borderRadius: 4
                    },
                    {
                        label: 'Expense',
                        data: expenses,
                        backgroundColor: '#ef4444', // red
                        borderRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        ticks: { color: textColor },
                        grid: { color: isDark ? '#334155' : '#e2e8f0' },
                        beginAtZero: true
                    },
                    x: {
                        ticks: { color: textColor },
                        grid: { display: false }
                    }
                },
                plugins: {
                    legend: { labels: { color: textColor, font: { family: "'Inter', sans-serif" } } }
                }
            }
        });
    }
};
