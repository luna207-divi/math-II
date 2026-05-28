import streamlit as st
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from scipy.interpolate import lagrange
import warnings

# Ignore rank warnings from scipy lagrange
warnings.simplefilter('ignore', np.RankWarning)

# --- PAGE CONFIG ---
st.set_page_config(page_title="Epidemic Spread Predictor", layout="wide")

# --- CUSTOM CSS FOR FLOWING BACKGROUND & THEME ---
st.markdown("""
<style>
/* Flowing Background */
.stApp {
    background: linear-gradient(-45deg, #ff9a9e, #fecfef, #a1c4fd, #c2e9fb, #fbc2eb, #a6c1ee);
    background-size: 400% 400%;
    animation: gradientBG 15s ease infinite;
}
@keyframes gradientBG {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
}

/* Make main content containers slightly transparent to show background */
.main .block-container {
    background-color: rgba(255, 255, 255, 0.85);
    border-radius: 15px;
    padding: 2rem;
    box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
    backdrop-filter: blur(4px);
    border: 1px solid rgba(255, 255, 255, 0.18);
    margin-top: 2rem;
}

/* Header Styling */
h1, h2, h3 {
    color: #2c3e50;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    text-shadow: 1px 1px 2px rgba(255,255,255,0.8);
}

/* Metric styling */
div[data-testid="stMetricValue"] {
    color: #e74c3c;
}
</style>
""", unsafe_allow_html=True)

st.title("🦠 Epidemic Spread Simulator")
st.markdown("### Powered by Applied Mathematics-II Concepts")

# --- SIDEBAR INPUTS ---
st.sidebar.header("⚙️ Simulation Parameters")
P0 = st.sidebar.number_input("Initial Infected Population (P₀)", min_value=1, value=100, step=10)
k = st.sidebar.slider("Growth Rate Constant (k)", min_value=0.01, max_value=0.50, value=0.15, step=0.01)
t_max = st.sidebar.slider("Number of Days (t)", min_value=5, max_value=100, value=30, step=1)
h = st.sidebar.slider("Step Size for Numerical Method (h)", min_value=0.1, max_value=5.0, value=1.0, step=0.1)

# --- MATH ENGINE ---

# 1. Analytical Solution (Exact)
# dP/dt = kP  =>  P(t) = P0 * e^(kt)
def exact_solution(t_array):
    return P0 * np.exp(k * t_array)

# 2. Numerical Solution (Euler's Method)
# y_{n+1} = y_n + h * f(t_n, y_n)
def euler_method():
    t_vals = np.arange(0, t_max + h, h)
    P_vals = np.zeros(len(t_vals))
    P_vals[0] = P0
    for i in range(1, len(t_vals)):
        P_vals[i] = P_vals[i-1] + h * (k * P_vals[i-1])
    return t_vals, P_vals

# 3. Interpolation (Lagrange)
# Sample data points to simulate missing data, then interpolate
def interpolate_data(t_exact, P_exact):
    # Take 5 roughly evenly spaced sample points
    indices = np.linspace(0, len(t_exact) - 1, 5).astype(int)
    t_sample = t_exact[indices]
    P_sample = P_exact[indices]
    
    # Lagrange polynomial
    poly = lagrange(t_sample, P_sample)
    P_interp = poly(t_exact)
    return t_sample, P_sample, P_interp

# Run computations
t_euler, P_euler = euler_method()

# To compare apples to apples, get exact solution at Euler time steps
P_exact_at_euler = exact_solution(t_euler)

# Continuous exact solution for smooth plotting
t_smooth = np.linspace(0, t_max, 200)
P_smooth_exact = exact_solution(t_smooth)

# Run interpolation
t_sample, P_sample, P_interp = interpolate_data(t_euler, P_exact_at_euler)

# Error Analysis
absolute_error = np.abs(P_exact_at_euler - P_euler)
relative_error = absolute_error / P_exact_at_euler
percentage_error = relative_error * 100

# Compile DataFrame
df_results = pd.DataFrame({
    'Day (t)': np.round(t_euler, 2),
    'Exact Solution P(t)': np.round(P_exact_at_euler, 2),
    "Euler's Approx y(t)": np.round(P_euler, 2),
    'Absolute Error': np.round(absolute_error, 2),
    '% Error': np.round(percentage_error, 2)
})

# --- UI DISPLAY ---

# --- UI DISPLAY ---

chart_col1, chart_col2 = st.columns(2)

# Chart 1: Epidemic Growth Curve
with chart_col1:
    st.subheader("📈 1. Epidemic Growth Curve")
    # Plot Exact vs Euler
    fig1, ax1 = plt.subplots(figsize=(6, 4))
    fig1.patch.set_alpha(0) # Transparent background
    ax1.set_facecolor('rgba(255, 255, 255, 0.5)')
    ax1.plot(t_smooth, P_smooth_exact, label='Analytical Solution $P(t) = P_0e^{kt}$', color='#2980b9', linewidth=2)
    ax1.plot(t_euler, P_euler, label="Euler's Approx", color='#c0392b', linestyle='--', marker='o', markersize=4)
    ax1.set_xlabel("Days (t)", fontweight='bold')
    ax1.set_ylabel("Infected Population", fontweight='bold')
    ax1.set_title("Exact Solution vs Euler Approximation", fontweight='bold')
    ax1.legend()
    ax1.grid(True, linestyle=':', alpha=0.7)
    st.pyplot(fig1, use_container_width=True)

# Chart 2: Interpolated Curve
with chart_col2:
    st.subheader("📊 2. Data Interpolation (Lagrange)")
    # Plot Interpolation
    fig2, ax2 = plt.subplots(figsize=(6, 4))
    fig2.patch.set_alpha(0)
    ax2.set_facecolor('rgba(255, 255, 255, 0.5)')
    ax2.plot(t_euler, P_exact_at_euler, label="Actual Data", color='gray', linestyle='-.', alpha=0.6)
    ax2.scatter(t_sample, P_sample, color='black', zorder=5, label="Known Nodes")
    ax2.plot(t_euler, P_interp, label="Lagrange Estimate", color='#8e44ad', linestyle='--')
    ax2.set_xlabel("Days (t)", fontweight='bold')
    ax2.set_ylabel("Infected Population", fontweight='bold')
    ax2.set_title("Interpolating Missing Data", fontweight='bold')
    ax2.legend()
    ax2.grid(True, linestyle=':', alpha=0.7)
    
    # Limit Y axis to prevent extreme blowout due to Runge's phenomenon at boundaries
    max_y = max(P_exact_at_euler) * 1.2
    ax2.set_ylim(min(0, min(P_interp)), max_y)
    st.pyplot(fig2, use_container_width=True)

st.markdown("---")

# Metrics Section
col1, col2, col3 = st.columns(3)
col1.metric("Total Days Simulated", t_max)
col2.metric("Final Projected Cases (Exact)", f"{int(P_exact_at_euler[-1]):,}")
col3.metric("Max Percentage Error", f"{np.max(percentage_error):.2f}%")

st.markdown("---")
st.subheader("🔢 3. Numerical Method & Error Analysis Table")
st.dataframe(df_results, use_container_width=True)
