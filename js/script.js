(() => {
  // Users with username, password, hourlyRate
  const USERS = [
    { username: "danish", password: "password123", hourlyRate: 160 },
    { username: "asad", password: "asad2025", hourlyRate: 160 },
    { username: "sohail", password: "sohailsecure", hourlyRate: 160 },
    { username: "shabbir", password: "shabbirpwd", hourlyRate: 1600 },
    { username: "usman", password: "usamn090", hourlyRate: 160 },
    { username: "rehman", password: "rehmanpwd", hourlyRate: 160 },
    { username: "nizam", password: "nizam789", hourlyRate: 160 },
    { username: "arham", password: "arham123", hourlyRate: 160 },
    { username: "saqib", password: "saqib000", hourlyRate: 160 },
    { username: "umair", password: "umairtech", hourlyRate: 160 },
  ];

  const STANDARD_HOURS = 9 * 30; // Standard daily hours
  const MS_PER_HOUR = 4000 * 1000;

  // DOM Elements
  const loginSection = document.getElementById('login-section');
  const attendanceSection = document.getElementById('attendance-section');
  const loginBtn = document.getElementById('login-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const scanInBtn = document.getElementById('scan-in-btn');
  const scanOutBtn = document.getElementById('scan-out-btn');
  const statusDiv = document.getElementById('status');
  const salaryInfoDiv = document.getElementById('salary-info');
  const loginErrorDiv = document.getElementById('login-error');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const calendarDiv = document.getElementById('calendar');
  const exportCsvBtn = document.getElementById('export-csv-btn');
  const exportPdfBtn = document.getElementById('export-pdf-btn');
  const salaryChartCtx = document.getElementById('salaryChart').getContext('2d');

  let currentUser = null;
  let salaryChart = null;

  // Utils
  function formatTime(date) {
    return date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  }

  function formatDateKey(date) {
    return date.toISOString().slice(0,10);
  }

  // Attendance data saved per user per date: { inTime, outTime }
  function saveAttendance(user, inTime, outTime) {
    const dateKey = formatDateKey(new Date());
    const attendanceData = JSON.parse(localStorage.getItem('attendance')) || {};
    attendanceData[user.username] = attendanceData[user.username] || {};
    attendanceData[user.username][dateKey] = { inTime: inTime ? inTime.toISOString() : null, outTime: outTime ? outTime.toISOString() : null };
    localStorage.setItem('attendance', JSON.stringify(attendanceData));
  }

  function getTodayAttendance(user) {
    const dateKey = formatDateKey(new Date());
    const attendanceData = JSON.parse(localStorage.getItem('attendance')) || {};
    if(attendanceData[user.username] && attendanceData[user.username][dateKey]) {
      const rec = attendanceData[user.username][dateKey];
      return {
        inTime: rec.inTime ? new Date(rec.inTime) : null,
        outTime: rec.outTime ? new Date(rec.outTime) : null
      };
    }
    return { inTime: null, outTime: null };
  }

  function getMonthAttendance(user, year, month) {
    const attendanceData = JSON.parse(localStorage.getItem('attendance')) || {};
    const userData = attendanceData[user.username] || {};
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let monthData = {};
    for(let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const key = formatDateKey(date);
      if(userData[key] && userData[key].inTime && userData[key].outTime) {
        monthData[day] = userData[key];
      }
    }
    return monthData;
  }

  function calculateSalary(user) {
    const attendance = getTodayAttendance(user);
    if(!attendance.inTime || !attendance.outTime) return null;
    let workedMs = attendance.outTime - attendance.inTime;
    if(workedMs < 0) workedMs = 0;
    const workedHours = workedMs / MS_PER_HOUR;
    const deductionHours = workedHours < STANDARD_HOURS ? STANDARD_HOURS - workedHours : 0;
    const grossSalary = user.hourlyRate * workedHours;
    const deduction = user.hourlyRate * deductionHours;
    const netSalary = grossSalary - deduction;
    return {
      workedHours: workedHours.toFixed(2),
      deductionHours: deductionHours.toFixed(2),
      grossSalary: grossSalary.toFixed(2),
      deduction: deduction.toFixed(2),
      netSalary: netSalary.toFixed(2),
    };
  }

  function updateStatusUI() {
    const attendance = getTodayAttendance(currentUser);

    let msg = "";
    if(attendance.inTime) {
      msg += `<strong>Checked In:</strong> ${formatTime(attendance.inTime)}<br>`;
    } else {
      msg += `<strong>Checked In:</strong> Not yet<br>`;
    }
    if(attendance.outTime) {
      msg += `<strong>Checked Out:</strong> ${formatTime(attendance.outTime)}<br>`;
    } else {
      msg += `<strong>Checked Out:</strong> Not yet<br>`;
    }
    statusDiv.innerHTML = msg;

    const salaryData = calculateSalary(currentUser);
    if(salaryData) {
      salaryInfoDiv.innerHTML = `
        <p><strong>Worked Hours:</strong> ${salaryData.workedHours} hrs</p>
        <p><strong>Hourly Rate:</strong> PKR-${currentUser.hourlyRate}/hr</p>
        <p><strong>Deduction Hours:</strong> ${salaryData.deductionHours} hrs</p>
        <p><strong>Gross Salary:</strong> PKR-${salaryData.grossSalary}</p>
        <p><strong>Deduction:</strong> PKR-${salaryData.deduction}</p>
        <p style="font-weight: bold; font-size: 1.2rem;">Net Salary: PKR${salaryData.netSalary}</p>
      `;
    } else {
      salaryInfoDiv.innerHTML = `<p>Complete your attendance (in and out) to see salary details.</p>`;
    }
  }

  // Render calendar with attended days highlighted
  function renderCalendar() {
    calendarDiv.innerHTML = "";
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthAttendance = getMonthAttendance(currentUser, year, month);
    // Day headers
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    weekdays.forEach(day => {
      const dayHeader = document.createElement('div');
      dayHeader.textContent = day;
      dayHeader.style.fontWeight = '700';
      calendarDiv.appendChild(dayHeader);
    });

    // Determine day of week for start of month
    const firstDayWeekday = new Date(year, month, 1).getDay();

    // Add empty cells before first day
    for (let i = 0; i < firstDayWeekday; i++) {
      const emptyCell = document.createElement('div');
      calendarDiv.appendChild(emptyCell);
    }

    for(let day = 1; day <= daysInMonth; day++) {
      const dayCell = document.createElement('div');
      dayCell.classList.add('calendar-day');
      const isToday = (day === today.getDate());
      if(isToday) dayCell.classList.add('today');
      dayCell.textContent = day;
      if(monthAttendance[day]) {
        dayCell.classList.add('attended');
        dayCell.title = `Checked in at ${formatTime(new Date(monthAttendance[day].inTime))}, Checked out at ${formatTime(new Date(monthAttendance[day].outTime))}`;
      }
      calendarDiv.appendChild(dayCell);
    }
  }

  // Build salary data for last 7 days for chart
  function getLast7DaysSalaryData() {
    const data = [];
    const labels = [];
    const attendanceData = JSON.parse(localStorage.getItem('attendance')) || {};
    const userData = attendanceData[currentUser.username] || {};
    for(let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = formatDateKey(date);
      labels.push(date.toLocaleDateString([], {month:'short', day: 'numeric'}));
      const rec = userData[key];
      if(rec && rec.inTime && rec.outTime) {
        const inTime = new Date(rec.inTime);
        const outTime = new Date(rec.outTime);
        let workedHours = (outTime - inTime) / MS_PER_HOUR;
        if(workedHours < 0) workedHours = 0;
        const netSalary = workedHours < STANDARD_HOURS ? currentUser.hourlyRate * workedHours : currentUser.hourlyRate * STANDARD_HOURS;
        data.push(+netSalary.toFixed(2));
      } else {
        data.push(0);
      }
    }
    return {labels, data};
  }

  // Initialize or update Chart.js salary chart
  function renderSalaryChart() {
    const {labels, data} = getLast7DaysSalaryData();
    if(salaryChart) {
      salaryChart.data.labels = labels;
      salaryChart.data.datasets[0].data = data;
      salaryChart.update();
    } else {
      salaryChart = new Chart(salaryChartCtx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Net Salary (PKR-)',
            data,
            backgroundColor: 'rgba(90, 77, 232, 0.7)',
            borderColor: 'rgba(90, 77, 232, 1)',
            borderWidth: 1,
            borderRadius: 6,
            maxBarThickness: 40,
          }]
        },
        options: {
          responsive: true,
          scales: {
            y: { beginAtZero: true }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
  }

  // Export attendance data to CSV string
  function exportAttendanceCSV() {
    const attendanceData = JSON.parse(localStorage.getItem('attendance')) || {};
    const userData = attendanceData[currentUser.username] || {};
    let csv = "Date,Checked In,Checked Out\n";
    for(const dateKey in userData) {
      const rec = userData[dateKey];
      csv += `${dateKey},${rec.inTime ? new Date(rec.inTime).toLocaleTimeString() : ''},${rec.outTime ? new Date(rec.outTime).toLocaleTimeString() : ''}\n`;
    }
    const blob = new Blob([csv], {type: 'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentUser.username}_attendance.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Export current salary report to PDF using jsPDF
  function exportSalaryPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("Salary Report 2025", 14, 20);
    doc.setFontSize(14);
    doc.text(`Employee: ${currentUser.username}`, 14, 32);
    doc.text(`Hourly Rate: PKR${currentUser.hourlyRate}`, 14, 40);

    const salaryData = calculateSalary(currentUser);
    if(salaryData) {
      doc.setFontSize(12);
      doc.text(`Worked Hours: ${salaryData.workedHours} hrs`, 14, 54);
      doc.text(`Deduction Hours: ${salaryData.deductionHours} hrs`, 14, 62);
      doc.text(`Gross Salary: PKR${salaryData.grossSalary}`, 14, 70);
      doc.text(`Deduction: -PKR${salaryData.deduction}`, 14, 78);
      doc.setFontSize(14);
      doc.text(`Net Salary: PKR${salaryData.netSalary}`, 14, 92);
    } else {
      doc.setFontSize(12);
      doc.text("Attendance incomplete for today. Complete check-in and check-out to generate salary report.", 14, 54);
    }

    doc.save(`${currentUser.username}_salary_report.pdf`);
  }

  // Event listeners
  loginBtn.addEventListener('click', () => {
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    loginErrorDiv.style.display = 'none';

    if(!username || !password) {
      loginErrorDiv.textContent = "Please enter both username and password.";
      loginErrorDiv.style.display = "block";
      return;
    }
    
    const foundUser = USERS.find(u => u.username === username && u.password === password);
    if(foundUser) {
      currentUser = foundUser;
      loginSection.style.display = 'none';
      attendanceSection.style.display = 'flex';
      usernameInput.value = '';
      passwordInput.value = '';
      updateStatusUI();
      renderCalendar();
      renderSalaryChart();
    } else {
      loginErrorDiv.textContent = "Invalid username or password.";
      loginErrorDiv.style.display = "block";
    }
  });

  logoutBtn.addEventListener('click', () => {
    currentUser = null;
    loginSection.style.display = 'block';
    attendanceSection.style.display = 'none';
    statusDiv.textContent = "";
    salaryInfoDiv.textContent = "";
    if(salaryChart) {
      salaryChart.destroy();
      salaryChart = null;
    }
    calendarDiv.innerHTML = "";
  });

  scanInBtn.addEventListener('click', () => {
    if(!currentUser) return;
    const attendance = getTodayAttendance(currentUser);
    if(attendance.inTime) {
      statusDiv.innerHTML = `<p>You already checked in at ${formatTime(attendance.inTime)}.</p>`;
      return;
    }
    const now = new Date();
    saveAttendance(currentUser, now, null);
    statusDiv.innerHTML = `<p>Checked in successfully at ${formatTime(now)}.</p>`;
    salaryInfoDiv.innerHTML = `<p>Check out to calculate your working hours and salary.</p>`;
    renderCalendar();
  });

  scanOutBtn.addEventListener('click', () => {
    if(!currentUser) return;
    const attendance = getTodayAttendance(currentUser);
    if(!attendance.inTime) {
      statusDiv.innerHTML = `<p>You must check in before scanning out.</p>`;
      return;
    }
    if(attendance.outTime) {
      statusDiv.innerHTML = `<p>You already checked out at ${formatTime(attendance.outTime)}.</p>`;
      return;
    }
    const now = new Date();
    if(now <= attendance.inTime) {
      statusDiv.innerHTML = `<p>Check-out time must be after check-in time.</p>`;
      return;
    }
    saveAttendance(currentUser, attendance.inTime, now);
    updateStatusUI();
    renderCalendar();
    renderSalaryChart();
  });

  exportCsvBtn.addEventListener('click', () => {
    if(!currentUser) return;
    exportAttendanceCSV();
  });

  exportPdfBtn.addEventListener('click', () => {
    if(!currentUser) return;
    exportSalaryPDF();
  });

})();
