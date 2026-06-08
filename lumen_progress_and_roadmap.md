# Lumen MVP: Progress & Roadmap

Lumen is a personal second brain MVP designed to capture web highlights, documents, and notes, enrich them automatically with summaries, tags, and semantic link connections, and allow users to retrieve their knowledge through semantic search and a cited RAG chat interface.

This document outlines everything built from the start of the project to the current state, followed by what remains to be done.

---

## 1. What We Have Built (Start to Now)

### A. The Backend Brain (FastAPI)
The core memory engine resides in the `backend/` directory and exposes a set of REST endpoints to ingest, embed, search, and converse with user data:
1. **Local Vector Embeddings:**
   - Instead of expensive external API calls, we use the local HuggingFace SentenceTransformer model `all-MiniLM-L6-v2`.
   - Generates compact **384-dimensional** vector embeddings locally to run similarity queries.
2. **Supabase Database Integration:**
   - Table `items`: Stores original content, summary, tags (array), vector embedding (384-dim `pgvector` column), metadata, and timestamp.
   - Table `item_relations`: Stores relational links between notes.
   - Database Function `match_items`: A custom SQL RPC function computing cosine similarity on 384-dim vectors to retrieve relevant nodes.
3. **AI Enrichment Service:**
   - Using **Groq (Llama 3.3)** to generate a 2-sentence summary and 3-5 relevant tags automatically upon save.
4. **Relational Link Detection:**
   - Compares newly ingested items against existing entries. If cosine similarity is above a calibrated threshold (`0.35`), it establishes a bidirectional relation in `item_relations`.
5. **Multi-format File Parser:**
   - Ingests and parses `.pdf` (using `pypdf`), `.docx` (using `python-docx`), `.txt`, and `.md` files, extracting clean text for indexing.
6. **Endpoints:**
   - `POST /save`: Ingests text, creates embedding, summaries, tags, links, and writes to database.
   - `POST /save/file`: Multipart upload endpoint parsing text out of documents and feeding it to the ingestion pipeline.
   - `POST /search`: Ingests queries, generates a search embedding, runs pgvector similarity search, and filters results.
   - `POST /chat`: Grounded RAG endpoint retrieving top matching cards as context, prompting Groq with strict citation instructions, and returning answers with inline citations (e.g. `[1]`, `[2]`).

---

### B. The Capture Mechanism (Chrome Extension)
Located in `/extension`, a Manifest V3 browser extension allows friction-free data capture:
1. **Quick Notes Popup:** A popup window to quickly type text and save it to the local brain.
2. **Context Menu Selection Clipper:** Highlight any text on any webpage, right-click, and click **"Save highlight to Lumen"** to ingest it.
3. **Metadata Extraction:** Automatically extracts page details (URL, title, timestamp) and sends them to the backend.
4. **In-Page Feedback:** Renders success or error slide-in toasts in the corner of the browser window.

---

### C. The Frontend Face (Next.js & React)
A Next.js dashboard located in `/frontend/` providing a premium, glassmorphic dark-mode interface:
1. **Supabase Authentication:** Full client-side email/password sign-in and sign-up portal.
2. **Knowledge Inbox Feed:**
   - **Ingestion Panel:** Quick-note textbox and a Drag-and-Drop file dropzone for document uploads.
   - **Chronological Cards Grid:** Live feed of saved cards showing AI summaries, source origins (domain names/filenames), timestamps, tags, and semantic link counts.
3. **Detail Side Drawer Panel:**
   - Slide-out details displaying full text, metadata origin, AI summary, tags, and clickable cards of all semantically linked nodes.
4. **Semantic Search Bar:**
   - Real-time debounced search input triggering the vector search engine and updating the cards grid.
5. **Brain Chat Interface:**
   - Conversational AI Q&A window with suggestion chips.
   - **Interactive Inline Citations:** Citation markers `[1]`, `[2]` are rendered as clickable buttons that instantly open the cited source node in the side drawer.
6. **"Ask This Collection" Scoping:**
   - A dropdown menu to select a tag (e.g., `#startup-ideas`), constraining both semantic search and chat queries to items carrying that tag.

---

### D. Repository & Infrastructure
- The local Git repository has been configured and pushed to:
  `https://github.com/nirbhaysagar/lumenprod.git`
- Code has been fully synchronized on the `main` branch.

---

## 2. What Is Left to Do (Phase 5: Payments & Deployment)

The remaining work centers around turning the MVP into a commercial SaaS application and deploying it to production:

### A. Stripe Billing Integration
To monetize the second brain with a $15/month subscription tier:
1. **Database Schema:**
   - Create a `user_subscriptions` table in Supabase to track Stripe customer ID, subscription ID, status (`active`, `inactive`, etc.), and timestamps.
2. **Stripe SDK & Environment Variables:**
   - Install `stripe` library in the Python backend.
   - Configure Stripe secret key, webhook secret, price ID, and frontend URL in `.env`.
3. **Billing Endpoints:**
   - `POST /stripe/create-checkout-session`: Generates a subscription checkout URL.
   - `POST /stripe/webhook`: Processes webhook updates from Stripe (e.g., payment success, subscription cancel/update) and records them in the database.
   - `GET /stripe/subscription-status`: Retrieves subscription status for the frontend.
4. **Mock Stripe Mode:**
   - A developer-friendly fallback mode that auto-activates if Stripe keys are missing, rendering a simulated payment screen to test the billing flow locally without Stripe credentials.

### B. Endpoint & Frontend Protection
1. **Auth JWT Validation:**
   - Retrieve Supabase session token in FastAPI `Authorization` headers.
   - Query Supabase API `auth.get_user()` to verify request authenticity.
2. **Backend Subscription Guards:**
   - Protect `/search` and `/chat` endpoints. If the authenticated user does not have an active record in `user_subscriptions`, return a `403 Forbidden` response.
3. **Frontend Locks:**
   - Query subscription status in Next.js on login/load.
   - **Locked Chat View:** If unsubscribed, replace the chat area with a premium unlock screen featuring benefits, pricing, and a "Subscribe Now" button.
   - **Locked Search Bar:** Disable the semantic search input and display a lock icon or badge directing users to upgrade.

### C. Production Deployment
1. **Frontend Hosting:**
   - Deploy Next.js to Vercel.
   - Configure production Supabase env variables on Vercel.
2. **Backend Hosting:**
   - Deploy the FastAPI application to Railway, Render, or Fly.io.
   - Configure environment keys (Supabase, Groq, Stripe) on the host platform.
3. **Extension Configuration:**
   - Update Chrome Extension `manifest.json` host permissions to match the production backend API URL.
