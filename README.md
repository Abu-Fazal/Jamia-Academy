<div align="center">

# 🎓 JAMIA ACADEMY

### 🚀 Modern Skills, AI & Computer Training Institute — Jamia Nagar, Delhi

<br/>

<p>
  <a href="https://jamia-academy-product.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-Vercel-C45A3C?style=for-the-badge&logo=vercel&logoColor=white&labelColor=292A27" alt="Live Demo on Vercel" /></a>
  <a href="https://jamiaacademy.in"><img src="https://img.shields.io/badge/Visit-jamiaacademy.in-C45A3C?style=for-the-badge&logo=hostinger&logoColor=white&labelColor=292A27" alt="Visit jamiaacademy.in" /></a>
  <a href="https://github.com/Abu-Fazal/Jamia-Academy"><img src="https://img.shields.io/badge/GitHub-Repository-C45A3C?style=for-the-badge&logo=github&logoColor=white&labelColor=292A27" alt="GitHub Repository" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-C45A3C?style=flat-square&logo=react&logoColor=white&labelColor=292A27" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-6-C45A3C?style=flat-square&logo=vite&logoColor=white&labelColor=292A27" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-C45A3C?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=292A27" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Framer%20Motion-C45A3C?style=flat-square&logo=framer&logoColor=white&labelColor=292A27" alt="Framer Motion" />
</p>

<p>
  <img src="https://img.shields.io/badge/Node.js-20+-C45A3C?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=292A27" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/Express-4-C45A3C?style=flat-square&logo=express&logoColor=white&labelColor=292A27" alt="Express 4" />
  <img src="https://img.shields.io/badge/MongoDB-Atlas-C45A3C?style=flat-square&logo=mongodb&logoColor=white&labelColor=292A27" alt="MongoDB Atlas" />
  <img src="https://img.shields.io/badge/Mongoose-8-C45A3C?style=flat-square&logo=mongoose&logoColor=white&labelColor=292A27" alt="Mongoose 8" />
</p>

</div>

<br />

---

## 🟢 Project Status

| Area | Status |
|---|---|
| **Frontend** | Complete ✅ |
| **Backend** | Complete ✅ |
| **Database** | Connected ✅ |
| **Full Stack Integration** | Working ✅ |
| **Production Deployment** | Live on Vercel ✅ |

**Jamia Academy is now a complete MERN stack application.**
The frontend, backend, and database are fully connected and running properly in production. Certificate verification works end to end on the live website.

---

## 📸 Project Preview

> A quick look at the actual pages — homepage, courses, about, and gallery.

<table>
<tr>
<td width="50%">

**🏠 Home**
![Jamia Academy Homepage](./frontend/src/assets/images/readme/home.png)

</td>
<td width="50%">

**📚 Courses**
![Jamia Academy Courses Page](./frontend/src/assets/images/readme/course.png)

</td>
</tr>
<tr>
<td width="50%">

**ℹ️ About**
![Jamia Academy About Page](./frontend/src/assets/images/readme/about.png)

</td>
<td width="50%">

**🖼️ Gallery**
![Jamia Academy Gallery Page](./frontend/src/assets/images/readme/gallery.png)

</td>
</tr>
</table>

---

## 🚢 Deployment

The full stack is deployed on **Vercel** as two separate projects, with **MongoDB Atlas** as the production database.

| Layer | Platform | Live URL |
|---|---|---|
| **Frontend** | Vercel | [jamia-academy-product.vercel.app](https://jamia-academy-product.vercel.app) |
| **Backend API** | Vercel | [jamia-academy-backend.vercel.app](https://jamia-academy-backend.vercel.app) |
| **Database** | MongoDB Atlas | `jamia_academy` → `students` |

The production domain, **[jamiaacademy.in](https://jamiaacademy.in)**, is registered and managed through Hostinger and points to the Vercel frontend deployment.

The frontend `vercel.json` rewrite rule routes all paths to `index.html`, so client-side routing (React Router) keeps working on refresh and direct links. The backend `vercel.json` deploys the Express app as a serverless function.

---

## 📖 Project Overview

**Jamia Academy** is the website and certificate verification system for an offline, hands-on training institute in **Jamia Nagar, Okhla, Delhi** — run by PhD alumni and built around modern, practical skills rather than just theory.

The course list covers a lot of ground: **basic and advanced computer courses, Tally, Advanced Excel, graphic design, animation, web development, AI and computer science, and digital marketing** — and students aren't locked into picking just one. Someone can take Tally and Advanced Excel together in the same batch if that's what fits their goal. Every course is built to be practical and job-oriented — real hands-on projects, current AI tools worked into the curriculum where relevant, an industry-focused approach, and a certificate once the course is completed. The institute's accreditations include **Government approval, ISO certification, Skill India, and MSME recognition**.

> This repository is a **complete MERN stack project**. `frontend/` is the public-facing website visitors see and interact with, and `backend/` is the Node.js, Express, and MongoDB API that powers certificate verification. The frontend is built to load fast, look sharp on any screen from a small phone to a 4K monitor, and rank well in search, while still being animated enough to feel like a modern product rather than a plain brochure site.

---

## 🏗️ Application Architecture

```text
┌──────────────────────────────┐
│  Frontend (React + Vite)     │
│  Vercel                      │
│  /certificate form           │
└──────────────┬───────────────┘
               │ HTTPS JSON
               │ POST /api/v1/certificates/verify
               ▼
┌──────────────────────────────┐
│  Backend (Node + Express)    │
│  Vercel Serverless Function  │
│  Validation → Service → Repo │
└──────────────┬───────────────┘
               │ Mongoose (read-only)
               ▼
┌──────────────────────────────┐
│  MongoDB Atlas               │
│  database: jamia_academy     │
│  collection: students        │
└──────────────────────────────┘
```

The backend is **strictly read-only**. It validates the student details, queries the `students` collection, and returns the verification result. No write, update, or delete operation is exposed.

---

## ✨ Features

### 🎨 Frontend

- 🎬 **Fully animated, high-performance UI** — page transitions, scroll-triggered reveals, and hover interactions run on Framer Motion and GSAP without dragging down load times
- 🎮 **Gaming-inspired course cards** — the course catalog uses an animated-border, gaming-style card treatment (glowing edges, level badges, hover motion) while staying clean and easy to read — it's meant to look bold, not busy
- 🖼️ **Heavy-animation gallery page** — tabbed photo gallery (classroom / event / tour) with a fullscreen lightbox, built to feel smooth even with a large number of images
- 🌊 **Buttery smooth scrolling** site-wide via Lenis, tied into the animation timing so scroll and motion stay in sync instead of fighting each other
- 🔍 **SEO built in, not bolted on** — every page ships its own title, meta description, canonical tag, Open Graph/Twitter cards, and JSON-LD structured data, aimed at a 95+ SEO score
- 📱 **Fully responsive, 320px to 4K** — tested down to small phones and up through large desktop monitors, not just the usual mobile/tablet/desktop breakpoints
- 🗂️ **Zero hardcoded content** — every course, testimonial, FAQ, and gallery image is pulled from a dedicated `data/` file per feature and rendered through a map/loop, so updating content never means touching component code
- ⚡ **Optimized images everywhere** — lazy loading, async decoding, and priority hints so heavy image sections (gallery, course thumbnails) don't tank performance
- 💬 **WhatsApp-based enrollment** — course details get turned into a pre-filled WhatsApp message, so a student can go from "interested" to "chatting with the institute" in one tap
- 🎓 **Live certificate verification** — students enter their details on `/certificate` and the frontend calls the real backend API
- 🔎 **Full-screen course picker** — the certificate form uses a searchable, keyboard-friendly, full-screen course dropdown with body scroll lock

### 🛠️ Backend

- 🔌 **Feature-based Express API** — clean separation of routes, controller, service, repository, validation, and model
- ✅ **Strict request validation** — Zod schemas, phone normalization, exact normalized name and course matching
- 🛡️ **Security hardening** — Helmet, CORS allowlist, `trust proxy`, 10 KB JSON body limit, and NoSQL operator key protection
- 🚦 **Rate limiting** — request throttling on the verification endpoint
- 📝 **Structured logging** — Pino and Pino HTTP with secret, header, and PII redaction
- ❤️ **Health endpoint** — `GET /api/health` reports API and database status
- ☁️ **Serverless ready** — MongoDB connection reuse across invocations, Vercel default export
- 🧪 **Tested** — unit and integration tests with `node:test` and `supertest`

---

## 📄 Pages

| Page | Route | What's there |
|---|---|---|
| **🏠 Home** | `/` | The first impression — hero, accreditations, feature highlights, testimonials, "Why Choose Us," an FAQ, and a preview of the course gallery |
| **ℹ️ About** | `/about` | The institute's story — founders, co-founder, vision & mission, values, stats, faculty, and a timeline of how it got here |
| **📚 Courses** | `/course` | The full catalog — every course with its duration, level, modules, and a direct WhatsApp enroll button |
| **🖼️ Gallery** | `/gallery` | Photos from real classrooms, events, and tours, sorted into tabs with a fullscreen lightbox |
| **📞 Contact** | `/contact` | Contact form, social links, location map, and reasons to actually reach out |
| **🎓 Certificate** | `/certificate` | Live certificate verification — student details are checked against the MongoDB Atlas `students` collection |
| **🔐 Admin Panel Login** | `/login` (noindex) | Login screen for the institute's admin — not a student login |

---

## 🔌 API Reference

Base URL (production): `https://jamia-academy-backend.vercel.app`

### `GET /`

Returns the API running status.

```json
{
  "success": true,
  "message": "Jamia Academy Certificate Verification API is running"
}
```

### `GET /api/health`

Returns API health and database connection state.

```json
{
  "success": true,
  "status": "ok",
  "database": {
    "connected": true,
    "readyState": 1
  }
}
```

> On Vercel the database connects lazily on the first request, so `connected` may be `false` immediately after a cold start. This is expected serverless behavior.

### `POST /api/v1/certificates/verify`

Verifies a student certificate record.

**Request body**

```json
{
  "fullName": "Student Full Name",
  "fatherName": "Father Full Name",
  "courseName": "Course Name",
  "phone": "9876543210"
}
```

> `fullName`, `fatherName`, and `courseName` are required. `phone` is optional. The schema is strict, so unknown fields are rejected.

**Success — `200 OK`**

```json
{
  "success": true,
  "message": "Congratulations, Student Full Name! You have successfully completed the Course Name course at Jamia Academy.",
  "data": {
    "fullName": "Student Full Name",
    "courseName": "Course Name"
  }
}
```

**Not found — `404`**

```json
{
  "success": false,
  "message": "No student found with the provided details. No record exists for this course at Jamia Academy."
}
```

**Other responses**

| Status | Meaning |
|---|---|
| `400` | Invalid or missing request fields |
| `405` | Method not allowed on this route |
| `429` | Too many requests (rate limited) |
| `500` | Unexpected server error |

---

## 🎨 Design & UI

Nothing here is copied from another website. A few sites were looked at for general inspiration — the way any designer browses around before starting — but the actual layout, typography pairing, and every color value in this project came out of a lot of manual trial and error, not a template or an AI color-generator.

The color palette especially took a while to lock in. It went through several rounds — pick a shade, apply it across a few components, look at it next to the other colors, decide it's slightly off, adjust the value, apply again — repeated until the terracotta-and-charcoal combo actually felt right together instead of just "fine."

Typography went through the same back-and-forth — trying a few pairings before settling on **Poppins** *(self-hosted, weights 300–700 including italics)* as the one that read well at both hero-heading size and small body text without feeling generic.

On top of that base, the UI is built with `class-variance-authority` and `tailwind-merge` for consistent variants, and `lucide-react` / `react-icons` for iconography. The course section leans into a gaming-inspired look — animated borders, level badges, glowing hover states — while the rest of the site stays calmer and more readable, so the "gamified" feel adds personality without hurting usability.

---

## 📱 Responsive Design

Built **mobile-first** and tested across the full range — small phones around 320px wide, tablets, laptops, and large 4K desktop monitors — using Tailwind's responsive utilities (`sm:`, `md:`, `lg:`, `2xl:`, etc.) plus dedicated `useMediaQuery` and `useIsMobile` hooks for behavior that needs to branch in JavaScript instead of CSS alone.

---

## 🛠️ Tech Stack

### ⚛️ Frontend
- React 19
- React Router DOM 7
- Vite 6
- Tailwind CSS 4 (`@tailwindcss/vite`)

### 🧩 UI & Components
- `@base-ui/react`
- `class-variance-authority`, `clsx`, `tailwind-merge`
- `lucide-react`, `react-icons`

### 🎞️ Animation
- **Framer Motion** / `motion`
- GSAP
- Lenis (smooth scroll)
- `tw-animate-css`
- `react-intersection-observer`

### 🗃️ Data & Utilities
- `fuse.js` (fuzzy search)
- `react-countup`

### 🔍 SEO
- `react-helmet-async`

### 🟢 Backend
- Node.js 20+
- Express 4
- Node.js ES Modules (`"type": "module"`)
- MongoDB Atlas + Mongoose 8
- Zod (request validation)
- Helmet (security headers)
- CORS (origin allowlist)
- `express-rate-limit` (request throttling)
- `pino` + `pino-http` (structured logging)
- `dotenv` (local environment loading)

### 🧪 Testing
- `node:test`
- `supertest`
- MongoDB test database support

### 🧰 Tooling
- Git and GitHub
- ESLint 9 (flat config, frontend and backend)
- Prettier (backend)
- TypeScript type definitions for React (`@types/react`, `@types/react-dom`)
- npm

### ☁️ Hosting & Deployment
- Vercel (frontend and backend)
- MongoDB Atlas (database)
- Hostinger (domain — jamiaacademy.in)

---

## 📂 Project Structure

The project is a monorepo with three clearly separated parts: the `frontend/` React application, the `backend/` Express API, and the shared `.agents/` workspace rules.

```text
Jamia-Academy/
├── frontend/                      # React + Vite client
├── backend/                       # Node.js + Express + MongoDB API
├── .agents/                       # Shared agent rules, skills, scripts, hooks
├── AGENTS.md                      # Workspace instructions for all AI agents
├── CLAUDE.md                      # Claude wrapper for AGENTS.md
├── GEMINI.md                      # Gemini wrapper for AGENTS.md
├── memory.md                      # Long-term architecture and decisions
├── state.md                       # Live roadmap, work reports, next step
└── README.md
```

### Frontend Structure

This project follows a feature-based folder structure — instead of grouping files by type (all components in one giant folder, all hooks in another), everything related to one feature lives together: its components, its data, its hooks, and its motion/animation variants all sit inside that feature's own folder. Opening `features/courses/` gives you the entire courses feature in one place — nothing scattered across the codebase to go hunting for.

This pays off in a few real ways: a new page or feature can be added without touching unrelated code, content updates only ever happen inside a feature's `data/` folder (never inside a component), and anyone jumping into the codebase for the first time can understand what a feature does just by opening its folder — no need to trace imports across the whole `src/`.

```text
frontend/
├── public/                    # favicon, robots.txt, sitemap.xml, manifest
└── src/
    ├── app/                    # app shell — routing, providers, page transitions, intro loader
    ├── assets/                 # fonts (Poppins, Geist, Inter, Orbitron), icons
    ├── features/               # 👉 one folder per feature — each with its own components/, data/, hooks/, motion/
    │   ├── about/
    │   ├── auth/               # admin panel login
    │   ├── certificate/
    │   ├── contact/
    │   ├── courses/
    │   ├── gallery/
    │   ├── home/
    │   └── not-found/
    ├── pages/                  # thin route-level components — wire a feature to a URL
    │   ├── HomePage.jsx
    │   ├── AboutPage.jsx
    │   ├── CoursesPage.jsx
    │   ├── GalleryPage.jsx
    │   ├── ContactPage.jsx
    │   ├── CertificatePage.jsx
    │   └── LoginPage.jsx
    ├── shared/                 # reused across features
    │   ├── components/         # Navbar, Footer, Layout
    │   ├── constants/          # breakpoints, colors, routes, typography
    │   ├── hooks/              # useMediaQuery, useLenisScroll, useParallax...
    │   ├── motion/             # shared animation variants
    │   ├── seo/                # SEO.jsx, OrganizationSchema.jsx
    │   └── utils/              # whatsapp.js, validation.js, image.js...
    └── style/
        └── global.css          # design tokens, fonts, Tailwind theme
```

### Backend Structure

The backend is also feature-based. `src/features/certificate/` owns everything about certificate verification, while `src/config/` and `src/shared/` hold cross-cutting concerns.

```text
backend/
├── .env.example                # Environment variable template
├── eslint.config.js            # ESLint flat config
├── .prettierrc                 # Prettier config
├── package.json
├── vercel.json                 # Vercel serverless configuration
├── src/
│   ├── index.js                # App entry — local server start + Vercel default export
│   ├── bootstrap/
│   │   ├── app.js              # Express app setup (Helmet, CORS, JSON limit)
│   │   ├── server.js           # Local server startup and shutdown
│   │   └── register-modules.js # Registers `/`, `/api/health`, `/api/certificates`
│   ├── config/
│   │   ├── cors.js             # Origin allowlist handling
│   │   ├── database.js         # Mongoose connection and health state
│   │   └── env.js              # Zod-validated environment configuration
│   ├── features/
│   │   └── certificate/
│   │       ├── certificate.constants.js
│   │       ├── certificate.controller.js
│   │       ├── certificate.repository.js
│   │       ├── certificate.routes.js
│   │       ├── certificate.service.js
│   │       ├── certificate.validation.js
│   │       ├── models/
│   │       │   └── student.model.js
│   │       ├── utils/
│   │       │   ├── match-course.js
│   │       │   └── normalize-student-data.js
│   │       └── tests/
│   │           ├── certificate.routes.test.js
│   │           └── certificate.service.test.js
│   └── shared/
│       ├── constants/
│       │   └── http-status.js
│       ├── errors/
│       │   └── app-error.js
│       ├── middleware/
│       │   ├── error.middleware.js
│       │   ├── not-found.middleware.js
│       │   └── rate-limit.middleware.js
│       └── utils/
│           ├── async-handler.js
│           └── logger.js
└── tests/
    ├── integration/
    │   └── certificate-verification.test.js
    └── setup/
        └── test-database.js
```

---

## 🚀 Performance & SEO

### ⚡ Performance
- Route-level code splitting via `React.lazy` + `Suspense` on every page
- Lazy-loaded images with async decoding and priority hints (`getImageProps` helper) — important given how image-heavy the gallery and course sections are
- Section-level lazy loading for heavier below-the-fold components (e.g. `FacultyGrid`, `WhyChooseUs`, `TimelineSection` on the About page)
- Reduced-motion detection so animation scales back for users who prefer it
- Backend keeps responses small and uses serverless connection reuse to avoid cold-start cost on every request

### 🔍 SEO
- Per-page `<title>`, meta description, and canonical URL via `react-helmet-async`
- Open Graph and Twitter Card tags on every public page
- JSON-LD structured data — `EducationalOrganization` + `WebSite` schema site-wide, plus `Course`, `ContactPage`, and `WebPage` schema on their respective pages
- `robots.txt` and `sitemap.xml` served from `public/`
- `noindex` on the admin login page
- Target: 95+ SEO score across core pages

---

## ⚙️ Installation

### 📋 Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 20 or higher |
| npm | Included with Node.js |
| MongoDB Atlas account | For database access |

---

### 1️⃣ Clone the repository

```bash
git clone https://github.com/Abu-Fazal/Jamia-Academy.git
cd Jamia-Academy
```

The repository has two separate applications. Install and run each one in its own terminal.

---

### 2️⃣ Backend Setup

```bash
cd backend
npm install
```

Create your local environment file from the template:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and fill in your real values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jamia_academy?retryWrites=true&w=majority
FRONTEND_ORIGIN=http://localhost:5173
```

Start the backend development server:

```bash
npm run dev
```

The API will be available at `http://localhost:5000`.

Verify it is running:

```bash
curl http://localhost:5000/api/health
```

---

### 3️⃣ Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env` for local development:

```env
VITE_API_BASE_URL=http://localhost:5000
VITE_SERVICE_ID=your_emailjs_service_id
VITE_TEMPLATE_ID=your_emailjs_template_id
VITE_PUBLIC_KEY=your_emailjs_public_key
```

Start the frontend development server:

```bash
npm run dev
```

The website will be available at `http://localhost:5173`.

> `VITE_` variables are public and are baked into the build at build time. Never put secrets such as `MONGODB_URI` in the frontend.
>
> The EmailJS variables power the contact form. If you only want to test certificate verification, `VITE_API_BASE_URL` alone is enough.

---

### 4️⃣ Run the Full Stack

| Terminal | Directory | Command | URL |
|---|---|---|---|
| 1 | `backend/` | `npm run dev` | `http://localhost:5000` |
| 2 | `frontend/` | `npm run dev` | `http://localhost:5173` |

Then open `http://localhost:5173/certificate` and test the verification form.

---

## 🔐 Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | No | Local server port, default `5000`. Not needed on Vercel |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string, required in production |
| `FRONTEND_ORIGIN` | Yes | Comma-separated allowed frontend origins, no trailing slash |

Production example:

```env
NODE_ENV=production
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jamia_academy
FRONTEND_ORIGIN=https://jamia-academy-product.vercel.app
```

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Backend base URL, no trailing slash |
| `VITE_SERVICE_ID` | No | EmailJS service ID for the contact form |
| `VITE_TEMPLATE_ID` | No | EmailJS template ID for the contact form |
| `VITE_PUBLIC_KEY` | No | EmailJS public key for the contact form |

Production example:

```env
VITE_API_BASE_URL=https://jamia-academy-backend.vercel.app
VITE_SERVICE_ID=your_emailjs_service_id
VITE_TEMPLATE_ID=your_emailjs_template_id
VITE_PUBLIC_KEY=your_emailjs_public_key
```

> `VITE_` values are compiled into the frontend bundle, so they are public by design. Do not store secrets there.

---

## 📜 Available Scripts

### Frontend (`frontend/`)

| Script | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the app for production |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across the frontend |

### Backend (`backend/`)

| Script | Description |
|---|---|
| `npm run dev` | Start the API with Node watch mode |
| `npm start` | Start the API in normal mode |
| `npm test` | Run unit and integration tests |
| `npm run lint` | Run ESLint across the backend |
| `npm run format` | Format backend files with Prettier |
| `npm run format:check` | Check formatting without writing changes |

---

## 🧪 Testing

Run the backend test suite:

```bash
cd backend
npm test
```

The suite covers validation, service logic, route behavior, and an integration flow. Tests run without a live database by default. To include the live database test, set `TEST_MONGODB_URI` in your environment before running.

---

## 🚢 Deployment Guide

The project uses **two Vercel projects** built from the same repository.

### Backend Project

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Framework Preset | Other |
| Build / Output | Handled by `backend/vercel.json` |
| Environment | `NODE_ENV=production`, `MONGODB_URI`, `FRONTEND_ORIGIN` |

### Frontend Project

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment | `VITE_API_BASE_URL`, `VITE_SERVICE_ID`, `VITE_TEMPLATE_ID`, `VITE_PUBLIC_KEY` |

### Deployment Notes

- `FRONTEND_ORIGIN` must exactly match the browser origin. Add every domain you use, separated by commas.
- `MONGODB_URI` belongs only in the backend project.
- `VITE_` values are baked into the build, so the frontend must be redeployed after changing them.
- In MongoDB Atlas, allow Vercel network access. Because Vercel IPs change, `0.0.0.0/0` is the usual choice for serverless deployments.
- After deployment, verify:
  - `GET /` returns the running message
  - `GET /api/health` returns `status: ok`
  - `POST /api/v1/certificates/verify` returns `200` for a known student and `404` for an unknown student
  - The frontend `/certificate` form sends its request to the backend URL with no CORS errors

---

## 🔮 Future Improvements

- 🔐 **Admin panel & dashboard** — the `/login` page is in place, and an admin panel is planned next so the institute can manage courses and website content without touching code.
- 📄 **Certificate PDF viewing and download** — verification is live today; the next step is letting a verified student view and download the certificate document.
- 🖼️ Expanding the gallery and course content as new batches and events come in.
- 📊 Verification activity insights for the institute.

---

## 👤 Author

**Abu Fazal**

[![GitHub](https://img.shields.io/badge/GitHub-Abu--Fazal-292A27?style=flat-square&logo=github&logoColor=white)](https://github.com/Abu-Fazal)

---

## 📄 License

No license file is currently included in this repository. All rights reserved unless a license is added.
