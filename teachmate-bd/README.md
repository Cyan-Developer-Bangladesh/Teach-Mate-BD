<div align="center">

<img src="https://raw.githubusercontent.com/YOUR_USERNAME/teachmate-bd/main/assets/logo.svg" alt="TeachMate BD Logo" width="90" height="90" />

# TeachMate BD
### **All-in-One Teacher Toolkit**

**A modern, responsive, and offline-ready web application built for teachers and coaching centers in Bangladesh — by Paradox Developers Bangladesh.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-312E81?style=for-the-badge&logo=pwa&logoColor=white)](#features)
[![Local First](https://img.shields.io/badge/Storage-LocalStorage-0D5C43?style=for-the-badge&logo=databricks&logoColor=white)](#tech-stack)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

[Live Demo](#) · [Report Bug](#) · [Request Feature](#)

</div>

---

## ✨ Overview

**TeachMate BD** is a single-file, zero-backend, all-in-one teacher toolkit designed to simplify daily classroom management, exam duties, question processing, and grading. Engineered with **mobile-first responsiveness**, **Dark Mode**, **Simple Mode**, and **A4 PDF report generation**, it works seamlessly on both desktop and mobile browsers—even offline!

---

## 🚀 Key Modules & Features

### 1. 📋 Daily Lesson Tracker
- **Reusable Class Profiles:** Save and switch between multiple classes/batches effortlessly.
- **4-Scene Workflow:** Clean navigation across **Setup**, **Live Check**, **Report**, and **History**.
- **One-Tap Classroom Grading:** Mark students as **Blue (Passed)**, **Red (Failed)**, or **Absent** with instant visual feedback and repeat-red alerts.
- **Keyboard Shortcuts:** Speed up live classroom checking right from your laptop.
- **Institution & Teacher Branding:** Upload custom school/coaching logos and teacher portraits for official reports.
- **A4 PDF Reports:** Generate print-ready official A4 PDF reports with teacher comments and signature lines via `html2pdf.js`.
- **Bulk Roster Import & JSON Backup:** Bulk-paste student lists (e.g., `01 - Rafiq`) and export/import full JSON backups locally.

### 2. 🏫 Exam Duty Manager
- Organize and track exam invigilation duties, schedules, and room allocations smoothly.

### 3. 📝 Question Processor
- Built-in two-column exam paper layout and print-ready formatting for clean A4 question sheets.

### 4. 📊 Gradebook & Fee Tracker
- Track student assessments, grades, and tuition/coaching fee statuses in one organized place.

### 5. 🛠️ Classroom Tools
- Handy utilities tailored for everyday teaching, quick notes, and classroom productivity.

---

## 🎨 UI/UX Highlights

- **Light & Dark Mode:** Eye-friendly color system with persistent theme memory.
- **Simple Mode:** Toggle off advanced filters, shortcuts, and backup tools for a distraction-free classroom experience.
- **Accessibility Support:** Supports high-contrast styling, large-font scaling, and reduced-motion preferences.
- **Bengali & English Friendly:** Styled with **Plus Jakarta Sans**, **DM Sans**, **JetBrains Mono**, and **Hind Siliguri** for crisp Bengali & English typography.
- **Mobile-Ready:** Sticky bottom scene navigation bar for smooth one-handed phone use in the classroom.

---

## 🛠️ Tech Stack

- **Core:** Single-file HTML5, CSS3, Vanilla JavaScript
- **Styling:** Tailwind CSS v4 (compiled inline)
- **Typography:** Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `Hind Siliguri`, `JetBrains Mono`)
- **PDF Engine:** `html2pdf.js` (CDN)
- **Persistence:** Browser `localStorage` + JSON Export/Import

---

## 📦 Getting Started

Since **TeachMate BD** is packaged as a standalone HTML application, no build step or server is required!

### Run Locally
1. **Clone the repository:**
   ```bash
   git clone [https://github.com/YOUR_USERNAME/teachmate-bd.git](https://github.com/YOUR_USERNAME/teachmate-bd.git)
