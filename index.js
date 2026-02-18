/**
 * ============================================================
 * FAMILY DASHBOARD — index.js
 * Version  : 3.1
 * Mobile-First | Minimalist | Clean Code
 * ============================================================
 */

'use strict';

// ======================== CONFIGURATION ========================

const CONFIG = {
    VERSION         : '3.1',
    APP_NAME        : 'mustdhiya-financeplanner',
    AUTO_SAVE_INTERVAL: 10_000,          // ms
    MAX_HISTORY     : 30,
    DAYS_ORDER      : ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'],
    TIME_ORDER      : ['Sarapan','Makan Siang','Makan Malam','Snack'],

    // ── Google Drive / OAuth ──────────────────────────────────
    GOOGLE: {
        CLIENT_ID   : 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com', // ← ganti
        SCOPES      : 'https://www.googleapis.com/auth/drive.file',
        BACKUP_FILE : 'family-dashboard-backup.json',
        DISCOVERY   : 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'
    }
};


// ======================== DATA STRUCTURE ========================

let familyData = {
    financial : { income: [], primary: [], secondary: [] },
    meal      : { menu: [], shoppingList: [] },
    allowance : { children: [] },
    bills     : { items: [] },
    settings  : {
        darkMode   : false,
        lastSaved  : null,
        autoBackup : false,
        backupFileId: null,
        lastBackup : null
    }
};

let historyStack = [];
let historyIndex = -1;


// ======================== UTILITIES ========================

const utils = {
    id: () => `id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,

    rupiah: (amount) => {
        if (!amount && amount !== 0) return 'Rp 0';
        return 'Rp ' + parseInt(amount).toLocaleString('id-ID');
    },

    parseRupiah: (str) => {
        if (!str) return 0;
        return parseInt(str.toString().replace(/[^0-9]/g, '')) || 0;
    },

    date: (dateStr) => {
        if (!dateStr) return '-';
        return dayjs(dateStr).format('DD MMM YYYY');
    },

    relative: (dateStr) => {
        if (!dateStr) return '';
        return dayjs(dateStr).fromNow();
    },

    sum: (arr, key) => arr.reduce((total, item) => total + (item[key] || 0), 0),

    toast: (type, message) => {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const icons = { success:'check_circle', error:'error', warning:'warning', info:'info' };
        const toast = document.createElement('div');
        toast.className = `alert alert-${type} shadow-lg max-w-sm animate-slide-in pointer-events-auto`;
        toast.innerHTML = `<span class="material-icons">${icons[type] || 'info'}</span><span>${message}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.transition = 'opacity 0.3s';
            toast.style.opacity   = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    confirm: (message) => window.confirm(message),

    formatInput: (input) => {
        const raw = input.value.replace(/\D/g, '');
        if (raw) input.value = parseInt(raw).toLocaleString('id-ID');
    }
};


// ======================== HISTORY ========================

const history = {
    save: () => {
        if (historyIndex < historyStack.length - 1) {
            historyStack = historyStack.slice(0, historyIndex + 1);
        }
        historyStack.push(JSON.parse(JSON.stringify(familyData)));
        if (historyStack.length > CONFIG.MAX_HISTORY) {
            historyStack.shift();
        } else {
            historyIndex++;
        }
    },

    undo: () => {
        if (historyIndex > 0) {
            historyIndex--;
            familyData = JSON.parse(JSON.stringify(historyStack[historyIndex]));
            render.all();
            storage.save();
            utils.toast('info', '↶ Undo');
        } else {
            utils.toast('warning', 'Tidak ada lagi yang bisa di-undo');
        }
    },

    redo: () => {
        if (historyIndex < historyStack.length - 1) {
            historyIndex++;
            familyData = JSON.parse(JSON.stringify(historyStack[historyIndex]));
            render.all();
            storage.save();
            utils.toast('info', '↷ Redo');
        } else {
            utils.toast('warning', 'Tidak ada lagi yang bisa di-redo');
        }
    }
};


// ======================== STORAGE ========================

const storage = {
    save: () => {
        try {
            familyData.settings.lastSaved = new Date().toISOString();
            localStorage.setItem('familyDashboard', JSON.stringify(familyData));
            updateLastSaved();
        } catch (e) {
            console.error('Save failed:', e);
            utils.toast('error', 'Gagal menyimpan data');
        }
    },

    load: () => {
        try {
            const stored = localStorage.getItem('familyDashboard');
            if (stored) {
                // Deep merge: pastikan key baru dari versi terbaru tidak hilang
                const parsed = JSON.parse(stored);
                familyData = deepMerge(familyData, parsed);
                return true;
            }
        } catch (e) {
            console.error('Load failed:', e);
        }
        return false;
    },

    export: () => {
        const blob = new Blob(
            [JSON.stringify(familyData, null, 2)],
            { type: 'application/json' }
        );
        if (typeof saveAs !== 'undefined') {
            saveAs(blob, `family-backup-${Date.now()}.json`);
        } else {
            const url = URL.createObjectURL(blob);
            const a   = document.createElement('a');
            a.href = url; a.download = `family-backup-${Date.now()}.json`;
            a.click(); URL.revokeObjectURL(url);
        }
        utils.toast('success', '📦 Data berhasil di-export!');
    },

    clear: () => {
        if (!utils.confirm('Hapus SEMUA data? Tindakan ini tidak bisa dikembalikan!')) return;
        localStorage.clear();
        location.reload();
    }
};

/**
 * Deep merge: nilai dari `source` menimpa `target`,
 * tapi key yang ada di `target` tapi tidak di `source` tetap dipertahankan.
 */
function deepMerge(target, source) {
    const result = Object.assign({}, target);
    for (const key of Object.keys(source)) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            result[key] = deepMerge(target[key] || {}, source[key]);
        } else {
            result[key] = source[key];
        }
    }
    return result;
}


// ======================== MODAL ========================

const modal = {
    open: (id) => {
        const dialog = document.getElementById(id);
        if (dialog) dialog.showModal();
    },

    close: (id) => {
        const dialog = document.getElementById(id);
        if (!dialog) return;
        dialog.close();
        dialog.querySelectorAll('input, textarea').forEach(el => {
            el.value = (el.type === 'checkbox' || el.type === 'radio') ? false : '';
        });
        dialog.querySelectorAll('select').forEach(el => el.selectedIndex = 0);
    }
};


// ======================== FINANCIAL MODULE ========================

const financial = {
    add: (type) => {
        const nameEl   = document.getElementById(`input-${type}-name`);
        const amountEl = document.getElementById(`input-${type}-amount`);
        if (!nameEl || !amountEl) return;

        const name   = nameEl.value.trim();
        const amount = utils.parseRupiah(amountEl.value);

        if (!name || amount <= 0) {
            utils.toast('warning', 'Mohon isi nama dan jumlah dengan benar!');
            return;
        }

        familyData.financial[type].push({
            id: utils.id(), name, amount,
            date: new Date().toISOString()
        });

        history.save();
        render.financial();
        render.overview();
        storage.save();
        modal.close(`modalAdd${type.charAt(0).toUpperCase() + type.slice(1)}`);
        utils.toast('success', `✅ ${name} ditambahkan!`);
    },

    remove: (type, id) => {
        if (!utils.confirm('Hapus item ini?')) return;
        const idx = familyData.financial[type].findIndex(i => i.id === id);
        if (idx > -1) {
            const item = familyData.financial[type].splice(idx, 1)[0];
            history.save();
            render.financial();
            render.overview();
            storage.save();
            utils.toast('success', `🗑 ${item.name} dihapus`);
        }
    },

    totals: () => {
        const income    = utils.sum(familyData.financial.income,    'amount');
        const primary   = utils.sum(familyData.financial.primary,   'amount');
        const secondary = utils.sum(familyData.financial.secondary, 'amount');
        const available = income - primary - secondary;
        return { income, primary, secondary, available, total: primary + secondary };
    },

    calculateTarget: () => {
        const target   = utils.parseRupiah(document.getElementById('input-target-amount').value);
        const duration = parseInt(document.getElementById('input-target-duration').value);

        if (target <= 0 || duration <= 0) {
            utils.toast('warning', 'Target dan durasi harus valid!');
            return;
        }

        const { available } = financial.totals();
        const monthlyNeed   = target / duration;
        const canAchieve    = available >= monthlyNeed;
        const diff          = Math.abs(available - monthlyNeed);

        document.getElementById('target-result').innerHTML = `
            <div class="alert ${canAchieve ? 'alert-success' : 'alert-error'} mt-4">
                <span class="material-icons text-3xl">${canAchieve ? 'celebration' : 'warning'}</span>
                <div>
                    <h4 class="font-bold">${canAchieve ? '✅ Target Realistis!' : '⚠️ Target Sulit Dicapai'}</h4>
                    <p class="text-sm">Target      : ${utils.rupiah(target)} dalam ${duration} bulan</p>
                    <p class="text-sm">Nabung/bulan: ${utils.rupiah(monthlyNeed)}</p>
                    <p class="text-sm">Dana tersedia: ${utils.rupiah(available)}</p>
                    <p class="text-sm font-bold">
                        ${canAchieve
                            ? `Sisa ${utils.rupiah(diff)} untuk kebutuhan lain`
                            : `Kurang ${utils.rupiah(diff)}, perpanjang jadi ${Math.ceil(target / available)} bulan`}
                    </p>
                </div>
            </div>`;

        modal.close('modalTargetPlanning');
        utils.toast('success', '🎯 Perhitungan selesai!');
    }
};


// ======================== MEAL MODULE ========================

const meal = {
    add: () => {
        const day     = document.getElementById('input-meal-day').value;
        const time    = document.getElementById('input-meal-time').value;
        const name    = document.getElementById('input-meal-name').value.trim();
        const budget  = utils.parseRupiah(document.getElementById('input-meal-budget').value);
        const ingStr  = document.getElementById('input-meal-ingredients').value.trim();

        if (!name || budget <= 0) {
            utils.toast('warning', 'Mohon isi nama menu dan budget!');
            return;
        }

        const ingredients = ingStr
            ? ingStr.split(',').map(i => i.trim()).filter(Boolean)
            : [];

        familyData.meal.menu.push({
            id: utils.id(), day, time, name, budget, ingredients,
            date: new Date().toISOString()
        });

        // Auto-add bahan ke shopping list
        ingredients.forEach(ing => {
            const exists = familyData.meal.shoppingList.some(
                s => s.name.toLowerCase() === ing.toLowerCase() && !s.checked
            );
            if (!exists) {
                familyData.meal.shoppingList.push({ id: utils.id(), name: ing, checked: false });
            }
        });

        history.save();
        render.meal();
        render.overview();
        storage.save();
        modal.close('modalAddMeal');
        utils.toast('success', `🍽 ${name} ditambahkan!`);
    },

    remove: (id) => {
        if (!utils.confirm('Hapus menu ini?')) return;
        const idx = familyData.meal.menu.findIndex(m => m.id === id);
        if (idx > -1) {
            const m = familyData.meal.menu.splice(idx, 1)[0];
            history.save();
            render.meal();
            render.overview();
            storage.save();
            utils.toast('success', `🗑 ${m.name} dihapus`);
        }
    },

    addShopping: () => {
        const input = document.getElementById('shopping-item-input');
        const name  = input.value.trim();
        if (!name) { utils.toast('warning', 'Mohon isi nama item!'); return; }

        familyData.meal.shoppingList.push({ id: utils.id(), name, checked: false });
        input.value = '';
        history.save();
        render.shoppingList();
        storage.save();
        utils.toast('success', '🛒 Item ditambahkan!');
    },

    toggleShopping: (id) => {
        const item = familyData.meal.shoppingList.find(i => i.id === id);
        if (item) {
            item.checked = !item.checked;
            render.shoppingList();
            storage.save();
        }
    },

    removeShopping: (id) => {
        const idx = familyData.meal.shoppingList.findIndex(i => i.id === id);
        if (idx > -1) {
            familyData.meal.shoppingList.splice(idx, 1);
            history.save();
            render.shoppingList();
            storage.save();
        }
    }
};


// ======================== ALLOWANCE MODULE ========================

const allowance = {
    add: () => {
        const name    = document.getElementById('input-child-name').value.trim();
        const monthly = utils.parseRupiah(document.getElementById('input-child-allowance').value);
        const target  = utils.parseRupiah(document.getElementById('input-child-target').value);

        if (!name || monthly <= 0 || target <= 0) {
            utils.toast('warning', 'Mohon isi semua field!');
            return;
        }

        familyData.allowance.children.push({
            id: utils.id(), name, monthly, target, saved: 0, tasks: []
        });

        history.save();
        render.allowance();
        storage.save();
        modal.close('modalAddChild');
        utils.toast('success', `👦 ${name} ditambahkan!`);
    },

    remove: (id) => {
        if (!utils.confirm('Hapus data anak ini?')) return;
        const idx = familyData.allowance.children.findIndex(c => c.id === id);
        if (idx > -1) {
            const child = familyData.allowance.children.splice(idx, 1)[0];
            history.save();
            render.allowance();
            storage.save();
            utils.toast('success', `🗑 ${child.name} dihapus`);
        }
    },

    addTask: (childId) => {
        const input    = document.getElementById(`task-input-${childId}`);
        const rwInput  = document.getElementById(`reward-input-${childId}`);
        if (!input) return;

        const taskName = input.value.trim();
        const reward   = rwInput ? (utils.parseRupiah(rwInput.value) || 5000) : 5000;

        if (!taskName) { utils.toast('warning', 'Mohon isi nama tugas!'); return; }

        const child = familyData.allowance.children.find(c => c.id === childId);
        if (child) {
            child.tasks.push({
                id: utils.id(), name: taskName, reward,
                completed: false, date: new Date().toISOString()
            });
            input.value = '';
            if (rwInput) rwInput.value = '';
            history.save();
            render.allowance();
            storage.save();
            utils.toast('success', '📋 Tugas ditambahkan!');
        }
    },

    toggleTask: (childId, taskId) => {
        const child = familyData.allowance.children.find(c => c.id === childId);
        if (!child) return;
        const task = child.tasks.find(t => t.id === taskId);
        if (!task) return;

        const was = task.completed;
        task.completed = !task.completed;

        if (task.completed && !was) {
            child.saved += task.reward;
            utils.toast('success', `🎉 ${child.name} dapat ${utils.rupiah(task.reward)}!`);
        } else if (!task.completed && was) {
            child.saved = Math.max(0, child.saved - task.reward);
        }

        history.save();
        render.allowance();
        storage.save();
    },

    removeTask: (childId, taskId) => {
        const child = familyData.allowance.children.find(c => c.id === childId);
        if (!child) return;
        const idx = child.tasks.findIndex(t => t.id === taskId);
        if (idx > -1) {
            const task = child.tasks.splice(idx, 1)[0];
            if (task.completed) child.saved = Math.max(0, child.saved - task.reward);
            history.save();
            render.allowance();
            storage.save();
        }
    },

    addSaving: (childId) => {
        const input  = document.getElementById(`saving-input-${childId}`);
        if (!input) return;
        const amount = utils.parseRupiah(input.value);
        if (amount <= 0) { utils.toast('warning', 'Mohon isi jumlah!'); return; }

        const child = familyData.allowance.children.find(c => c.id === childId);
        if (child) {
            child.saved += amount;
            input.value = '';
            history.save();
            render.allowance();
            storage.save();
            utils.toast('success', `💰 ${child.name} +${utils.rupiah(amount)}!`);
        }
    }
};


// ======================== BILLS MODULE ========================

const bills = {
    add: () => {
        const category = document.getElementById('input-bill-category').value;
        const name     = document.getElementById('input-bill-name').value.trim();
        const amount   = utils.parseRupiah(document.getElementById('input-bill-amount').value);
        const dueDate  = parseInt(document.getElementById('input-bill-due').value);

        if (!name || amount <= 0 || dueDate < 1 || dueDate > 31) {
            utils.toast('warning', 'Mohon isi semua field dengan benar!');
            return;
        }

        familyData.bills.items.push({
            id: utils.id(), category, name, amount, dueDate,
            paid: false, date: new Date().toISOString()
        });

        history.save();
        render.bills();
        render.overview();
        storage.save();
        modal.close('modalAddBill');
        utils.toast('success', `📄 ${name} ditambahkan!`);
    },

    remove: (id) => {
        if (!utils.confirm('Hapus tagihan ini?')) return;
        const idx = familyData.bills.items.findIndex(b => b.id === id);
        if (idx > -1) {
            const bill = familyData.bills.items.splice(idx, 1)[0];
            history.save();
            render.bills();
            render.overview();
            storage.save();
            utils.toast('success', `🗑 ${bill.name} dihapus`);
        }
    },

    togglePaid: (id) => {
        const bill = familyData.bills.items.find(b => b.id === id);
        if (bill) {
            bill.paid = !bill.paid;
            render.bills();
            render.overview();
            storage.save();
            if (bill.paid) utils.toast('success', `✅ ${bill.name} sudah dibayar!`);
        }
    }
};


// ======================== RENDER ========================

const render = {
    all: () => {
        render.overview();
        render.financial();
        render.meal();
        render.allowance();
        render.bills();
        updateBadges();
    },

    // ── Overview ──────────────────────────────────────────────
    overview: () => {
        const { income, available } = financial.totals();
        const totalSaved = utils.sum(familyData.allowance.children, 'saved');
        const today      = new Date().getDate();
        const dueSoon    = familyData.bills.items.filter(b => {
            const d = b.dueDate - today;
            return !b.paid && d >= 0 && d <= 7;
        }).length;

        document.getElementById('ov-hero-available').textContent = utils.rupiah(available);
        document.getElementById('ov-income').textContent         = utils.rupiah(income);
        document.getElementById('ov-meals').textContent          = familyData.meal.menu.length;
        document.getElementById('ov-savings').textContent        = utils.rupiah(totalSaved);
        document.getElementById('ov-bills-due').textContent      = dueSoon;

        document.getElementById('ov-hero-subtitle').textContent =
            available > 0 ? `💰 Surplus ${utils.rupiah(available)}`
          : available < 0 ? `⚠️ Defisit ${utils.rupiah(Math.abs(available))}`
          : '✅ Seimbang';

        render.insights();
        render.timeline();
        charts.overview();
        updateBadges();
    },

    // ── Insights ──────────────────────────────────────────────
    insights: () => {
        const { income, available } = financial.totals();
        const insights = [];
        const mealBudget = utils.sum(familyData.meal.menu, 'budget');

        if (income > 0 && available > income * 0.3)
            insights.push({ icon:'trending_up',  color:'success',
                text:`Luar biasa! Anda bisa menyisihkan ${Math.round((available/income)*100)}% dari pendapatan` });

        if (available < 0)
            insights.push({ icon:'warning', color:'error',
                text:`Pengeluaran melebihi pendapatan sebesar ${utils.rupiah(Math.abs(available))}` });

        if (income > 0 && mealBudget > income * 0.3)
            insights.push({ icon:'restaurant', color:'warning',
                text:`Budget makanan ${Math.round((mealBudget/income)*100)}% dari pendapatan, coba hemat sedikit` });

        const nearTarget = familyData.allowance.children.filter(c => c.target > 0 && (c.saved/c.target) >= 0.8);
        if (nearTarget.length)
            insights.push({ icon:'celebration', color:'success',
                text:`${nearTarget[0].name} hampir mencapai target tabungan! 🎉` });

        const overdueBills = familyData.bills.items.filter(b => !b.paid && (b.dueDate - new Date().getDate()) < 0);
        if (overdueBills.length)
            insights.push({ icon:'error', color:'error',
                text:`Ada ${overdueBills.length} tagihan yang terlambat dibayar!` });

        if (!insights.length)
            insights.push({ icon:'info', color:'info', text:'Terus pantau keuangan dan tetap disiplin! 💪' });

        document.getElementById('insights-list').innerHTML =
            insights.map(i => `
                <div class="flex items-center gap-3 p-3 bg-${i.color}/10 rounded-lg">
                    <span class="material-icons text-${i.color} text-2xl">${i.icon}</span>
                    <p class="text-sm">${i.text}</p>
                </div>`).join('');
    },

    // ── Timeline ──────────────────────────────────────────────
    timeline: () => {
        const activities = [
            ...familyData.financial.income.map(i   => ({ ...i, _type:'income'    })),
            ...familyData.financial.primary.map(i  => ({ ...i, _type:'primary'   })),
            ...familyData.financial.secondary.map(i=> ({ ...i, _type:'secondary' }))
        ]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 8);

        const colorMap = { income:'text-success', primary:'text-error', secondary:'text-warning' };

        document.getElementById('activity-timeline').innerHTML = activities.length
            ? activities.map(a => `
                <div class="flex items-center gap-3 p-3 hover:bg-base-200 rounded-lg transition-colors">
                    <span class="material-icons text-primary">paid</span>
                    <div class="flex-1 min-w-0">
                        <p class="font-semibold truncate">${a.name}</p>
                        <p class="text-xs opacity-60">${utils.relative(a.date)}</p>
                    </div>
                    <span class="font-bold ${colorMap[a._type]} shrink-0">${utils.rupiah(a.amount)}</span>
                </div>`).join('')
            : '<p class="text-sm opacity-60 text-center py-4">Belum ada aktivitas</p>';
    },

    // ── Financial ─────────────────────────────────────────────
    financial: () => {
        const { income, total, available } = financial.totals();
        document.getElementById('fin-total-income').textContent  = utils.rupiah(income);
        document.getElementById('fin-total-expense').textContent = utils.rupiah(total);
        document.getElementById('fin-available').textContent     = utils.rupiah(available);

        render.financialList('income',    familyData.financial.income,    'success');
        render.financialList('primary',   familyData.financial.primary,   'error');
        render.financialList('secondary', familyData.financial.secondary, 'warning');
        charts.financial();
    },

    financialList: (type, items, color) => {
        const el = document.getElementById(`${type}-list`);
        if (!el) return;
        el.innerHTML = items.length
            ? items.map(item => `
                <div class="flex items-center justify-between p-3 bg-base-200 rounded-lg hover:bg-base-300 transition-colors">
                    <div class="flex-1 min-w-0 mr-2">
                        <p class="font-semibold truncate">${item.name}</p>
                        <p class="text-xs opacity-60">${utils.date(item.date)}</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <span class="badge badge-${color} badge-sm">${utils.rupiah(item.amount)}</span>
                        <button onclick="financial.remove('${type}','${item.id}')"
                                class="btn btn-ghost btn-xs btn-circle">
                            <span class="material-icons text-xs">close</span>
                        </button>
                    </div>
                </div>`).join('')
            : '<p class="text-sm opacity-60 text-center py-4">Belum ada data</p>';
    },

    // ── Meal ──────────────────────────────────────────────────
    meal: () => {
        const totalBudget = utils.sum(familyData.meal.menu, 'budget');
        document.getElementById('meal-count').textContent         = familyData.meal.menu.length;
        document.getElementById('meal-budget').textContent        = utils.rupiah(totalBudget);
        document.getElementById('meal-shopping-count').textContent= familyData.meal.shoppingList.length;
        render.mealCalendar();
        render.shoppingList();
    },

    mealCalendar: () => {
        const cal = document.getElementById('meal-calendar');
        if (!cal) return;

        const emojiMap = { 'Sarapan':'🍳', 'Makan Siang':'🍜', 'Makan Malam':'🍗', 'Snack':'🍪' };

        cal.innerHTML = CONFIG.DAYS_ORDER.map(day => {
            const dayMeals = familyData.meal.menu.filter(m => m.day === day);
            const dayBudget = utils.sum(dayMeals, 'budget');
            return `
                <div class="calendar-day border-2 border-base-300 rounded-lg p-2 hover:border-warning transition-all cursor-default">
                    <div class="text-xs font-bold mb-2">${day.substring(0, 3)}</div>
                    ${dayMeals.length ? `
                        <div class="space-y-1">
                            ${dayMeals.slice(0, 2).map(m => `
                                <div class="text-xs p-1 bg-warning/20 rounded flex items-center gap-1">
                                    <span>${emojiMap[m.time] || '🍽'}</span>
                                    <span class="truncate">${m.name.substring(0, 10)}</span>
                                </div>`).join('')}
                            ${dayMeals.length > 2 ? `<div class="text-xs opacity-60">+${dayMeals.length - 2} lagi</div>` : ''}
                        </div>
                        <div class="text-xs font-bold text-warning mt-2">${utils.rupiah(dayBudget)}</div>
                    ` : `<p class="text-xs opacity-40">Kosong</p>`}
                </div>`;
        }).join('');
    },

    shoppingList: () => {
        const el = document.getElementById('shopping-list');
        if (!el) return;
        el.innerHTML = familyData.meal.shoppingList.length
            ? familyData.meal.shoppingList.map(item => `
                <div class="flex items-center gap-3 p-2 bg-base-200 rounded-lg">
                    <input type="checkbox" ${item.checked ? 'checked' : ''}
                           onchange="meal.toggleShopping('${item.id}')"
                           class="checkbox checkbox-sm checkbox-success shrink-0"/>
                    <span class="flex-1 ${item.checked ? 'line-through opacity-50' : ''}">${item.name}</span>
                    <button onclick="meal.removeShopping('${item.id}')"
                            class="btn btn-ghost btn-xs btn-circle">
                        <span class="material-icons text-xs">close</span>
                    </button>
                </div>`).join('')
            : '<p class="text-sm opacity-60 text-center py-4">Belum ada item</p>';
    },

    // ── Allowance ─────────────────────────────────────────────
    allowance: () => {
        const el = document.getElementById('children-list');
        if (!el) return;

        if (!familyData.allowance.children.length) {
            el.innerHTML = `
                <div class="alert alert-info">
                    <span class="material-icons">info</span>
                    <span>Belum ada data anak. Klik "Add Child" untuk mulai.</span>
                </div>`;
            charts.allowance();
            return;
        }

        el.innerHTML = familyData.allowance.children.map(child => {
            const progress  = child.target > 0 ? Math.min((child.saved / child.target) * 100, 100) : 0;
            const completed = child.tasks.filter(t => t.completed).length;
            return `
                <div class="card bg-base-100 shadow-xl">
                    <div class="card-body">
                        <!-- Header -->
                        <div class="flex items-start justify-between mb-4">
                            <div class="flex items-center gap-3">
                                <div class="avatar placeholder">
                                    <div class="bg-info/20 text-info rounded-full w-12 flex items-center justify-center">
                                        <span class="text-xl">👦</span>
                                    </div>
                                </div>
                                <div>
                                    <h3 class="font-bold text-lg">${child.name}</h3>
                                    <p class="text-xs opacity-60">${utils.rupiah(child.monthly)}/bulan</p>
                                </div>
                            </div>
                            <button onclick="allowance.remove('${child.id}')"
                                    class="btn btn-ghost btn-sm btn-circle">
                                <span class="material-icons text-error">delete</span>
                            </button>
                        </div>

                        <!-- Progress Bar -->
                        <div class="mb-4">
                            <div class="flex justify-between text-sm mb-1">
                                <span>Progress Tabungan</span>
                                <span class="font-bold">${utils.rupiah(child.saved)} / ${utils.rupiah(child.target)}</span>
                            </div>
                            <progress class="progress progress-info w-full" value="${progress}" max="100"></progress>
                            <p class="text-xs text-center mt-1 opacity-70">${progress.toFixed(1)}%</p>
                        </div>

                        <!-- Tasks -->
                        <div class="mb-4">
                            <h4 class="font-semibold mb-2">Tasks (${completed}/${child.tasks.length})</h4>
                            <div class="join w-full mb-2">
                                <input type="text" id="task-input-${child.id}" placeholder="Nama tugas"
                                       class="input input-bordered input-sm join-item flex-1"
                                       onkeypress="if(event.key==='Enter') allowance.addTask('${child.id}')"/>
                                <input type="text" id="reward-input-${child.id}" placeholder="Rp reward"
                                       class="input input-bordered input-sm join-item w-24"/>
                                <button onclick="allowance.addTask('${child.id}')"
                                        class="btn btn-sm btn-info join-item">
                                    <span class="material-icons text-sm">add</span>
                                </button>
                            </div>
                            <div class="space-y-2 max-h-48 overflow-y-auto">
                                ${child.tasks.length
                                    ? child.tasks.map(t => `
                                        <div class="flex items-center gap-2 p-2 bg-base-200 rounded">
                                            <input type="checkbox" ${t.completed ? 'checked' : ''}
                                                   onchange="allowance.toggleTask('${child.id}','${t.id}')"
                                                   class="checkbox checkbox-xs checkbox-success shrink-0"/>
                                            <span class="flex-1 text-sm ${t.completed ? 'line-through opacity-50' : ''}">${t.name}</span>
                                            <span class="text-xs shrink-0 ${t.completed ? 'text-success' : 'text-warning'}">${utils.rupiah(t.reward)}</span>
                                            <button onclick="allowance.removeTask('${child.id}','${t.id}')"
                                                    class="btn btn-ghost btn-xs btn-circle shrink-0">
                                                <span class="material-icons text-xs">close</span>
                                            </button>
                                        </div>`).join('')
                                    : '<p class="text-xs opacity-60 text-center py-2">Belum ada tugas</p>'}
                            </div>
                        </div>

                        <!-- Add Saving -->
                        <div class="join w-full">
                            <input type="text" id="saving-input-${child.id}" placeholder="Bonus tabungan"
                                   class="input input-bordered input-sm join-item flex-1"/>
                            <button onclick="allowance.addSaving('${child.id}')"
                                    class="btn btn-sm btn-success join-item">
                                <span class="material-icons text-sm">add</span> Tabung
                            </button>
                        </div>
                    </div>
                </div>`;
        }).join('');

        charts.allowance();
    },

    // ── Bills ─────────────────────────────────────────────────
    bills: () => {
        const total   = utils.sum(familyData.bills.items, 'amount');
        const paid    = familyData.bills.items.filter(b => b.paid).length;
        const today   = new Date().getDate();
        const dueSoon = familyData.bills.items.filter(b => {
            const d = b.dueDate - today;
            return !b.paid && d >= 0 && d <= 7;
        }).length;

        document.getElementById('bills-total').textContent     = utils.rupiah(total);
        document.getElementById('bills-due-count').textContent = dueSoon;
        document.getElementById('bills-paid-count').textContent= paid;

        render.billsCalendar();
        render.billsList();
    },

    billsCalendar: () => {
        const cal = document.getElementById('bills-calendar');
        if (!cal) return;
        const today = new Date().getDate();
        let html = '';

        for (let day = 1; day <= 31; day++) {
            const dayBills = familyData.bills.items.filter(b => b.dueDate === day);
            html += `
                <div class="calendar-day border-2 ${day === today ? 'border-primary bg-primary/5' : 'border-base-300'} rounded-lg p-2 text-center">
                    <div class="text-xs font-bold mb-1">${day}</div>
                    ${dayBills.map(b => `
                        <div class="text-xs p-1 ${b.paid ? 'bg-success/20' : 'bg-error/20'} rounded mb-1"
                             title="${b.name} — ${utils.rupiah(b.amount)}">
                            ${b.paid ? '✓' : '⚠'} ${b.name.substring(0, 6)}
                        </div>`).join('')}
                </div>`;
        }
        cal.innerHTML = html;
    },

    billsList: () => {
        const el = document.getElementById('bills-list');
        if (!el) return;

        if (!familyData.bills.items.length) {
            el.innerHTML = '<p class="text-sm opacity-60 text-center py-4">Belum ada tagihan</p>';
            return;
        }

        const today  = new Date().getDate();
        const sorted = [...familyData.bills.items].sort((a, b) => a.dueDate - b.dueDate);

        el.innerHTML = sorted.map(bill => {
            const days       = bill.dueDate - today;
            const isOverdue  = days < 0  && !bill.paid;
            const isDueSoon  = days >= 0 && days <= 7 && !bill.paid;
            const badgeClass = bill.paid   ? 'badge-success'
                             : isOverdue   ? 'badge-error'
                             : isDueSoon   ? 'badge-warning'
                             : 'badge-info';
            const statusText = bill.paid   ? 'Sudah dibayar ✓'
                             : isOverdue   ? 'Terlambat!'
                             : isDueSoon   ? `${days} hari lagi`
                             : `Tanggal ${bill.dueDate}`;

            return `
                <div class="card bg-base-200 shadow ${bill.paid ? 'opacity-60' : ''}">
                    <div class="card-body p-4">
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex-1 min-w-0">
                                <div class="flex items-center gap-2 mb-1 flex-wrap">
                                    <h4 class="font-bold ${bill.paid ? 'line-through' : ''}">${bill.name}</h4>
                                    <span class="badge badge-sm badge-outline">${bill.category}</span>
                                </div>
                                <p class="text-lg font-bold text-error">${utils.rupiah(bill.amount)}</p>
                                <div class="flex items-center gap-2 mt-2 flex-wrap">
                                    <span class="badge ${badgeClass} badge-sm">${statusText}</span>
                                    <label class="label cursor-pointer gap-1 p-0">
                                        <input type="checkbox" ${bill.paid ? 'checked' : ''}
                                               onchange="bills.togglePaid('${bill.id}')"
                                               class="checkbox checkbox-xs checkbox-success"/>
                                        <span class="label-text text-xs">Paid</span>
                                    </label>
                                </div>
                            </div>
                            <button onclick="bills.remove('${bill.id}')"
                                    class="btn btn-ghost btn-sm btn-circle shrink-0">
                                <span class="material-icons text-error text-sm">delete</span>
                            </button>
                        </div>
                    </div>
                </div>`;
        }).join('');
    }
};


// ======================== CHARTS ========================

const charts = {
    instances: {},

    destroy: (id) => {
        if (charts.instances[id]) {
            charts.instances[id].destroy();
            delete charts.instances[id];
        }
    },

    colors: () => {
        const dark = document.documentElement.getAttribute('data-theme') === 'dark';
        return {
            text : dark ? '#e5e7eb' : '#374151',
            grid : dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
        };
    },

    overview: () => {
        const canvas = document.getElementById('overviewChart');
        if (!canvas) return;
        charts.destroy('overviewChart');

        const { income, primary, secondary, available } = financial.totals();
        const { text, grid } = charts.colors();

        charts.instances.overviewChart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: ['Income', 'Primary Exp.', 'Secondary Exp.', 'Available'],
                datasets: [{
                    data: [income, primary, secondary, Math.max(available, 0)],
                    backgroundColor: [
                        'rgba(16,185,129,0.8)',
                        'rgba(239,68,68,0.8)',
                        'rgba(245,158,11,0.8)',
                        'rgba(59,130,246,0.8)'
                    ],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: true,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => utils.rupiah(ctx.parsed.y) } }
                },
                scales: {
                    y: { beginAtZero: true,
                         ticks: { color: text, callback: v => utils.rupiah(v) },
                         grid:  { color: grid } },
                    x: { ticks: { color: text }, grid: { display: false } }
                }
            }
        });
    },

    financial: () => {
        const canvas = document.getElementById('financialChart');
        if (!canvas) return;
        charts.destroy('financialChart');

        const { income, primary, secondary } = financial.totals();
        const { text } = charts.colors();

        if (income + primary + secondary === 0) return;

        charts.instances.financialChart = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels: ['Income', 'Primary', 'Secondary'],
                datasets: [{
                    data: [income, primary, secondary],
                    backgroundColor: [
                        'rgba(16,185,129,0.85)',
                        'rgba(239,68,68,0.85)',
                        'rgba(245,158,11,0.85)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true, maintainAspectRatio: true,
                plugins: {
                    legend: { position:'bottom', labels: { color: text, padding: 12 } },
                    tooltip: { callbacks: { label: ctx => `${ctx.label}: ${utils.rupiah(ctx.parsed)}` } }
                }
            }
        });
    },

    allowance: () => {
        const canvas = document.getElementById('allowanceChart');
        if (!canvas) return;
        charts.destroy('allowanceChart');

        if (!familyData.allowance.children.length) return;

        const { text, grid } = charts.colors();

        charts.instances.allowanceChart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: familyData.allowance.children.map(c => c.name),
                datasets: [
                    {
                        label: 'Saved',
                        data: familyData.allowance.children.map(c => c.saved),
                        backgroundColor: 'rgba(59,130,246,0.85)',
                        borderRadius: 4
                    },
                    {
                        label: 'Target',
                        data: familyData.allowance.children.map(c => c.target),
                        backgroundColor: 'rgba(16,185,129,0.25)',
                        borderColor: 'rgba(16,185,129,0.9)',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        borderRadius: 4
                    }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: true,
                plugins: {
                    legend: { labels: { color: text } },
                    tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${utils.rupiah(ctx.parsed.y)}` } }
                },
                scales: {
                    y: { beginAtZero: true,
                         ticks: { color: text, callback: v => utils.rupiah(v) },
                         grid: { color: grid } },
                    x: { ticks: { color: text }, grid: { display: false } }
                }
            }
        });
    }
};


// ======================== GOOGLE DRIVE BACKUP ========================

const GoogleDriveBackup = (() => {
    let tokenClient   = null;
    let accessToken   = null;
    let gapiReady     = false;
    let autoBackupTimer = null;

    // ── Private helpers ──────────────────────────────────────

    async function _gapiLoad() {
        return new Promise((resolve, reject) => {
            if (!window.gapi) { reject(new Error('gapi not loaded')); return; }
            gapi.load('client', async () => {
                try {
                    await gapi.client.init({
                        discoveryDocs: [CONFIG.GOOGLE.DISCOVERY]
                    });
                    gapiReady = true;
                    resolve();
                } catch (e) { reject(e); }
            });
        });
    }

    function _buildTokenClient() {
        if (!window.google?.accounts?.oauth2) return null;
        return google.accounts.oauth2.initTokenClient({
            client_id : CONFIG.GOOGLE.CLIENT_ID,
            scope     : CONFIG.GOOGLE.SCOPES,
            callback  : (resp) => {
                if (resp.error) {
                    utils.toast('error', '❌ Login gagal: ' + resp.error);
                    return;
                }
                accessToken = resp.access_token;
                gapi.client.setToken({ access_token: accessToken });
                _onSignedIn(resp);
            }
        });
    }

    function _onSignedIn(resp) {
        // Tampilkan section signed-in
        document.getElementById('google-login-section').classList.add('hidden');
        document.getElementById('google-loggedin-section').classList.remove('hidden');

        // Ambil info user dari token (hanya email dari token hint)
        // GIS tidak memberikan profil; kita fetch lewat userinfo endpoint
        fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` }
        })
        .then(r => r.json())
        .then(info => {
            document.getElementById('google-user-name').textContent  = info.name  || 'User';
            document.getElementById('google-user-email').textContent = info.email || '';
            document.getElementById('google-user-avatar').src        = info.picture || 'logo.png';
        })
        .catch(() => {});

        updateLastBackupTime();
        updateBackupStatusBadge('Signed in');
        utils.toast('success', '☁️ Login Google berhasil!');

        // Auto backup jika diaktifkan
        if (familyData.settings.autoBackup) _startAutoBackup();
    }

    async function _findOrCreateFile() {
        // Cari file backup yang sudah ada
        const savedId = familyData.settings.backupFileId;
        if (savedId) {
            try {
                const check = await gapi.client.drive.files.get({ fileId: savedId, fields: 'id,name' });
                if (check.result.id) return savedId;
            } catch (_) { /* file not found, create new */ }
        }

        // Buat file baru
        const meta   = { name: CONFIG.GOOGLE.BACKUP_FILE, mimeType: 'application/json' };
        const created = await gapi.client.drive.files.create({
            resource : meta,
            fields   : 'id'
        });
        const fileId = created.result.id;
        familyData.settings.backupFileId = fileId;
        storage.save();
        return fileId;
    }

    function _startAutoBackup() {
        _stopAutoBackup();
        autoBackupTimer = setInterval(() => {
            if (accessToken) _doBackup(true);
        }, 24 * 60 * 60 * 1000); // 24 jam
    }

    function _stopAutoBackup() {
        if (autoBackupTimer) { clearInterval(autoBackupTimer); autoBackupTimer = null; }
    }

    async function _doBackup(silent = false) {
        if (!gapiReady || !accessToken) {
            utils.toast('warning', 'Silakan login Google terlebih dahulu');
            return;
        }

        if (!silent) utils.toast('info', '☁️ Uploading backup...');

        try {
            const fileId = await _findOrCreateFile();
            const body   = JSON.stringify(familyData, null, 2);

            // Multipart upload (metadata + body)
            const boundary = '-------familydash_boundary';
            const delimiter= `\r\n--${boundary}\r\n`;
            const closeDelim= `\r\n--${boundary}--`;
            const multipart =
                delimiter + 'Content-Type: application/json\r\n\r\n'
                + JSON.stringify({ name: CONFIG.GOOGLE.BACKUP_FILE, mimeType: 'application/json' })
                + delimiter + 'Content-Type: application/json\r\n\r\n'
                + body + closeDelim;

            await gapi.client.request({
                path   : `https://www.googleapis.com/upload/drive/v3/files/${fileId}`,
                method : 'PATCH',
                params : { uploadType: 'multipart' },
                headers: { 'Content-Type': `multipart/related; boundary="${boundary}"` },
                body   : multipart
            });

            familyData.settings.lastBackup = new Date().toISOString();
            storage.save();
            updateLastBackupTime();
            updateBackupStatusBadge('Synced ✓');
            if (!silent) utils.toast('success', '✅ Backup berhasil ke Google Drive!');
        } catch (e) {
            console.error('Backup error:', e);
            updateBackupStatusBadge('Error');
            if (!silent) utils.toast('error', '❌ Backup gagal: ' + (e.result?.error?.message || e.message || 'Unknown'));
        }
    }

    async function _doRestore() {
        if (!gapiReady || !accessToken) {
            utils.toast('warning', 'Silakan login Google terlebih dahulu');
            return;
        }

        const fileId = familyData.settings.backupFileId;
        if (!fileId) {
            utils.toast('warning', 'Belum ada file backup ditemukan');
            return;
        }

        if (!utils.confirm('Restore data dari Google Drive? Data lokal akan ditimpa!')) return;

        utils.toast('info', '☁️ Restoring...');
        try {
            const resp = await gapi.client.drive.files.get({
                fileId: fileId,
                alt   : 'media'
            });
            const data = typeof resp.result === 'string' ? JSON.parse(resp.result) : resp.result;
            familyData = deepMerge(familyData, data);
            storage.save();
            render.all();
            utils.toast('success', '✅ Restore berhasil!');
        } catch (e) {
            console.error('Restore error:', e);
            utils.toast('error', '❌ Restore gagal: ' + (e.result?.error?.message || e.message || 'Unknown'));
        }
    }

    // ── Public API ───────────────────────────────────────────

    return {
        init: async () => {
            try {
                await _gapiLoad();
                tokenClient = _buildTokenClient();
                if (!tokenClient) console.warn('GIS token client not available yet');
            } catch (e) {
                console.warn('Google Drive init deferred:', e.message);
            }
        },

        signIn: () => {
            if (!tokenClient) {
                utils.toast('error', '⚠️ Google API belum siap. Coba refresh halaman.');
                return;
            }
            tokenClient.requestAccessToken({ prompt: 'consent' });
        },

        signOut: () => {
            if (accessToken) {
                google.accounts.oauth2.revoke(accessToken, () => {
                    utils.toast('info', 'Logout dari Google berhasil');
                });
            }
            accessToken = null;
            gapi.client.setToken(null);
            _stopAutoBackup();

            document.getElementById('google-login-section').classList.remove('hidden');
            document.getElementById('google-loggedin-section').classList.add('hidden');
            updateBackupStatusBadge('Not synced');
        },

        backup : () => _doBackup(false),
        restore: () => _doRestore(),

        setAutoBackup: (enabled) => {
            familyData.settings.autoBackup = enabled;
            storage.save();
            if (enabled && accessToken) { _startAutoBackup(); }
            else                        { _stopAutoBackup();  }
        },

        isSignedIn: () => !!accessToken
    };
})();


// ======================== MODULE SWITCHING ========================

function switchModule(module) {
    document.querySelectorAll('.module-content').forEach(el => el.classList.remove('active'));
    document.getElementById(`module-${module}`)?.classList.add('active');

    document.querySelectorAll('[id^="nav-"]').forEach(n => n.classList.remove('active'));
    document.getElementById(`nav-${module}`)?.classList.add('active');

    document.querySelectorAll('[id^="bottom-nav-"]').forEach(b => {
        b.classList.remove('text-primary');
        b.classList.add('opacity-60');
    });
    const bottomBtn = document.getElementById(`bottom-nav-${module}`);
    if (bottomBtn) { bottomBtn.classList.add('text-primary'); bottomBtn.classList.remove('opacity-60'); }

    render[module]?.();
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchFinancialTab(tab) {
    document.querySelectorAll('.fin-tab-content').forEach(el => el.classList.add('hidden'));
    document.getElementById(`fin-content-${tab}`)?.classList.remove('hidden');
    document.querySelectorAll('[id^="fin-tab-"]').forEach(t => t.classList.remove('tab-active'));
    document.getElementById(`fin-tab-${tab}`)?.classList.add('tab-active');
}


// ======================== NAVIGATION ========================

function toggleMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    sidebar?.classList.toggle('mobile-open');
    overlay?.classList.toggle('active', sidebar.classList.contains('mobile-open'));
}

function closeMobileSidebar() {
    document.getElementById('sidebar')?.classList.remove('mobile-open');
    document.getElementById('sidebar-overlay')?.classList.remove('active');
}


// ======================== FAB ========================

function toggleFAB() {
    const menu = document.getElementById('fab-menu');
    const icon = document.getElementById('fab-icon');
    const open = menu.classList.toggle('hidden');
    icon.textContent = open ? 'add' : 'close';
}


// ======================== SEARCH ========================

let _searchTimer;

function openSearchModal() {
    document.getElementById('searchModal')?.classList.add('active');
    setTimeout(() => document.getElementById('search-input')?.focus(), 50);
}

function closeSearchModal() {
    document.getElementById('searchModal')?.classList.remove('active');
    const inp = document.getElementById('search-input');
    if (inp) inp.value = '';
    const res = document.getElementById('search-results');
    if (res) res.innerHTML = '';
}

function performSearch(event) {
    clearTimeout(_searchTimer);
    const query = event.target.value.trim().toLowerCase();
    if (query.length < 2) { document.getElementById('search-results').innerHTML = ''; return; }

    _searchTimer = setTimeout(() => {
        const results = [];

        [...familyData.financial.income,
         ...familyData.financial.primary,
         ...familyData.financial.secondary]
            .filter(i => i.name.toLowerCase().includes(query))
            .forEach(i => results.push({ type:'Financial', name:i.name, detail:utils.rupiah(i.amount), module:'financial' }));

        familyData.meal.menu
            .filter(m => m.name.toLowerCase().includes(query))
            .forEach(m => results.push({ type:'Meal', name:m.name, detail:`${m.day} - ${m.time}`, module:'meal' }));

        familyData.allowance.children
            .filter(c => c.name.toLowerCase().includes(query))
            .forEach(c => results.push({ type:'Child', name:c.name, detail:`Saved: ${utils.rupiah(c.saved)}`, module:'allowance' }));

        familyData.bills.items
            .filter(b => b.name.toLowerCase().includes(query))
            .forEach(b => results.push({ type:'Bill', name:b.name, detail:`${utils.rupiah(b.amount)} — Due: ${b.dueDate}`, module:'bills' }));

        const el = document.getElementById('search-results');
        el.innerHTML = results.length
            ? results.map(r => `
                <div class="p-3 hover:bg-base-200 rounded-lg cursor-pointer transition-colors"
                     onclick="switchModule('${r.module}'); closeSearchModal()">
                    <div class="flex items-center gap-3">
                        <span class="badge badge-sm shrink-0">${r.type}</span>
                        <div class="flex-1 min-w-0">
                            <p class="font-semibold truncate">${r.name}</p>
                            <p class="text-xs opacity-60">${r.detail}</p>
                        </div>
                    </div>
                </div>`).join('')
            : '<p class="text-sm opacity-60 text-center py-4">Tidak ada hasil ditemukan</p>';
    }, 280);
}


// ======================== THEME ========================

function toggleDarkMode() {
    const html     = document.documentElement;
    const newTheme = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    familyData.settings.darkMode = (newTheme === 'dark');

    const isDark  = newTheme === 'dark';
    const logoSrc = isDark ? 'logo_GreyScale.png' : 'logo.png';

    document.querySelectorAll('#theme-icon, #mobile-theme-icon')
        .forEach(i => i.textContent = isDark ? 'light_mode' : 'dark_mode');
    document.querySelectorAll('#sidebarLogo, #mobileLogo')
        .forEach(l => { l.src = logoSrc; });
    const fav = document.getElementById('favicon');
    if (fav) fav.href = logoSrc;

    storage.save();
    setTimeout(() => {
        charts.overview();
        charts.financial();
        charts.allowance();
    }, 80);
}


// ======================== HELPERS ========================

function updateLastSaved() {
    const el = document.getElementById('sidebar-last-saved');
    if (el && familyData.settings.lastSaved)
        el.textContent = `Saved ${utils.relative(familyData.settings.lastSaved)}`;
}

function updateLastBackupTime() {
    const el = document.getElementById('last-backup-time');
    if (el)
        el.textContent = familyData.settings.lastBackup
            ? utils.relative(familyData.settings.lastBackup)
            : 'Never';
}

function updateBackupStatusBadge(text) {
    const el = document.getElementById('backup-status-badge');
    if (el) el.textContent = text;
}

function toggleAutoBackup(checked) {
    GoogleDriveBackup.setAutoBackup(checked);
    utils.toast('info', checked ? '🔄 Auto backup aktif' : '⏸ Auto backup nonaktif');
}

function updateBadges() {
    const { available } = financial.totals();
    const fin = document.getElementById('badge-financial');
    if (fin) fin.textContent = available > 0 ? '✓' : '';

    const mel = document.getElementById('badge-meal');
    if (mel) mel.textContent = familyData.meal.menu.length || '';

    const alw = document.getElementById('badge-allowance');
    if (alw) alw.textContent = familyData.allowance.children.length || '';

    const today   = new Date().getDate();
    const dueBills= familyData.bills.items.filter(b => {
        const d = b.dueDate - today;
        return !b.paid && d >= 0 && d <= 7;
    }).length;
    const bl = document.getElementById('badge-bills');
    if (bl) bl.textContent = dueBills || '';
}


// ======================== AUTO-SAVE ========================

let _autoSaveTimer;

function startAutoSave() {
    clearInterval(_autoSaveTimer);
    _autoSaveTimer = setInterval(storage.save, CONFIG.AUTO_SAVE_INTERVAL);
}


// ======================== GLOBAL WINDOW EXPORTS ========================

Object.assign(window, {
    // Navigation
    switchModule, switchFinancialTab,
    toggleMobileSidebar, closeMobileSidebar,
    toggleFAB,

    // Modal
    openModal  : modal.open,
    closeModal : modal.close,

    // Search
    openSearchModal, closeSearchModal, performSearch,

    // Theme
    toggleDarkMode,

    // History
    undo : history.undo,
    redo : history.redo,

    // Storage
    saveDataToStorage : storage.save,
    exportAllData     : storage.export,
    clearAllData      : storage.clear,

    // Financial
    addIncome        : () => financial.add('income'),
    addPrimary       : () => financial.add('primary'),
    addSecondary     : () => financial.add('secondary'),
    calculateTarget  : financial.calculateTarget,
    financial,

    // Meal
    addMeal         : meal.add,
    addShoppingItem : meal.addShopping,
    meal,

    // Allowance
    addChild  : allowance.add,
    allowance,

    // Bills
    addBill : bills.add,
    bills,

    // Google Drive
    GoogleDriveBackup,
    toggleAutoBackup,
    updateLastBackupTime,
    updateBackupStatusBadge
});


// ======================== INITIALIZATION ========================

document.addEventListener('DOMContentLoaded', () => {
    console.log(`🚀 Family Dashboard v${CONFIG.VERSION}`);

    // Load data dari localStorage
    const hasData = storage.load();
    if (!hasData) history.save(); // snapshot awal

    // Terapkan tema tersimpan
    if (familyData.settings.darkMode) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.querySelectorAll('#theme-icon, #mobile-theme-icon')
            .forEach(i => i.textContent = 'light_mode');
        document.querySelectorAll('#sidebarLogo, #mobileLogo')
            .forEach(l => { l.src = 'logo_GreyScale.png'; });
        const fav = document.getElementById('favicon');
        if (fav) fav.href = 'logo_GreyScale.png';
    }

    // Restore toggle state Google Drive
    const autoToggle = document.getElementById('auto-backup-toggle');
    if (autoToggle) autoToggle.checked = !!familyData.settings.autoBackup;

    // Render semua modul
    render.all();
    updateLastSaved();
    updateLastBackupTime();

    // Mulai auto-save
    startAutoSave();

    // Auto-format input Rupiah
    document.addEventListener('input', (e) => {
        const target = e.target;
        if (target.tagName !== 'INPUT' || target.type !== 'text') return;
        const id = target.id || '';
        if (id.includes('amount') || id.includes('budget') || id.includes('target') ||
            id.includes('allowance') || id.includes('reward') || id.includes('saving')) {
            utils.formatInput(target);
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        const ctrl = e.metaKey || e.ctrlKey;

        if (ctrl && e.key === 'k') { e.preventDefault(); openSearchModal(); }
        if (ctrl && !e.shiftKey && e.key === 'z') { e.preventDefault(); history.undo(); }
        if (ctrl &&  e.shiftKey && e.key === 'z') { e.preventDefault(); history.redo(); }
        if (ctrl && e.key === 's') {
            e.preventDefault();
            storage.save();
            utils.toast('success', '💾 Saved!');
        }
        if (e.key === 'Escape') {
            closeSearchModal();
            const fabMenu = document.getElementById('fab-menu');
            if (fabMenu && !fabMenu.classList.contains('hidden')) toggleFAB();
        }
    });

    // Klik di luar FAB = tutup menu
    document.addEventListener('click', (e) => {
        const fab    = document.querySelector('.fab');
        const fabMenu= document.getElementById('fab-menu');
        if (fab && fabMenu && !fab.contains(e.target) && !fabMenu.classList.contains('hidden')) {
            toggleFAB();
        }
    });

    // Simpan sebelum unload
    window.addEventListener('beforeunload', storage.save);

    // Init Google Drive (dipanggil ulang dari HTML setelah gapi ready)
    window.__tryInitGoogle = async () => {
        if (window.__gapiLoaded && typeof google !== 'undefined') {
            await GoogleDriveBackup.init();
        }
    };
    if (window.__gapiLoaded) window.__tryInitGoogle();

    // Welcome toast
    if (!hasData) {
        setTimeout(() => utils.toast('info', '👋 Selamat datang di Family Dashboard!'), 500);
    } else {
        setTimeout(() => utils.toast('success', `✅ Data dimuat — v${CONFIG.VERSION}`), 400);
    }

    console.log('✅ Family Dashboard ready!');
});
