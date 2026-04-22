let isRunning = false;
let detectionInterval = null;
let predictionHistory = [];
let stats = {
    total: 0,
    illicit: 0,
    licit: 0
};

// Chart instances
let trendChart = null;
let probabilityChart = null;

// Data for charts
let trendData = {
    labels: [],
    illicit: [],
    licit: []
};

let probabilityData = {
    labels: ['0-0.2', '0.2-0.4', '0.4-0.6', '0.6-0.8', '0.8-1.0'],
    data: [0, 0, 0, 0, 0]
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Initialize all counts to 0
    document.getElementById('total-count').textContent = '0';
    document.getElementById('illicit-count').textContent = '0';
    document.getElementById('licit-count').textContent = '0';
    document.getElementById('detection-rate').textContent = '0%';
    updateProgressCircle(0);
    updateFilterChips();
    
    initializeCharts();
    setupVisualizationButtons();
    setupChartTypeButtons();
    setupFilterChips();
    
    // Update stats every 5 seconds
    setInterval(loadStats, 5000);
});

// Initialize charts
function initializeCharts() {
    // Trend Chart
    const trendCtx = document.getElementById('trendChart').getContext('2d');
    trendChart = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: trendData.labels,
            datasets: [
                {
                    label: 'Illicit',
                    data: trendData.illicit,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Licit',
                    data: trendData.licit,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });

    // Probability Distribution Chart
    const probCtx = document.getElementById('probabilityChart').getContext('2d');
    probabilityChart = new Chart(probCtx, {
        type: 'doughnut',
        data: {
            labels: probabilityData.labels,
            datasets: [{
                label: 'Count',
                data: probabilityData.data,
                backgroundColor: [
                    'rgba(16, 185, 129, 0.6)',
                    'rgba(59, 130, 246, 0.6)',
                    'rgba(245, 158, 11, 0.6)',
                    'rgba(239, 68, 68, 0.6)',
                    'rgba(220, 38, 38, 0.6)'
                ],
                borderColor: [
                    '#10b981',
                    '#3b82f6',
                    '#f59e0b',
                    '#ef4444',
                    '#dc2626'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom'
                }
            },
            scales: undefined
        }
    });
}

// Load statistics from API
async function loadStats() {
    try {
        const response = await fetch('/api/stats');
        const data = await response.json();
        
        // Update displayed stats (use local stats if API not available)
        const total = stats.total || data.total_transactions || 0;
        const illicit = stats.illicit || data.illicit_count || 0;
        const licit = stats.licit || data.licit_count || 0;
        
        document.getElementById('total-count').textContent = total.toLocaleString();
        document.getElementById('illicit-count').textContent = illicit.toLocaleString();
        document.getElementById('licit-count').textContent = licit.toLocaleString();
        
        // Calculate detection rate
        const detectionRate = total > 0 ? ((illicit / total) * 100).toFixed(1) : 0;
        document.getElementById('detection-rate').textContent = detectionRate + '%';
        
        // Update progress circle
        updateProgressCircle(detectionRate);
        
        // Update filter chips
        updateFilterChips();
        
    } catch (error) {
        // Use local stats if API fails
        const total = stats.total || 0;
        const illicit = stats.illicit || 0;
        const licit = stats.licit || 0;
        
        document.getElementById('total-count').textContent = total.toLocaleString();
        document.getElementById('illicit-count').textContent = illicit.toLocaleString();
        document.getElementById('licit-count').textContent = licit.toLocaleString();
        
        const detectionRate = total > 0 ? ((illicit / total) * 100).toFixed(1) : 0;
        document.getElementById('detection-rate').textContent = detectionRate + '%';
        
        updateProgressCircle(detectionRate);
        updateFilterChips();
    }
}

// Update progress circle
function updateProgressCircle(rate) {
    const progressFill = document.querySelector('.progress-fill');
    if (progressFill) {
        const circumference = 2 * Math.PI * 25; // radius is 25
        const offset = circumference - (rate / 100) * circumference;
        progressFill.style.strokeDashoffset = offset;
    }
}

// Update filter chips counts
function updateFilterChips() {
    const allChip = document.querySelector('.chip[data-filter="all"] .chip-count');
    const illicitChip = document.querySelector('.chip[data-filter="illicit"] .chip-count');
    const licitChip = document.querySelector('.chip[data-filter="licit"] .chip-count');
    
    if (allChip) allChip.textContent = stats.total || 0;
    if (illicitChip) illicitChip.textContent = stats.illicit || 0;
    if (licitChip) licitChip.textContent = stats.licit || 0;
}

// Start detection
function startDetection() {
    if (isRunning) return;
    
    isRunning = true;
    document.getElementById('start-btn').style.display = 'none';
    document.getElementById('stop-btn').style.display = 'inline-block';
    
    // Start continuous detection
    detectionInterval = setInterval(() => {
        const types = ['illicit', 'licit', null];
        const randomType = types[Math.floor(Math.random() * types.length)];
        predictTransaction(randomType);
    }, 2000); // Every 2 seconds
    
    // Make first prediction immediately
    predictTransaction(null);
}

// Stop detection
function stopDetection() {
    if (!isRunning) return;
    
    isRunning = false;
    document.getElementById('start-btn').style.display = 'inline-block';
    document.getElementById('stop-btn').style.display = 'none';
    
    if (detectionInterval) {
        clearInterval(detectionInterval);
        detectionInterval = null;
    }
}

// Predict transaction
async function predictTransaction(classType) {
    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ class_type: classType })
        });
        
        const result = await response.json();
        
        if (result.error) {
            console.error('Error:', result.error);
            return;
        }
        
        // Add to history
        addPredictionToHistory(result);
        
        // Update stats
        if (result.verdict === 'ILLICIT') {
            stats.illicit++;
            playAlertSound();
        } else {
            stats.licit++;
        }
        stats.total++;
        
        // Update charts
        updateCharts(result);
        
        // Update displayed stats
        updateDisplayedStats();
        
        // Update filter chips
        updateFilterChips();
        
    } catch (error) {
        console.error('Error:', error);
    }
}

// Add prediction to history list
function addPredictionToHistory(result) {
    const predictionsList = document.getElementById('predictions-list');
    
    // Remove empty state if exists
    const emptyState = predictionsList.querySelector('.empty-state');
    if (emptyState) {
        emptyState.remove();
    }
    
    // Create prediction item
    const item = document.createElement('div');
    item.className = `prediction-item ${result.verdict === 'ILLICIT' ? 'illicit' : 'licit'} new`;
    
    const isIllicit = result.verdict === 'ILLICIT';
    const verdictClass = isIllicit ? 'illicit' : 'licit';
    
    item.innerHTML = `
        <div class="prediction-verdict ${verdictClass}">
            ${result.verdict}
        </div>
        <div class="prediction-details">
            <div class="detail-row">
                <span class="detail-label">TX ID:</span>
                <span class="detail-value">${result.txId || '-'}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Time Step:</span>
                <span class="detail-value">${result.time_step || '-'}</span>
            </div>
            <div class="detail-row">
                <span class="detail-label">Actual:</span>
                <span class="detail-value">${result.class_name || '-'}</span>
            </div>
        </div>
        <div class="prediction-metrics">
            <div class="metric-row">
                <span class="metric-label-small">Probability:</span>
                <span class="metric-value-small">${(result.illicit_probability * 100).toFixed(1)}%</span>
            </div>
            <div class="metric-row">
                <span class="metric-label-small">Hybrid Score:</span>
                <span class="metric-value-small">${result.hybrid_score.toFixed(3)}</span>
            </div>
            <div class="metric-row">
                <span class="metric-label-small">Error:</span>
                <span class="metric-value-small">${result.reconstruction_error.toFixed(5)}</span>
            </div>
        </div>
        <div class="prediction-time">
            ${result.timestamp || new Date().toLocaleTimeString()}
        </div>
    `;
    
    // Add to top of list
    predictionsList.insertBefore(item, predictionsList.firstChild);
    
    // Remove 'new' class after animation
    setTimeout(() => {
        item.classList.remove('new');
    }, 300);
    
    // Keep only last 100 predictions
    while (predictionsList.children.length > 100) {
        predictionsList.removeChild(predictionsList.lastChild);
    }
    
    // Add to history array
    predictionHistory.unshift(result);
    if (predictionHistory.length > 100) {
        predictionHistory.pop();
    }
}

// Update displayed stats immediately
function updateDisplayedStats() {
    document.getElementById('total-count').textContent = stats.total.toLocaleString();
    document.getElementById('illicit-count').textContent = stats.illicit.toLocaleString();
    document.getElementById('licit-count').textContent = stats.licit.toLocaleString();
    
    const detectionRate = stats.total > 0 ? ((stats.illicit / stats.total) * 100).toFixed(1) : 0;
    document.getElementById('detection-rate').textContent = detectionRate + '%';
    updateProgressCircle(detectionRate);
}

// Update charts
function updateCharts(result) {
    const isIllicit = result.verdict === 'ILLICIT';
    
    // Update trend chart
    const now = new Date().toLocaleTimeString();
    trendData.labels.push(now);
    trendData.illicit.push(isIllicit ? 1 : 0);
    trendData.licit.push(isIllicit ? 0 : 1);
    
    // Keep only last 50 data points
    if (trendData.labels.length > 50) {
        trendData.labels.shift();
        trendData.illicit.shift();
        trendData.licit.shift();
    }
    
    trendChart.update();
    
    // Update probability distribution
    const prob = result.illicit_probability;
    let binIndex = 0;
    if (prob >= 0.8) binIndex = 4;
    else if (prob >= 0.6) binIndex = 3;
    else if (prob >= 0.4) binIndex = 2;
    else if (prob >= 0.2) binIndex = 1;
    else binIndex = 0;
    
    probabilityData.data[binIndex]++;
    probabilityChart.update();
}

// Play alert sound for illicit detection
function playAlertSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800; // Higher pitch for alert
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.3);
    } catch (e) {
        // Fallback: visual alert if audio fails
        console.log('Audio alert:', e);
        // Flash the illicit count
        const illicitCount = document.getElementById('illicit-count');
        illicitCount.style.transform = 'scale(1.2)';
        illicitCount.style.transition = 'transform 0.2s';
        setTimeout(() => {
            illicitCount.style.transform = 'scale(1)';
        }, 200);
    }
}

// Setup visualization buttons
function setupVisualizationButtons() {
    const vizButtons = document.querySelectorAll('.viz-btn');
    vizButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remove active class from all buttons
            vizButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            this.classList.add('active');
            
            const view = this.getAttribute('data-view');
            // Handle different view modes if needed
            console.log('View changed to:', view);
        });
    });
}

// Setup chart type buttons
function setupChartTypeButtons() {
    // Trend chart type buttons
    const trendButtons = document.querySelectorAll('.chart-action-btn[data-chart="trend"]');
    trendButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const type = this.getAttribute('data-type');
            
            // Remove active class from all trend buttons
            trendButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            this.classList.add('active');
            
            // Update chart type
            if (trendChart) {
                if (type === 'area') {
                    // Area chart is just a line chart with fill
                    trendChart.config.type = 'line';
                    trendChart.data.datasets.forEach(dataset => {
                        dataset.fill = true;
                    });
                } else {
                    trendChart.config.type = type;
                    if (type === 'bar') {
                        trendChart.data.datasets.forEach(dataset => {
                            dataset.fill = false;
                        });
                    } else if (type === 'line') {
                        trendChart.data.datasets.forEach(dataset => {
                            dataset.fill = true;
                        });
                    }
                }
                trendChart.update('none');
            }
        });
    });
    
    // Probability chart type buttons
    const probButtons = document.querySelectorAll('.chart-action-btn[data-chart="probability"]');
    probButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const type = this.getAttribute('data-type');
            
            // Remove active class from all probability buttons
            probButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            this.classList.add('active');
            
            // Update chart type
            if (probabilityChart) {
                probabilityChart.config.type = type;
                
                // Adjust data format for different chart types
                if (type === 'doughnut' || type === 'pie') {
                    probabilityChart.data.datasets[0].backgroundColor = [
                        'rgba(16, 185, 129, 0.6)',
                        'rgba(59, 130, 246, 0.6)',
                        'rgba(245, 158, 11, 0.6)',
                        'rgba(239, 68, 68, 0.6)',
                        'rgba(220, 38, 38, 0.6)'
                    ];
                    probabilityChart.options.scales = undefined;
                } else if (type === 'radar') {
                    probabilityChart.data.datasets[0].backgroundColor = 'rgba(99, 102, 241, 0.2)';
                    probabilityChart.data.datasets[0].borderColor = '#6366f1';
                    probabilityChart.options.scales = {
                        r: {
                            beginAtZero: true,
                            ticks: {
                                stepSize: 1
                            }
                        }
                    };
                } else if (type === 'polarArea' || type === 'polar') {
                    probabilityChart.data.datasets[0].backgroundColor = [
                        'rgba(16, 185, 129, 0.6)',
                        'rgba(59, 130, 246, 0.6)',
                        'rgba(245, 158, 11, 0.6)',
                        'rgba(239, 68, 68, 0.6)',
                        'rgba(220, 38, 38, 0.6)'
                    ];
                    probabilityChart.options.scales = undefined;
                } else if (type === 'bar') {
                    probabilityChart.data.datasets[0].backgroundColor = [
                        'rgba(16, 185, 129, 0.6)',
                        'rgba(59, 130, 246, 0.6)',
                        'rgba(245, 158, 11, 0.6)',
                        'rgba(239, 68, 68, 0.6)',
                        'rgba(220, 38, 38, 0.6)'
                    ];
                    probabilityChart.options.scales = {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                stepSize: 1
                            }
                        }
                    };
                }
                
                probabilityChart.update('none');
            }
        });
    });
}

// Setup filter chips
function setupFilterChips() {
    const chips = document.querySelectorAll('.chip');
    chips.forEach(chip => {
        chip.addEventListener('click', function() {
            // Remove active class from all chips
            chips.forEach(c => c.classList.remove('active'));
            // Add active class to clicked chip
            this.classList.add('active');
            
            const filter = this.getAttribute('data-filter');
            filterPredictions(filter);
        });
    });
}

// Filter predictions based on selected chip
function filterPredictions(filter) {
    const predictionsList = document.getElementById('predictions-list');
    const items = predictionsList.querySelectorAll('.prediction-item');
    
    items.forEach(item => {
        if (filter === 'all') {
            item.style.display = 'grid';
        } else if (filter === 'illicit') {
            item.style.display = item.classList.contains('illicit') ? 'grid' : 'none';
        } else if (filter === 'licit') {
            item.style.display = item.classList.contains('licit') ? 'grid' : 'none';
        }
    });
}

// Clear history
function clearHistory() {
    if (confirm('Clear all prediction history?')) {
        const predictionsList = document.getElementById('predictions-list');
        predictionsList.innerHTML = '<div class="empty-state"><div class="empty-icon"><i class="fas fa-shield-virus"></i></div><h4>No Threats Detected</h4><p>Start the detection system to begin monitoring traffic for potential threats.</p></div>';
        predictionHistory = [];
        
        // Reset stats
        stats = {
            total: 0,
            illicit: 0,
            licit: 0
        };
        
        // Reset displayed counts
        document.getElementById('total-count').textContent = '0';
        document.getElementById('illicit-count').textContent = '0';
        document.getElementById('licit-count').textContent = '0';
        document.getElementById('detection-rate').textContent = '0%';
        updateProgressCircle(0);
        updateFilterChips();
        
        // Reset charts
        trendData = {
            labels: [],
            illicit: [],
            licit: []
        };
        probabilityData = {
            labels: ['0-0.2', '0.2-0.4', '0.4-0.6', '0.6-0.8', '0.8-1.0'],
            data: [0, 0, 0, 0, 0]
        };
        
        trendChart.update();
        probabilityChart.update();
    }
}

// Handle page visibility change (pause when tab is hidden)
document.addEventListener('visibilitychange', function() {
    if (document.hidden && isRunning) {
        // Optionally pause when tab is hidden
        // stopDetection();
    }
});
