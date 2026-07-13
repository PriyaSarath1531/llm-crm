# AI-First CRM: HCP Module - Log Interaction Screen

A premium, AI-first Customer Relationship Management (CRM) system module focused on Healthcare Professionals (HCPs) and optimized for medical sales representatives. This application features a **Log Interaction Screen** with a dual-pane layout: a conversational chat assistant on the left panel and a structured, real-time synchronized form on the right panel.

---

## Tech Stack

*   **Frontend**: React (Vite) + Redux Toolkit (for state management) + Vanilla CSS (Glassmorphism & Medical Tech aesthetics) + Google Inter Font + Lucide Icons.
*   **Backend**: Python + FastAPI + SQLite (utilizing SQLAlchemy for clean migrations and PostgreSQL/MySQL compatibility).
*   **AI Agent Framework**: LangGraph (managing workflow transitions).
*   **LLMs**: Groq API integration (`gemma2-9b-it` for main execution & `llama-3.3-70b-versatile` for context). Includes a robust rule-based analyzer fallback if no API key is present.

---

## Architectural Workflow

1.  **Dual Logging Screen**: Sales representatives can log meetings by either filling in the structured form manually or simply typing a conversational summary in the AI chat assistant (e.g., *"Met Dr. Sarah today and discussed safety and efficacy profiles of Cardiox. Scheduled a follow up meeting next week."*).
2.  **LangGraph State Sync**: The LangGraph state graph receives the latest message, chat history, and current form draft. It extracts details and updates the form in the React store in real-time, asking clarifying questions for missing details.
3.  **Real-Time Redux Binding**: Every field update made by the AI updates the Redux store, reflecting changes instantly on the form. Manual changes on the form are also synced back to the agent context.
4.  **Database Storage**: Clicking "Log Interaction" or telling the agent to "save" saves the structured record (including extracted topics and follow-up action checklists) in the SQLite database.

---

## LangGraph AI Agent & Tools

The LangGraph agent manages interaction logs, parses unstructured conversations, fills form fields, and triggers database mutations.

### The 5 Agent Tools

1.  **`log_interaction_tool` [Required]**: Receives parsed meeting variables (HCP ID, date, channel, notes, summary, sentiment, topics, follow_up checklist items) and inserts them into the database. If notes are raw, the tool runs Groq (`gemma2-9b-it`) to summarize the discussion, extract topics, analyze sentiment, and define action due dates before saving.
2.  **`edit_interaction_tool` [Required]**: Modifies an existing logged interaction by ID in the database. Supports updating notes, channel, summary, sentiment, and replacing associated discussion topics and follow-up lists.
3.  **`search_hcp_tool`**: Searches the HCP database directory by name, specialty, or clinic name (e.g., searching for "Sarah" or "Cardiology" to bind logs).
4.  **`get_hcp_history_tool`**: Retrieves the context of past meetings, active follow-ups, and notes for a specific HCP to prepare the representative.
5.  **`schedule_follow_up_tool`**: Adds a task or action checklist item associated with an HCP, prompting due dates and sync.

---

## Project Structure

```
├── backend/
│   ├── app/
│   │   ├── agent.py         # LangGraph workflow, nodes, and state graph compiler
│   │   ├── config.py        # Environmental settings (Groq key, SQLite DB)
│   │   ├── database.py      # SQLAlchemy engine configuration
│   │   ├── main.py          # FastAPI application routing
│   │   ├── models.py        # Database models (HCP, Interaction, Topics, FollowUps)
│   │   ├── schemas.py       # Pydantic data schemas
│   │   ├── seed.py          # Auto-seeder database script
│   │   └── tools.py         # The 5 sales tools (Log, Edit, Search, History, Schedule)
│   └── requirements.txt     # Backend Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatInterface.jsx   # Conversational log chat panel
│   │   │   ├── DashboardHeader.jsx  # HCP directory selector & status metrics
│   │   │   ├── InteractionList.jsx # Past meeting list with "Edit" triggers
│   │   │   └── StructuredForm.jsx  # Form fields, topics, follow-up checklist
│   │   ├── store/
│   │   │   ├── store.js            # Redux store configure
│   │   │   ├── chatSlice.js        # Chat history state
│   │   │   ├── hcpSlice.js         # HCP directory state
│   │   │   └── interactionSlice.js # Form draft and submission state
│   │   ├── App.jsx          # Main layout visual wrapper
│   │   ├── index.css        # Premium CSS variables, typography, and styles
│   │   └── main.jsx         # App bootstrapping
│   ├── index.html           # HTML template
│   ├── package.json         # Node packaging details
│   └── vite.config.js       # Vite build configurations
└── run.bat                  # Orchestrated full-stack launcher script
```

---

## How to Run the Application

### Prerequisites
*   Node.js (v18+)
*   Python (3.11+)

### Option 1: Automated Run (Windows)
Double-click the `run.bat` script in the root directory. This will start the FastAPI backend server (port 8000) and the Vite frontend dev server (port 5173) in separate command prompts automatically.

### Option 2: Manual Run

#### 1. Start the Backend
1.  Navigate to the `backend/` directory:
    ```bash
    cd backend
    ```
2.  Activate the virtual environment:
    ```bash
    # Windows Command Prompt / PowerShell
    .\venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  (Optional) Set your Groq API key:
    ```bash
    # Set environment variable (or write to .env file in backend directory)
    set GROQ_API_KEY=gsk_your_groq_api_token
    ```
5.  Start the FastAPI server (it auto-creates and seeds the database):
    ```bash
    uvicorn app.main:app --reload --port 8000
    ```

#### 2. Start the Frontend
1.  Navigate to the `frontend/` directory:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Launch the development server:
    ```bash
    npm run dev
    ```
4.  Open [http://localhost:5173](http://localhost:5173) in your browser.
