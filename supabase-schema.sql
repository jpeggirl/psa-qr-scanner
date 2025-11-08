-- PSA Cards Database Schema for Supabase
-- Run this in your Supabase SQL Editor

-- Create the psa_cards table
CREATE TABLE IF NOT EXISTS psa_cards (
    id BIGSERIAL PRIMARY KEY,
    psa_id VARCHAR(50) UNIQUE NOT NULL,
    url TEXT NOT NULL,
    cost DECIMAL(10,2),
    comments TEXT,
    mode VARCHAR(20) NOT NULL DEFAULT 'enter', -- 'enter' or 'shipout'
    shipping_status VARCHAR(30) NOT NULL DEFAULT 'scanned', -- 'scanned', 'prepare_to_ship', 'shipped', 'delivered'
    selected_for_shipping BOOLEAN DEFAULT FALSE,
    tracking_number VARCHAR(100),
    shipped_date TIMESTAMPTZ,
    carrier VARCHAR(50),
    shipping_to VARCHAR(100), -- Who the cards are being shipped to
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create an index on psa_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_psa_cards_psa_id ON psa_cards(psa_id);

-- Create an index on shipping_status for filtering
CREATE INDEX IF NOT EXISTS idx_psa_cards_shipping_status ON psa_cards(shipping_status);

-- Create an index on mode for filtering
CREATE INDEX IF NOT EXISTS idx_psa_cards_mode ON psa_cards(mode);

-- Create a function to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create a trigger to automatically update updated_at
CREATE TRIGGER update_psa_cards_updated_at 
    BEFORE UPDATE ON psa_cards 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS)
ALTER TABLE psa_cards ENABLE ROW LEVEL SECURITY;

-- Create a policy that allows all operations for now
-- In production, you might want to restrict this based on user authentication
CREATE POLICY "Enable all operations for all users" ON psa_cards
    FOR ALL USING (true)
    WITH CHECK (true);

-- Optional: Create a view for easier querying of recent cards
CREATE OR REPLACE VIEW recent_psa_cards AS
SELECT 
    id,
    psa_id,
    url,
    cost,
    comments,
    mode,
    shipping_status,
    tracking_number,
    carrier,
    shipped_date,
    created_at,
    updated_at
FROM psa_cards
ORDER BY created_at DESC;