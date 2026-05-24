/* ========================================
   CalorieFlow — Application Logic
   ======================================== */

(function () {
    'use strict';

    // ---- Constants ----
    const STORAGE_KEYS = {
        ENTRIES: 'calorieflow_entries',
        SETTINGS: 'calorieflow_settings',
    };

    const DEFAULT_SETTINGS = {
        calorieGoal: 2000,
        proteinGoal: 150,
        carbsGoal: 250,
        fatGoal: 65,
    };

    const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];
    const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // ---- State ----
    let currentDate = new Date();
    let settings = loadSettings();
    let editingEntryId = null;

    // ---- Helpers ----
    function dateKey(date) {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function formatDateDisplay(date) {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (dateKey(date) === dateKey(today)) return 'Today';
        if (dateKey(date) === dateKey(yesterday)) return 'Yesterday';
        if (dateKey(date) === dateKey(tomorrow)) return 'Tomorrow';

        return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    // ---- Storage ----
    function loadSettings() {
        try {
            const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : { ...DEFAULT_SETTINGS };
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    }

    function loadAllEntries() {
        try {
            const stored = localStorage.getItem(STORAGE_KEYS.ENTRIES);
            return stored ? JSON.parse(stored) : {};
        } catch {
            return {};
        }
    }

    function saveAllEntries(entries) {
        localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
    }

    function getEntriesForDate(date) {
        const all = loadAllEntries();
        return all[dateKey(date)] || [];
    }

    function addEntry(entry) {
        const all = loadAllEntries();
        const key = dateKey(currentDate);
        if (!all[key]) all[key] = [];
        all[key].push(entry);
        saveAllEntries(all);
    }

    function deleteEntry(entryId) {
        const all = loadAllEntries();
        const key = dateKey(currentDate);
        if (all[key]) {
            all[key] = all[key].filter(e => e.id !== entryId);
            if (all[key].length === 0) delete all[key];
            saveAllEntries(all);
        }
    }

    function clearEntriesForDate(date) {
        const all = loadAllEntries();
        delete all[dateKey(date)];
        saveAllEntries(all);
    }

    function clearAllEntries() {
        localStorage.removeItem(STORAGE_KEYS.ENTRIES);
    }

    // ---- Computation ----
    function computeTotals(entries) {
        return entries.reduce((acc, e) => {
            acc.calories += e.calories || 0;
            acc.protein += e.protein || 0;
            acc.carbs += e.carbs || 0;
            acc.fat += e.fat || 0;
            return acc;
        }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
    }

    // ---- DOM References ----
    const dom = {
        progressRingFill: document.getElementById('progress-ring-fill'),
        caloriesConsumed: document.getElementById('calories-consumed'),
        caloriesRemaining: document.getElementById('calories-remaining'),
        proteinValue: document.getElementById('protein-value'),
        carbsValue: document.getElementById('carbs-value'),
        fatValue: document.getElementById('fat-value'),
        proteinBar: document.getElementById('protein-bar'),
        carbsBar: document.getElementById('carbs-bar'),
        fatBar: document.getElementById('fat-bar'),
        dateDisplay: document.getElementById('date-display'),
        prevDay: document.getElementById('prev-day'),
        nextDay: document.getElementById('next-day'),
        addFoodBtn: document.getElementById('add-food-btn'),
        addFoodModal: document.getElementById('add-food-modal'),
        addFoodForm: document.getElementById('add-food-form'),
        modalClose: document.getElementById('modal-close'),
        settingsBtn: document.getElementById('settings-btn'),
        settingsModal: document.getElementById('settings-modal'),
        settingsForm: document.getElementById('settings-form'),
        settingsModalClose: document.getElementById('settings-modal-close'),
        calorieGoalInput: document.getElementById('calorie-goal'),
        proteinGoalInput: document.getElementById('protein-goal'),
        carbsGoalInput: document.getElementById('carbs-goal'),
        fatGoalInput: document.getElementById('fat-goal'),
        clearTodayBtn: document.getElementById('clear-today-btn'),
        clearAllBtn: document.getElementById('clear-all-btn'),
        weeklyChart: document.getElementById('weekly-chart'),
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message'),
        foodName: document.getElementById('food-name'),
        foodCalories: document.getElementById('food-calories'),
        foodMeal: document.getElementById('food-meal'),
        foodProtein: document.getElementById('food-protein'),
        foodCarbs: document.getElementById('food-carbs'),
        foodFat: document.getElementById('food-fat'),
        foodServing: document.getElementById('food-serving'),
        modalTitle: document.getElementById('modal-title'),
        saveFoodBtn: document.getElementById('save-food-btn'),
    };

    // Meal item containers
    const mealContainers = {};
    const mealCalLabels = {};
    MEALS.forEach(meal => {
        mealContainers[meal] = document.getElementById(`${meal}-items`);
        mealCalLabels[meal] = document.getElementById(`${meal}-cals`);
    });

    // ---- UI Updates ----
    function updateProgressRing(consumed) {
        const goal = settings.calorieGoal;
        const circumference = 2 * Math.PI * 88; // r=88
        const ratio = Math.min(consumed / goal, 1);
        const offset = circumference - (ratio * circumference);
        dom.progressRingFill.style.strokeDasharray = circumference;
        dom.progressRingFill.style.strokeDashoffset = offset;
    }

    function animateNumber(element, target, duration) {
        const start = parseInt(element.textContent) || 0;
        if (start === target) return;
        const startTime = performance.now();
        const diff = target - start;

        function step(timestamp) {
            const elapsed = timestamp - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            element.textContent = Math.round(start + diff * eased);
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        }
        requestAnimationFrame(step);
    }

    function updateDashboard() {
        const entries = getEntriesForDate(currentDate);
        const totals = computeTotals(entries);
        const remaining = settings.calorieGoal - totals.calories;

        // Animate calorie number
        animateNumber(dom.caloriesConsumed, totals.calories, 600);

        // Remaining text
        if (remaining >= 0) {
            dom.caloriesRemaining.textContent = `${remaining} remaining`;
            dom.caloriesRemaining.classList.remove('over-goal');
            dom.caloriesConsumed.classList.remove('over-goal');
        } else {
            dom.caloriesRemaining.textContent = `${Math.abs(remaining)} over goal`;
            dom.caloriesRemaining.classList.add('over-goal');
            dom.caloriesConsumed.classList.add('over-goal');
        }

        // Progress ring
        updateProgressRing(totals.calories);

        // Macros
        dom.proteinValue.textContent = `${Math.round(totals.protein)}g`;
        dom.carbsValue.textContent = `${Math.round(totals.carbs)}g`;
        dom.fatValue.textContent = `${Math.round(totals.fat)}g`;

        const proteinPct = settings.proteinGoal > 0 ? Math.min((totals.protein / settings.proteinGoal) * 100, 100) : 0;
        const carbsPct = settings.carbsGoal > 0 ? Math.min((totals.carbs / settings.carbsGoal) * 100, 100) : 0;
        const fatPct = settings.fatGoal > 0 ? Math.min((totals.fat / settings.fatGoal) * 100, 100) : 0;

        dom.proteinBar.style.width = `${proteinPct}%`;
        dom.carbsBar.style.width = `${carbsPct}%`;
        dom.fatBar.style.width = `${fatPct}%`;

        // Date display
        dom.dateDisplay.textContent = formatDateDisplay(currentDate);

        // Render meal items
        renderMeals(entries);

        // Weekly chart
        renderWeeklyChart();
    }

    function renderMeals(entries) {
        MEALS.forEach(meal => {
            const container = mealContainers[meal];
            const mealEntries = entries.filter(e => e.meal === meal);
            const mealTotal = mealEntries.reduce((s, e) => s + (e.calories || 0), 0);
            mealCalLabels[meal].textContent = `${mealTotal} cal`;

            if (mealEntries.length === 0) {
                container.innerHTML = '<div class="empty-state">No entries yet</div>';
                return;
            }

            container.innerHTML = mealEntries.map(entry => `
                <div class="meal-item" data-id="${entry.id}">
                    <div class="meal-item-info">
                        <span class="meal-item-name">${escapeHtml(entry.name)}</span>
                        <div class="meal-item-details">
                            ${entry.serving ? `<span>${escapeHtml(entry.serving)}</span>` : ''}
                            ${entry.protein ? `<span><span class="macro-dot protein"></span>${entry.protein}g P</span>` : ''}
                            ${entry.carbs ? `<span><span class="macro-dot carbs"></span>${entry.carbs}g C</span>` : ''}
                            ${entry.fat ? `<span><span class="macro-dot fat"></span>${entry.fat}g F</span>` : ''}
                        </div>
                    </div>
                    <div class="meal-item-right">
                        <span class="meal-item-cals">${entry.calories} cal</span>
                        <button class="meal-item-delete" data-entry-id="${entry.id}" aria-label="Delete ${escapeHtml(entry.name)}">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                </div>
            `).join('');
        });
    }

    function renderWeeklyChart() {
        const today = new Date();
        const dayOfWeek = today.getDay();
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - dayOfWeek);

        const allEntries = loadAllEntries();
        let maxCal = settings.calorieGoal;

        const weekData = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(weekStart);
            d.setDate(weekStart.getDate() + i);
            const key = dateKey(d);
            const entries = allEntries[key] || [];
            const total = computeTotals(entries).calories;
            if (total > maxCal) maxCal = total;
            weekData.push({
                day: DAY_NAMES[d.getDay()],
                total,
                isToday: dateKey(d) === dateKey(today),
                hasData: entries.length > 0,
            });
        }

        dom.weeklyChart.innerHTML = weekData.map(d => {
            const heightPct = maxCal > 0 ? (d.total / maxCal) * 100 : 0;
            return `
                <div class="weekly-bar-wrapper">
                    <div class="weekly-bar-container">
                        <div class="weekly-bar ${d.isToday ? 'today' : ''} ${d.hasData ? 'has-data' : ''}" style="height: ${Math.max(heightPct, 3)}%">
                            <div class="weekly-bar-tooltip">${d.total} cal</div>
                        </div>
                    </div>
                    <span class="weekly-bar-label ${d.isToday ? 'today-label' : ''}">${d.day}</span>
                </div>
            `;
        }).join('');
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    // ---- Toast ----
    let toastTimeout;
    function showToast(message) {
        clearTimeout(toastTimeout);
        dom.toastMessage.textContent = message;
        dom.toast.classList.add('show');
        toastTimeout = setTimeout(() => {
            dom.toast.classList.remove('show');
        }, 2500);
    }

    // ---- Modals ----
    function openModal(modalEl) {
        modalEl.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal(modalEl) {
        modalEl.classList.remove('active');
        document.body.style.overflow = '';
    }

    function openAddFoodModal() {
        editingEntryId = null;
        dom.addFoodForm.reset();
        dom.modalTitle.textContent = 'Log Food';

        // Auto-select meal based on time of day
        const hour = new Date().getHours();
        if (hour < 10) dom.foodMeal.value = 'breakfast';
        else if (hour < 14) dom.foodMeal.value = 'lunch';
        else if (hour < 17) dom.foodMeal.value = 'snacks';
        else dom.foodMeal.value = 'dinner';

        openModal(dom.addFoodModal);
        setTimeout(() => dom.foodName.focus(), 300);
    }

    function openSettingsModal() {
        dom.calorieGoalInput.value = settings.calorieGoal;
        dom.proteinGoalInput.value = settings.proteinGoal;
        dom.carbsGoalInput.value = settings.carbsGoal;
        dom.fatGoalInput.value = settings.fatGoal;
        openModal(dom.settingsModal);
    }

    // ---- Event Handlers ----

    // Date navigation
    dom.prevDay.addEventListener('click', () => {
        currentDate.setDate(currentDate.getDate() - 1);
        updateDashboard();
    });

    dom.nextDay.addEventListener('click', () => {
        currentDate.setDate(currentDate.getDate() + 1);
        updateDashboard();
    });

    dom.dateDisplay.addEventListener('click', () => {
        currentDate = new Date();
        updateDashboard();
    });

    // Add food
    dom.addFoodBtn.addEventListener('click', openAddFoodModal);
    dom.modalClose.addEventListener('click', () => closeModal(dom.addFoodModal));
    dom.addFoodModal.addEventListener('click', (e) => {
        if (e.target === dom.addFoodModal) closeModal(dom.addFoodModal);
    });

    dom.addFoodForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const name = dom.foodName.value.trim();
        const calories = parseInt(dom.foodCalories.value) || 0;
        const meal = dom.foodMeal.value;
        const protein = parseFloat(dom.foodProtein.value) || 0;
        const carbs = parseFloat(dom.foodCarbs.value) || 0;
        const fat = parseFloat(dom.foodFat.value) || 0;
        const serving = dom.foodServing.value.trim();

        if (!name || calories <= 0) {
            showToast('Please enter a food name and calories');
            return;
        }

        const entry = {
            id: generateId(),
            name,
            calories,
            meal,
            protein,
            carbs,
            fat,
            serving,
            timestamp: new Date().toISOString(),
        };

        addEntry(entry);
        closeModal(dom.addFoodModal);
        dom.addFoodForm.reset();
        updateDashboard();
        showToast(`Added "${name}" — ${calories} cal`);
    });

    // Delete entries
    document.getElementById('meals-section').addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.meal-item-delete');
        if (!deleteBtn) return;

        const entryId = deleteBtn.dataset.entryId;
        const item = deleteBtn.closest('.meal-item');

        // Animate out
        item.style.opacity = '0';
        item.style.transform = 'translateX(20px)';
        item.style.transition = 'all 0.25s ease';

        setTimeout(() => {
            deleteEntry(entryId);
            updateDashboard();
            showToast('Entry deleted');
        }, 250);
    });

    // Settings
    dom.settingsBtn.addEventListener('click', openSettingsModal);
    dom.settingsModalClose.addEventListener('click', () => closeModal(dom.settingsModal));
    dom.settingsModal.addEventListener('click', (e) => {
        if (e.target === dom.settingsModal) closeModal(dom.settingsModal);
    });

    dom.settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        settings.calorieGoal = parseInt(dom.calorieGoalInput.value) || DEFAULT_SETTINGS.calorieGoal;
        settings.proteinGoal = parseInt(dom.proteinGoalInput.value) || DEFAULT_SETTINGS.proteinGoal;
        settings.carbsGoal = parseInt(dom.carbsGoalInput.value) || DEFAULT_SETTINGS.carbsGoal;
        settings.fatGoal = parseInt(dom.fatGoalInput.value) || DEFAULT_SETTINGS.fatGoal;
        saveSettings();
        closeModal(dom.settingsModal);
        updateDashboard();
        showToast('Settings saved');
    });

    dom.clearTodayBtn.addEventListener('click', () => {
        if (confirm('Clear all entries for today?')) {
            clearEntriesForDate(currentDate);
            updateDashboard();
            showToast("Today's entries cleared");
        }
    });

    dom.clearAllBtn.addEventListener('click', () => {
        if (confirm('This will delete ALL your data. Are you sure?')) {
            clearAllEntries();
            updateDashboard();
            showToast('All data cleared');
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal(dom.addFoodModal);
            closeModal(dom.settingsModal);
        }
        // Ctrl/Cmd + N to add food
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            openAddFoodModal();
        }
    });

    // ---- Initialize ----
    function init() {
        currentDate = new Date();
        updateDashboard();
    }

    init();
})();
