const BRAND_NAME = "LEDGA";

const PRICING = {
  starter: "Free (₦0 / month)",
  personal: "₦1,500 / month",
  pro: "₦3,500 / month"
};

// DEMO DATA: example values are isolated here so they can be replaced with real user data later.
const DEMO_DATA = {
  calendar: {
    quickcash: 50000,
    rent: 150000,
    salaryAdvance: 30000
  },
  calculator: {
    monthlyIncome: 450000,
    currentObligations: 180000,
    proposedPayment: 50000
  },
  progress: {
    startingDebt: 1500000,
    paid: 520000,
    currentDebt: 980000,
    percent: "34.7%"
  },
  summary: {
    income: 420000,
    expenses: 140000,
    debtPayments: 185000,
    availableCash: 95000,
    dti: "44%"
  }
};

const header = document.querySelector(".site-header");
const menuToggle = document.querySelector(".menu-toggle");
const navMenu = document.querySelector("#nav-menu");
const brandNameTargets = document.querySelectorAll("[data-brand-name]");

brandNameTargets.forEach((target) => {
  target.textContent = BRAND_NAME;
});

document.title = `${BRAND_NAME} Financial Technologies | One clear view of your money`;

const updateHeader = () => {
  header.classList.toggle("scrolled", window.scrollY > 12);
};

window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

const closeMenu = () => {
  navMenu.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
};

menuToggle.addEventListener("click", () => {
  const isOpen = navMenu.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
});

document.querySelectorAll(".nav-menu a").forEach((link) => {
  link.addEventListener("click", closeMenu);
});

window.addEventListener("resize", () => {
  if (window.innerWidth >= 1024) closeMenu();
});

const formatNaira = (amount) => `₦${amount.toLocaleString("en-NG")}`;

document.querySelectorAll("[data-price]").forEach((target) => {
  target.textContent = PRICING[target.dataset.price];
});

document.querySelectorAll("[data-demo-value]").forEach((target) => {
  const value = target.dataset.demoValue.split(".").reduce((result, key) => result[key], DEMO_DATA);
  target.textContent = typeof value === "number" ? formatNaira(value) : value;
});

const calculatorForm = document.querySelector("#affordability-form");
const calculatorInputs = calculatorForm ? calculatorForm.querySelectorAll("input") : [];
const calculatorMessage = document.querySelector("[data-calculator-message]");

const calculateAffordability = () => {
  calculatorInputs.forEach((input) => {
    if (input.value !== "" && Number(input.value) < 0) input.value = "0";
  });
  const inputValues = Array.from(calculatorInputs).map((input) => input.value.trim());
  const [income, obligations, proposedPayment] = inputValues.map((value) => value === "" ? 0 : Number(value));
  const valuesAreValid = [income, obligations, proposedPayment].every((value) => Number.isFinite(value) && value >= 0);
  const resultTargets = {
    cashBefore: document.querySelector('[data-calculator-result="cashBefore"]'),
    cashAfter: document.querySelector('[data-calculator-result="cashAfter"]'),
    dtiBefore: document.querySelector('[data-calculator-result="dtiBefore"]'),
    dtiAfter: document.querySelector('[data-calculator-result="dtiAfter"]')
  };

  if (!valuesAreValid) {
    Object.values(resultTargets).forEach((target) => { target.textContent = "—"; });
    calculatorMessage.textContent = "Enter non-negative amounts to see the comparison.";
    return;
  }

  resultTargets.cashBefore.textContent = formatNaira(income - obligations);
  resultTargets.cashAfter.textContent = formatNaira(income - obligations - proposedPayment);
  resultTargets.dtiBefore.textContent = income === 0 ? "—" : `${Math.round((obligations / income) * 100)}%`;
  resultTargets.dtiAfter.textContent = income === 0 ? "—" : `${Math.round(((obligations + proposedPayment) / income) * 100)}%`;
  calculatorMessage.textContent = income === 0 ? "Add monthly income to calculate DTI. Review the numbers before making your decision." : "Review the numbers before making your decision.";
};

if (calculatorForm) {
  calculatorInputs.forEach((input) => {
    input.addEventListener("input", calculateAffordability);
  });
  calculatorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    calculateAffordability();
  });
  calculateAffordability();
}

const saveCalculatorButton = document.querySelector("#save-calculator-button");
if (saveCalculatorButton) {
  saveCalculatorButton.addEventListener("click", () => {
    const parameterNames = {
      monthlyIncome: "income",
      currentObligations: "obligations",
      proposedPayment: "proposed"
    };
    const query = new URLSearchParams();
    calculatorInputs.forEach((input) => {
      const value = input.value.trim();
      if (value !== "") query.set(parameterNames[input.name], value);
    });
    const queryString = query.toString();
    window.location.href = `index.html${queryString ? `?${queryString}` : ""}#signup`;
  });
}

const progressBar = document.querySelector("[data-progress-bar]");
if (progressBar) {
  const showProgress = () => { progressBar.style.width = `${DEMO_DATA.progress.percent}`; };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showProgress();
  } else {
    const progressObserver = new IntersectionObserver((entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        showProgress();
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    progressObserver.observe(progressBar);
  }
}

document.documentElement.classList.add("js-motion");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sections = document.querySelectorAll("main > section");
const staggerGroups = [
  ".feature-card",
  ".debt-card",
  ".price-box",
  ".privacy-card",
  ".step-card",
  ".audience-card"
];

sections.forEach((section) => section.classList.add("reveal-section"));
staggerGroups.forEach((selector) => {
  document.querySelectorAll(selector).forEach((card) => card.classList.add("reveal-card"));
});

const revealTargets = document.querySelectorAll(".reveal-section, .reveal-card");
if (reducedMotion) {
  revealTargets.forEach((target) => target.classList.add("is-visible"));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealTargets.forEach((target) => revealObserver.observe(target));
}

const countUpTargets = document.querySelectorAll(".mini-dashboard strong, .dashboard-large .metric strong");
const animateNumber = (target) => {
  const match = target.textContent.match(/₦([\d,]+)/);
  if (!match || target.dataset.counted === "true") return;
  const finalValue = Number(match[1].replace(/,/g, ""));
  target.dataset.counted = "true";
  target.classList.add("counting-number");
  if (reducedMotion) {
    target.textContent = formatNaira(finalValue);
    return;
  }
  const startTime = performance.now();
  const duration = 800;
  const tick = (now) => {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    target.textContent = formatNaira(Math.round(finalValue * eased));
    if (progress < 1) window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
};

if (reducedMotion) {
  countUpTargets.forEach(animateNumber);
} else {
  const countObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateNumber(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.35 });
  countUpTargets.forEach((target) => countObserver.observe(target));
}

const strategyExamples = {
  balanced: "Example plan: ₦185,000 monthly repayments with ₦95,000 available after expenses.",
  "quick-wins": "Example plan: ₦50,000 directed first toward the smallest balance.",
  "lower-interest": "Example plan: ₦75,000 directed first toward the highest-cost obligation.",
  custom: "Example plan: choose payment order and dates around your priorities."
};
const strategyExample = document.querySelector("[data-strategy-example]");
document.querySelectorAll("[data-strategy]").forEach((strategy) => {
  const activateStrategy = () => {
    document.querySelectorAll("[data-strategy]").forEach((item) => item.classList.toggle("active", item === strategy));
    strategyExample.textContent = strategyExamples[strategy.dataset.strategy];
  };
  strategy.addEventListener("click", activateStrategy);
  strategy.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activateStrategy();
    }
  });
});

const calendarTooltips = {
  income: "Income recorded",
  debt: "Debt payment",
  expense: "Expense due",
  completed: "Payment completed",
  overdue: "Payment overdue"
};
document.querySelectorAll(".calendar-day").forEach((day) => {
  const eventType = Object.keys(calendarTooltips).find((type) => day.classList.contains(type));
  if (eventType) {
    day.tabIndex = 0;
    day.dataset.tooltip = calendarTooltips[eventType];
  }
});

document.querySelectorAll(".faq-list details").forEach((details) => {
  const summary = details.querySelector("summary");
  const content = details.querySelector("p");
  const getOpenHeight = () => summary.offsetHeight + content.offsetHeight + 19;
  const finish = (shouldClose) => {
    if (shouldClose) details.open = false;
    details.classList.remove("is-animating");
    details.style.height = "";
  };
  summary.addEventListener("click", (event) => {
    event.preventDefault();
    const shouldClose = details.open;
    const startHeight = details.offsetHeight;
    details.classList.add("is-animating");
    if (!shouldClose) details.open = true;
    const endHeight = shouldClose ? summary.offsetHeight : getOpenHeight();
    details.style.height = `${startHeight}px`;
    window.requestAnimationFrame(() => {
      details.style.height = `${endHeight}px`;
      details.addEventListener("transitionend", () => finish(shouldClose), { once: true });
    });
  });
});
