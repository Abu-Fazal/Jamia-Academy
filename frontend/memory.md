# Jamia Academy Frontend - memory.md

## Project Technologies

- **Framework**: React 19
- **Build Tool**: Vite 6
- **Language**: JavaScript ES Modules (no TypeScript)
- **Routing**: React Router 7 (createBrowserRouter)
- **Styling**: Tailwind CSS 4
- **Animations**: Framer Motion (motion/react)
- **Icons**: React Icons (Fi, Fa families)
- **State Management**: React useState/useCallback
- **HTTP Requests**: native fetch / axios not used - will use backend API URLs

## Existing Folder Structure (Frontend)

```
frontend/
├── src/
│   ├── main.jsx          ← App root with router
│   ├── app/
│   │   └── App.jsx       ← Routes + Layout
│   ├── pages/
│   │   └── CertificatePage.jsx
│   ├── features/
│   │   └── certificate/
│   │       ├── components/     ← UI components
│   │       ├── data/           ← certificate.data.js, validation.js
│   │       ├── hooks/          ← useCertificateFloatingLabel, useCertificateReducedMotion
│   │       ├── motion/         ← certificate.motion.js (animations)
│   │       └── utils/          ← validation logic
│   ├── shared/               ← Shared components (Navbar, Footer, etc.)
│   └── index.html
├── package.json
├── vite.config.js          ← (if exists)
└── tailwind.config.js      ← (if exists)
```

## Important Frontend Files

| File | Responsibility |
|---|---|
| `src/main.jsx` | Root renderer, router setup, SEO provider |
| `src/app/App.jsx` | Route definitions, Layout wrapper |
| `src/pages/CertificatePage.jsx` | Page container + SEO structured data |
| `src/features/certificate/components/CertificateCard.jsx` | Main form + submission handling |
| `src/features/certificate/components/FormFields.jsx` | Maps fields to inputs |
| `src/features/certificate/components/AnimatedInput.jsx` | Input with floating label + shake on error |
| `src/features/certificate/data/certificate.data.js` | Field definitions, validation messages, button text |
| `src/features/certificate/utils/validation.js` | Field validators (fullName, fatherName, phoneNumber, courseName) |
| `src/features/certificate/components/VerifyButton.jsx` | Submit button with loading state |
| `src/features/certificate/components/GlassContainer.jsx` | Glassmorphism styling |
| `src/features/certificate/components/PageHeading.jsx` | Page title + subtitle |
| `src/features/certificate/components/LoadingSpinner.jsx` | Loading spinner (reduced motion aware) |

## Certificate Form Requirements

- **Full Name** — Required, type: text, pattern: name pattern
- **Father Name** — Required, type: text
- **Course Name** — Required, type: text
- **Phone Number** — Optional, type: tel (CURRENT BUG: type="email")
- API: POST /api/certificates/verify
- Request body: { fullName, fatherName, courseName, phone? }
- Success: Show student name + completed course + congratulations message
- Error: Show student not found or validation error messages
- Never expose: phone number, father name, internal DB IDs in UI

## API Endpoint and Expected Request/Response Behavior

- **Endpoint**: POST `VITE_API_BASE_URL /api/certificates/verify`
- **Request**: { fullName, fatherName, courseName, phone? }
- **Success Response**: { verified: true, data: { fullName, courseName, message } }
- **Error Response**: { verified: false, message: "Not found or error message" }
- **Important**: Do not expose phone or fatherName in success result

## Known Bugs and Limitations

✅ **Resolved**:
1. **certificate.data.js line 76**: `type: "email"` changed to `type: "tel"` for phone input
2. **certificate.data.js line 80**: `required: true` changed to `required: false` for phone (optional field)
3. **validation.js**: Validator renamed from `phoneNumber` to `phone` to match form field name `name: "phone"`; phone is now optional so validator returns empty string if no value entered

⏳ **Still Pending**:
4. **CertificateCard.jsx**: `handleCertificateVerification` function needs to be implemented - will make API call to `POST /api/certificates/verify`
5. **STATUS_MESSAGES**: Generic message "database is connected" - needs updating to show actual verification results
6. **Phone validation pattern**: `/^[6-9]\d{9}$/` is India-specific; since phone is optional, pattern only triggers if user enters value

## Important Implementation Decisions (Updated)

- ✅ Phone number is optional — validator returns "" if empty (no error if user leaves blank)
- ✅ Form field type changed from "email" to "tel" for correct phone input behavior
- ✅ Validator aligned with field name: `phone` instead of `phoneNumber`
- ⏳ API call to backend will be implemented in CertificateCard.jsx handleCertificateVerification function