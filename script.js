document.addEventListener('DOMContentLoaded', () => {
    // --- Constants & Config ---
    const MBG_PER_DAY_IDR = 1200000000000; // 1.2 Trillion
    const API_URL = 'https://open.er-api.com/v6/latest/USD';
    const CACHE_KEY = 'mbg_rates_cache';
    const HISTORY_KEY = 'mbg_calc_history';
    const CACHE_DURATION = 3600000; // 1 hour in ms

    // --- State ---
    let rates = {
        IDR: 16000, // Fallback
        USD: 1,
        EUR: 0.93,
        SGD: 1.35,
        JPY: 155
    };
    let history = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];

    // --- DOM Elements ---
    const amountInput = document.getElementById('amount');
    const currencySelect = document.getElementById('currency');
    const currencySymbol = document.getElementById('currency-symbol');
    const btnCalculate = document.getElementById('btn-calculate');
    const resultContainer = document.getElementById('result-container');
    const loadingCurrency = document.getElementById('loading-currency');
    const historyList = document.getElementById('history-list');
    const toast = document.getElementById('toast');

    // Result fields
    const resDays = document.getElementById('res-days');
    const resWeeks = document.getElementById('res-weeks');
    const resMonths = document.getElementById('res-months');
    const resHours = document.getElementById('res-hours');
    const resMinutes = document.getElementById('res-minutes');
    const resSeconds = document.getElementById('res-seconds');

    // --- Initialization ---
    init();

    async function init() {
        await updateExchangeRates();
        renderHistory();
        setupEventListeners();
    }

    // --- Core Functions ---

    async function updateExchangeRates() {
        loadingCurrency.classList.remove('hidden');
        
        // Check cache
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
        const now = Date.now();

        if (cached && (now - cached.timestamp < CACHE_DURATION)) {
            rates = cached.rates;
            loadingCurrency.classList.add('hidden');
            return;
        }

        try {
            const response = await fetch(API_URL);
            const data = await response.json();
            
            if (data && data.rates) {
                rates = data.rates;
                localStorage.setItem(CACHE_KEY, JSON.stringify({
                    rates: data.rates,
                    timestamp: now
                }));
            }
        } catch (error) {
            console.error('Failed to fetch rates, using fallback:', error);
            // Fallback is already in the 'rates' variable
        } finally {
            loadingCurrency.classList.add('hidden');
        }
    }

    function setupEventListeners() {
        // Format input while typing
        amountInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/[^0-9]/g, '');
            if (value === '') {
                e.target.value = '';
                return;
            }
            e.target.value = formatNumberID(parseInt(value));
        });

        // Change symbol when currency changes
        currencySelect.addEventListener('change', (e) => {
            const currency = e.target.value;
            const symbols = {
                IDR: 'Rp',
                USD: '$',
                EUR: '€',
                SGD: 'S$',
                JPY: '¥'
            };
            currencySymbol.textContent = symbols[currency] || '';
        });

        btnCalculate.addEventListener('click', calculate);

        document.getElementById('btn-copy').addEventListener('click', copyToClipboard);
        document.getElementById('btn-share').addEventListener('click', shareWhatsApp);
    }

    function calculate() {
        const rawValue = amountInput.value.replace(/\./g, '');
        const amount = parseFloat(rawValue);
        const currency = currencySelect.value;

        if (isNaN(amount) || amount <= 0) {
            showToast('Masukkan jumlah uang yang valid!');
            return;
        }

        // Convert to IDR
        // We have rates relative to USD.
        // amount_in_idr = (amount / rate_of_selected_currency) * rate_of_idr
        const amountInUSD = amount / rates[currency];
        const amountInIDR = amountInUSD * rates['IDR'];

        const days = amountInIDR / MBG_PER_DAY_IDR;

        displayResults(days);
        addToHistory(amount, currency, days);
        
        // Smooth scroll to results
        resultContainer.classList.remove('hidden');
        resultContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function displayResults(days) {
        // Calculations
        const weeks = days / 7;
        const months = days / 30.44; // Average month length
        const hours = days * 24;
        const minutes = hours * 60;
        const seconds = minutes * 60;

        // Formatting
        resDays.textContent = formatDecimal(days);
        resWeeks.textContent = formatDecimal(weeks);
        resMonths.textContent = formatDecimal(months);
        resHours.textContent = formatNumberID(Math.round(hours));
        resMinutes.textContent = formatNumberID(Math.round(minutes));
        resSeconds.textContent = formatNumberID(Math.round(seconds));
    }

    function addToHistory(amount, currency, days) {
        const entry = {
            id: Date.now(),
            amount,
            currency,
            days,
            date: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
        };

        history.unshift(entry);
        history = history.slice(0, 5); // Keep last 5
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        if (history.length === 0) {
            historyList.innerHTML = '<p class="empty-state">Belum ada riwayat perhitungan.</p>';
            return;
        }

        historyList.innerHTML = history.map(item => `
            <div class="history-item">
                <div class="history-info">
                    <div class="hist-amount">${getSymbol(item.currency)}${formatNumberID(item.amount)}</div>
                    <div class="hist-date">Pukul ${item.date}</div>
                </div>
                <div class="history-value">${formatDecimal(item.days)} Hari</div>
            </div>
        `).join('');
    }

    // --- Helpers ---

    function formatNumberID(num) {
        return new Intl.NumberFormat('id-ID').format(num);
    }

    function formatDecimal(num) {
        if (num >= 100) return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(num);
        return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(num);
    }

    function getSymbol(curr) {
        const symbols = { IDR: 'Rp', USD: '$', EUR: '€', SGD: 'S$', JPY: '¥' };
        return symbols[curr] || '';
    }

    function showToast(message) {
        toast.textContent = message;
        toast.classList.remove('hidden');
        
        // Restart animation
        toast.style.animation = 'none';
        toast.offsetHeight; // trigger reflow
        toast.style.animation = null;

        setTimeout(() => {
            toast.classList.add('hidden');
        }, 2000);
    }

    function copyToClipboard() {
        const text = `Hasil Kalkulator MBG:\n${resDays.textContent} Hari MBG\n(${resWeeks.textContent} Minggu / ${resMonths.textContent} Bulan)\n\nDihitung via: https://kalkulator-mbg-hazel.vercel.app/`;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Hasil disalin!');
        });
    }

    function shareWhatsApp() {
        const text = encodeURIComponent(`Halo! Saya baru saja menghitung di Kalkulator MBG.\n\nJumlah: ${currencySymbol.textContent}${amountInput.value}\nHasil: *${resDays.textContent} Hari MBG*\n\nCoba hitung punyamu juga di: https://kalkulator-mbg-hazel.vercel.app/`);
        window.open(`https://wa.me/?text=${text}`, '_blank');
    }
});
