// UI Elements
const p0Input = document.getElementById('p0');
const kInput = document.getElementById('k');
const tInput = document.getElementById('t');
const hInput = document.getElementById('h');

const kVal = document.getElementById('k-val');
const tVal = document.getElementById('t-val');
const hVal = document.getElementById('h-val');

const runBtn = document.getElementById('run-btn');

const mainTbody = document.querySelector('#resultsTable tbody');
const eulerTbody = document.querySelector('#eulerTable tbody');
const interpTbody = document.querySelector('#interpTable tbody');
const obsList = document.getElementById('observation-list');

// Charts instances
let growthChart = null;
let errorChart = null;

// Update Slider values visually
kInput.addEventListener('input', (e) => kVal.innerText = e.target.value);
tInput.addEventListener('input', (e) => tVal.innerText = e.target.value);
hInput.addEventListener('input', (e) => hVal.innerText = e.target.value);

// Mathematical Engine

// 1. Exact Solution: P(t) = P0 * e^(kt)
function exactSolution(P0, k, t) {
    return P0 * Math.exp(k * t);
}

// 2. Numerical Solution: Euler's Method
function eulerMethod(P0, k, t_max, h) {
    let t_vals = [];
    let P_vals = [];
    let steps_log = []; // For detailed table
    
    // Start at t=0
    let current_t = 0;
    let current_P = P0;
    let step_n = 0;
    
    while (current_t <= t_max + 0.0001) {
        t_vals.push(current_t);
        P_vals.push(current_P);
        
        let f_eval = k * current_P;
        let next_P = current_P + h * f_eval;
        
        steps_log.push({
            n: step_n,
            y_n: current_P,
            substitution: `${current_P.toFixed(2)} + (${h}) * (${k}) * (${current_P.toFixed(2)})`,
            next_y: next_P
        });
        
        current_P = next_P;
        current_t += h;
        step_n++;
    }
    
    return { t_vals, P_vals, steps_log };
}

// 3. Lagrange Interpolation
function lagrangeInterpolate(x_points, y_points, x) {
    let total_sum = 0;
    let n = x_points.length;
    
    for (let i = 0; i < n; i++) {
        let xi = x_points[i];
        let yi = y_points[i];
        
        let product = yi;
        for (let j = 0; j < n; j++) {
            if (i !== j) {
                let xj = x_points[j];
                product = product * ((x - xj) / (xi - xj));
            }
        }
        total_sum += product;
    }
    return total_sum;
}

// Core Simulation Function
function runSimulation() {
    // Parse Inputs
    const P0 = parseFloat(p0Input.value);
    const k = parseFloat(kInput.value);
    const t_max = parseFloat(tInput.value);
    const h = parseFloat(hInput.value);
    
    // Run Euler
    const { t_vals: t_euler, P_vals: P_euler, steps_log } = eulerMethod(P0, k, t_max, h);
    
    // Arrays for data
    let P_exact_at_euler = [];
    let P_actual_simulated = []; // Actual data with noise
    let absolute_errors = [];
    let percentage_errors = [];
    
    for (let i = 0; i < t_euler.length; i++) {
        let exact = exactSolution(P0, k, t_euler[i]);
        P_exact_at_euler.push(exact);
        
        // Simulate actual real-world epidemic data by adding +/- 2% noise to exact
        let noise = exact * (Math.random() * 0.04 - 0.02);
        P_actual_simulated.push(i === 0 ? P0 : exact + noise);
        
        let abs_err = Math.abs(exact - P_euler[i]);
        let pct_err = (abs_err / exact) * 100;
        
        absolute_errors.push(abs_err);
        percentage_errors.push(pct_err);
    }
    
    // Prepare Smooth Exact Line for Chart
    let t_smooth = [];
    let P_smooth = [];
    for(let i=0; i<=t_max; i+= (t_max/100)) {
        t_smooth.push(i);
        P_smooth.push(exactSolution(P0, k, i));
    }

    // --- Interpolation Section ---
    // Pick nodes (every other point or specifically spaced)
    let sample_indices = [];
    let num_samples = 4;
    let step = Math.floor((t_euler.length - 1) / (num_samples - 1));
    for(let i=0; i<num_samples; i++){
        sample_indices.push(i * step);
    }
                          
    let t_samples = sample_indices.map(idx => t_euler[idx]);
    let P_samples = sample_indices.map(idx => P_actual_simulated[idx]); // Interpolate based on "actual" data
    
    let interp_results = [];
    for (let i = 0; i < t_euler.length; i++) {
        // Find missing values that aren't in our samples
        if(!sample_indices.includes(i)) {
            let estimate = lagrangeInterpolate(t_samples, P_samples, t_euler[i]);
            interp_results.push({
                t: t_euler[i],
                estimate: estimate
            });
        }
    }

    // Render Outputs
    renderMainTable(t_euler, P_actual_simulated, P_exact_at_euler, P_euler);
    renderEulerTable(steps_log);
    renderInterpTable(t_samples, P_samples, interp_results);
    generateObservations(k, h, t_max, percentage_errors);
    
    renderGrowthChart(t_smooth, P_smooth, t_euler, P_euler, P_actual_simulated);
    renderErrorChart(t_euler, percentage_errors);
}

// ---------------- RENDER FUNCTIONS ----------------

function renderMainTable(t, actual, exact, euler) {
    mainTbody.innerHTML = '';
    for(let i=0; i<t.length; i++) {
        let tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${t[i].toFixed(2)}</td>
            <td>${actual[i].toFixed(2)}</td>
            <td>${exact[i].toFixed(2)}</td>
            <td>${euler[i].toFixed(2)}</td>
        `;
        mainTbody.appendChild(tr);
    }
}

function renderEulerTable(steps_log) {
    eulerTbody.innerHTML = '';
    // Show only first 10 and last 2 to prevent huge tables if h is small
    let display_logs = steps_log;
    if(steps_log.length > 15) {
        display_logs = [...steps_log.slice(0, 10), ...steps_log.slice(-2)];
    }

    display_logs.forEach((log, index) => {
        if(steps_log.length > 15 && index === 10) {
            let tr = document.createElement('tr');
            tr.innerHTML = `<td colspan="4" style="text-align:center;">... (rows hidden for brevity) ...</td>`;
            eulerTbody.appendChild(tr);
        }
        let tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${log.n}</td>
            <td>${log.y_n.toFixed(4)}</td>
            <td>${log.substitution}</td>
            <td>${log.next_y.toFixed(4)}</td>
        `;
        eulerTbody.appendChild(tr);
    });
}

function renderInterpTable(t_samples, P_samples, interp_results) {
    interpTbody.innerHTML = '';
    
    // Add known nodes
    for(let i=0; i<t_samples.length; i++){
        let tr = document.createElement('tr');
        tr.style.backgroundColor = '#e8f4f8';
        tr.innerHTML = `
            <td><strong>${t_samples[i].toFixed(2)}</strong></td>
            <td><strong>${P_samples[i].toFixed(2)} (Known)</strong></td>
            <td>-</td>
        `;
        interpTbody.appendChild(tr);
    }

    // Add 3 interpolated results
    for(let i=0; i<Math.min(3, interp_results.length); i++){
        let tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${interp_results[i].t.toFixed(2)} (Missing)</td>
            <td>?</td>
            <td style="color:#8b0000; font-weight:bold;">${interp_results[i].estimate.toFixed(2)}</td>
        `;
        interpTbody.appendChild(tr);
    }
}

function generateObservations(k, h, t, errors) {
    obsList.innerHTML = '';
    let max_err = Math.max(...errors.filter(e => !isNaN(e) && isFinite(e)));
    let final_err = errors[errors.length-1];

    let obs = [];

    // Observe step size impact
    if (h >= 2) {
        obs.push(`<strong>High Step Size Impact:</strong> With \(h = ${h}\), Euler's Method struggles to follow the exponential curve precisely, resulting in high truncation error.`);
    } else if (h <= 0.5) {
        obs.push(`<strong>Low Step Size Accuracy:</strong> With a small \(h = ${h}\), Euler's approximation closely hugs the exact analytical solution.`);
    }

    // Observe growth rate
    if (k > 0.3) {
        obs.push(`<strong>Aggressive Epidemic Growth:</strong> A high growth rate (\(k = ${k}\)) causes an explosive exponential spread, highlighting the rapid nature of the modeled virus.`);
    } else {
        obs.push(`<strong>Moderate Epidemic Growth:</strong> The constant \(k = ${k}\) dictates a steady, predictable exponential spread.`);
    }

    // Error observation
    obs.push(`<strong>Error Accumulation:</strong> Over time, the numerical error accumulates. The final percentage error at Day ${t} is <strong>${final_err.toFixed(2)}%</strong> (Max: ${max_err.toFixed(2)}%).`);

    obs.forEach(text => {
        let li = document.createElement('li');
        li.innerHTML = text;
        obsList.appendChild(li);
    });

    // Re-trigger MathJax to format new observations
    if(window.MathJax) {
        MathJax.typesetPromise();
    }
}

function renderGrowthChart(t_smooth, P_smooth, t_euler, P_euler, P_actual) {
    const ctx = document.getElementById('growthChart').getContext('2d');
    if (growthChart) growthChart.destroy();
    
    growthChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: t_smooth.map(val => val.toFixed(1)),
            datasets: [
                {
                    label: 'Actual Data (Simulated)',
                    data: t_euler.map((time, i) => ({x: time, y: P_actual[i]})),
                    borderColor: '#2c3e50',
                    backgroundColor: '#2c3e50',
                    borderWidth: 0,
                    pointRadius: 5,
                    type: 'scatter'
                },
                {
                    label: 'Exact Analytical P(t)',
                    data: P_smooth,
                    borderColor: '#1b3a57', // Dark Blue
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.4
                },
                {
                    label: "Euler's Approx",
                    data: t_euler.map((time, i) => ({x: time, y: P_euler[i]})),
                    borderColor: '#8b0000', // Dark Red
                    backgroundColor: '#8b0000',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 4,
                    type: 'scatter'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    type: 'linear',
                    title: { display: true, text: 'Days (t)', font: {weight: 'bold'} }
                },
                y: {
                    title: { display: true, text: 'Infected Population', font: {weight: 'bold'} }
                }
            }
        }
    });
}

function renderErrorChart(t_euler, errors) {
    const ctx = document.getElementById('errorChart').getContext('2d');
    if (errorChart) errorChart.destroy();
    
    errorChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: t_euler.map(v => v.toFixed(1)),
            datasets: [
                {
                    label: 'Percentage Error (%) over Time',
                    data: errors,
                    borderColor: '#8b0000', // Dark Red
                    backgroundColor: 'rgba(139, 0, 0, 0.1)',
                    borderWidth: 2,
                    pointRadius: 3,
                    fill: true,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    title: { display: true, text: 'Days (t)', font: {weight: 'bold'} }
                },
                y: {
                    title: { display: true, text: 'Percentage Error (%)', font: {weight: 'bold'} },
                    beginAtZero: true
                }
            }
        }
    });
}

// Bind Button
runBtn.addEventListener('click', runSimulation);

// Run initially
runSimulation();
