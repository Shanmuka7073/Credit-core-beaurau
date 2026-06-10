# **App Name**: Vigil Credit

## Core Features:

- Local Bureau-specific Engine: Rule-based rule tool using pre-defined regex patterns and bureaucratic-specific logic to parse CIBIL, CRIF, Experian, and Equifax structures.
- Zero-Transfer Document Processor: Integrated pdfjs-dist and local filesystem-first loading to parse multi-page financial documents without server upload.
- Client-Side OCR Core: Offline Tesseract.js implementation for character recognition from JPG, PNG, and scanned PDF inputs directly in the browser threads.
- Local Analytics Dashboard: Instant visualization of Credit Score, DPD risk heatmaps, and credit utilization graphs processed via on-device calculations.
- Risk & Eligibility Suite: Automatic calculation of FOIR, vintage analysis, and enquiry risk using algorithmic scoring instead of external APIs.
- Confidence Logic & Validation: Interactive UI highlighting specific fields with lower extraction confidence scores, allowing users to manually verify parsed values.
- Structured JSON Export: Export clean, standard schemas of the extracted financial data and error logs directly to the user's local machine.

## Style Guidelines:

- Primary color: Electric Slate (#5e81f4), evoking precision and technical trust.
- Background: Deep Ink Navy (#131721), chosen for a secure, dark-themed, privacy-first user experience.
- Accent: Arctic Cyan (#3bc0e3), providing high-contrast for risk analysis alerts and primary action items.
- Headline font: 'Space Grotesk' for a high-tech, engineered look; Body font: 'Inter' for clean, dense data grid readability.
- Focused, distraction-free bento-box dashboard emphasizing clear separation of 'Account Summary' and 'Account Lists' sections.
- Minimal, mono-weight geometric icons representing shielding, magnifying, and data structuring.
- Staccato data-load transitions and status-shimmering indicators for heavy client-side processing phases.