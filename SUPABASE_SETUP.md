# Supabase Database Setup Instructions

## Step 1: Create Supabase Account and Project

1. Go to [https://supabase.com](https://supabase.com)
2. Sign up for a free account
3. Create a new project:
   - Give it a name (e.g., "PSA QR Scanner")
   - Set a strong database password
   - Choose a region close to your users
   - Click "Create new project"

## Step 2: Set Up the Database Schema

1. In your Supabase dashboard, go to the **SQL Editor**
2. Copy and paste the contents of `supabase-schema.sql` into the editor
3. Click **Run** to create the database table and indexes

## Step 3: Get Your API Credentials

1. In your Supabase dashboard, go to **Settings** > **API**
2. Copy the following credentials:
   - **Project URL** (looks like: `https://your-project.supabase.co`)
   - **anon public** key (the long string under "Project API keys")

## Step 4: Configure the App

1. Open `supabase-config.js`
2. Replace the placeholder values:
   ```javascript
   const SUPABASE_URL = 'https://your-project.supabase.co'; // Your Project URL
   const SUPABASE_ANON_KEY = 'your-anon-public-key-here'; // Your anon public key
   ```

## Step 5: Enable Row Level Security (Optional but Recommended)

The schema already enables RLS with a permissive policy for development. For production, you may want to:

1. Set up proper authentication
2. Create more restrictive policies
3. Add user management

## Step 6: Test the Integration

1. Open your PSA Scanner app
2. You should see "Connected to database" message
3. Scan some PSA cards to test database storage
4. Check your Supabase dashboard > Table Editor to see the data

## Features Enabled with Supabase

✅ **Production-level database** with PostgreSQL  
✅ **Real-time updates** across multiple devices  
✅ **Automatic backups** and scaling  
✅ **Data persistence** across browser sessions  
✅ **Multi-user support** ready for future expansion  
✅ **API-based architecture** for easy integrations  

## Database Schema

The `psa_cards` table includes:
- `psa_id`: Unique PSA card identifier
- `url`: PSA card URL from QR code
- `cost`: Card value from API
- `comments`: Additional notes
- `mode`: 'enter' or 'shipout'
- `shipping_status`: 'scanned', 'prepare_to_ship', 'shipped'
- `tracking_number`: Shipping tracking number
- `carrier`: Shipping carrier (UPS, FedEx, etc.)
- `shipping_to`: Recipient name (e.g., Dyli)
- `created_at` / `updated_at`: Timestamps

## Troubleshooting

- **"Database connection failed"**: Check your URL and API key
- **CORS errors**: Make sure you're using the anon public key, not the service role key
- **RLS errors**: The schema includes permissive policies for development

## Migration from localStorage

The app will automatically fall back to localStorage if Supabase is not available, so existing data is preserved during the transition.