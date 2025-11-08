// Supabase Configuration
// Replace these with your actual Supabase project credentials

const SUPABASE_URL ='https://txlnlgsytlgaqnosuoch.supabase.co'; 
const SUPABASE_ANON_KEY ='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR4bG5sZ3N5dGxnYXFub3N1b2NoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDM2NjQxNjAsImV4cCI6MjA1OTI0MDE2MH0.43123VDb86fRmxYZenc3AbOOfBbVVL65-G7Zl6Y5RLQ';

// Initialize Supabase client
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Database service class for PSA Cards
class PSADatabase {
    constructor() {
        this.client = supabase;
        this.tableName = 'psa_cards';
    }

    // Get all PSA cards
    async getAllCards() {
        try {
            const { data, error } = await this.client
                .from(this.tableName)
                .select('*')
                .order('created_at', { ascending: false });
            
            if (error) throw error;
            return this.transformFromDatabase(data || []);
        } catch (error) {
            console.error('Error fetching cards:', error);
            throw error;
        }
    }

    // Add a new PSA card
    async addCard(cardData) {
        try {
            const dbCard = this.transformToDatabase(cardData);
            const { data, error } = await this.client
                .from(this.tableName)
                .insert([dbCard])
                .select()
                .single();
            
            if (error) throw error;
            return this.transformFromDatabase([data])[0];
        } catch (error) {
            console.error('Error adding card:', error);
            throw error;
        }
    }

    // Update an existing PSA card
    async updateCard(psaId, updates) {
        try {
            const dbUpdates = this.transformToDatabase(updates);
            const { data, error } = await this.client
                .from(this.tableName)
                .update(dbUpdates)
                .eq('psa_id', psaId)
                .select()
                .single();
            
            if (error) throw error;
            return this.transformFromDatabase([data])[0];
        } catch (error) {
            console.error('Error updating card:', error);
            throw error;
        }
    }

    // Delete a PSA card
    async deleteCard(psaId) {
        try {
            const { error } = await this.client
                .from(this.tableName)
                .delete()
                .eq('psa_id', psaId);
            
            if (error) throw error;
            return true;
        } catch (error) {
            console.error('Error deleting card:', error);
            throw error;
        }
    }

    // Get cards by shipping status
    async getCardsByStatus(status) {
        try {
            const { data, error } = await this.client
                .from(this.tableName)
                .select('*')
                .eq('shipping_status', status)
                .order('created_at', { ascending: false });
            
            if (error) throw error;
            return this.transformFromDatabase(data || []);
        } catch (error) {
            console.error('Error fetching cards by status:', error);
            throw error;
        }
    }

    // Get cards by mode (enter/shipout)
    async getCardsByMode(mode) {
        try {
            const { data, error } = await this.client
                .from(this.tableName)
                .select('*')
                .eq('mode', mode)
                .order('created_at', { ascending: false });
            
            if (error) throw error;
            return this.transformFromDatabase(data || []);
        } catch (error) {
            console.error('Error fetching cards by mode:', error);
            throw error;
        }
    }

    // Clear all cards (use with caution)
    async clearAllCards() {
        try {
            const { error } = await this.client
                .from(this.tableName)
                .delete()
                .neq('id', 0); // Delete all records
            
            if (error) throw error;
            return true;
        } catch (error) {
            console.error('Error clearing all cards:', error);
            throw error;
        }
    }

    // Transform data from frontend format to database format
    transformToDatabase(cardData) {
        return {
            psa_id: cardData.id,
            url: cardData.url,
            cost: cardData.cost ? parseFloat(cardData.cost) : null,
            comments: cardData.comments || null,
            mode: cardData.mode || 'enter',
            shipping_status: cardData.shippingStatus || 'scanned',
            selected_for_shipping: cardData.selectedForShipping || false,
            tracking_number: cardData.trackingNumber || null,
            shipped_date: cardData.shippedDate || null,
            carrier: cardData.carrier || null,
            shipping_to: cardData.shippingTo || null
        };
    }

    // Transform data from database format to frontend format
    transformFromDatabase(dbCards) {
        return dbCards.map(dbCard => ({
            id: dbCard.psa_id,
            url: dbCard.url,
            cost: dbCard.cost ? dbCard.cost.toString() : '',
            comments: dbCard.comments || '',
            mode: dbCard.mode || 'enter',
            shippingStatus: dbCard.shipping_status || 'scanned',
            selectedForShipping: dbCard.selected_for_shipping || false,
            trackingNumber: dbCard.tracking_number || '',
            shippedDate: dbCard.shipped_date || null,
            carrier: dbCard.carrier || '',
            shippingTo: dbCard.shipping_to || '',
            timestamp: dbCard.created_at,
            dbId: dbCard.id // Keep database ID for reference
        }));
    }

    // Subscribe to real-time changes
    subscribeToChanges(callback) {
        const subscription = this.client
            .channel('psa_cards_changes')
            .on('postgres_changes', 
                { 
                    event: '*', 
                    schema: 'public', 
                    table: this.tableName 
                }, 
                callback
            )
            .subscribe();

        return subscription;
    }

    // Unsubscribe from real-time changes
    unsubscribe(subscription) {
        this.client.removeChannel(subscription);
    }
}

// Export the database instance
window.PSADatabase = PSADatabase;