# AQI Oracle — Authentication + Per-user Chat History

This version adds:

- Supabase email/password authentication
- Per-user chat sessions stored in Supabase Postgres
- Row Level Security so users can only access their own chats
- Protected `/api/chat` endpoint on Render using Supabase JWT validation
- Chat history stays after refresh/login because it is stored in Supabase

## 1. Create free Supabase project

1. Go to Supabase and create a free project.
2. Open **SQL Editor**.
3. Paste and run the contents of `supabase_schema.sql`.
4. Go to **Project Settings → API** and copy:
   - Project URL
   - anon public key
   - service_role key

## 2. Configure frontend

Open `docs/index.html` and replace:

```js
const SUPABASE_URL = 'PASTE_YOUR_SUPABASE_PROJECT_URL_HERE';
const SUPABASE_ANON_KEY = 'PASTE_YOUR_SUPABASE_ANON_KEY_HERE';
const API_URL = 'https://aqi-chatbot.onrender.com/api/chat';
```

Use your Supabase project URL and anon key. Keep the anon key public; it is safe for frontend usage when RLS is enabled.

## 3. Configure Render backend environment variables

In Render → your service → Environment, add:

```env
DATABRICKS_TOKEN=your_databricks_token
DATABRICKS_ENDPOINT=https://your-workspace.cloud.databricks.com/serving-endpoints/your-endpoint/invocations
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_keep_secret
```

Do not expose the service role key in GitHub Pages or frontend code.

## 4. Install and run locally

```bash
npm install
npm start
```

Then open:

```text
http://localhost:3000
```

## 5. Deploy

- Push this project to GitHub.
- Render will run `npm install` and `npm start`.
- GitHub Pages can serve the `docs` folder.

## Important notes

- `supabase_schema.sql` enables RLS policies for safe per-user isolation.
- The backend verifies the Supabase access token before calling Databricks.
- Chat sessions and messages are saved in Supabase, not localStorage.
- If signup asks for email confirmation, confirm your email before logging in.
