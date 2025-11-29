class PSAScanner {
    constructor() {
        this.psaIds = [];
        this.pendingPSAData = null;
        this.currentView = 'scanner'; // 'scanner', 'shipping', 'history'
        this.selectedCards = new Set();
        this.database = null;
        this.isLoading = false;
        this.initializeElements();
        this.bindEvents();
        this.initializeDatabase();
    }

    async initializeDatabase() {
        try {
            // Debug logging
            console.log('Checking Supabase availability...');
            console.log('window.supabase:', typeof window.supabase);
            console.log('window.PSADatabase:', typeof window.PSADatabase);
            
            // Wait for Supabase to be available
            if (typeof window.supabase === 'undefined' || typeof window.PSADatabase === 'undefined') {
                console.warn('Supabase not available, falling back to localStorage');
                this.psaIds = this.loadPSAIdsFromLocalStorage();
                this.updateUI();
                return;
            }

            this.database = new window.PSADatabase();
            
            // Load existing data from database
            await this.loadPSAIdsFromDatabase();
            
            // Set up real-time subscriptions
            this.setupRealtimeSubscription();
            
            this.showStatus('Connected to database', 'success');
        } catch (error) {
            console.error('Database initialization failed:', error);
            this.showStatus('Database connection failed, using local storage', 'error');
            this.psaIds = this.loadPSAIdsFromLocalStorage();
        }
        
        this.updateUI();
    }

    initializeElements() {
        this.cameraInput = document.getElementById('camera-input');
        this.fileInput = document.getElementById('file-input');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.previewContainer = document.getElementById('preview-container');
        this.psaList = document.getElementById('psa-list');
        this.countSpan = document.getElementById('count');
        this.selectionCounter = document.getElementById('selection-counter');
        this.selectedCountSpan = document.getElementById('selected-count');
        this.clearBtn = document.getElementById('clear-btn');
        this.exportBtn = document.getElementById('export-btn');
        this.statusMessage = document.getElementById('status-message');
        this.loadingOverlay = document.getElementById('loading-overlay');
        this.loadingText = document.getElementById('loading-text');
        this.additionalInfo = document.getElementById('additional-info');
        this.costInput = document.getElementById('cost-input');
        this.commentsInput = document.getElementById('comments-input');
        this.saveInfoBtn = document.getElementById('save-info-btn');
        this.cancelInfoBtn = document.getElementById('cancel-info-btn');
        
        // Navigation elements
        this.scannerViewBtn = document.getElementById('scanner-view-btn');
        this.shippingViewBtn = document.getElementById('shipping-view-btn');
        this.historyViewBtn = document.getElementById('history-view-btn');
        
        // Action buttons
        this.updatePricesBtn = document.getElementById('update-prices-btn');
        this.selectAllBtn = document.getElementById('select-all-btn');
        this.deleteSelectedBtn = document.getElementById('delete-selected-btn');
        this.enterInventoryBtn = document.getElementById('enter-inventory-btn');
        this.shipOutBtn = document.getElementById('ship-out-btn');
        this.shippingSection = document.getElementById('shipping-section');
        this.historySection = document.getElementById('history-section');
        this.scannerSection = document.getElementById('scanner-section');
        this.shippingList = document.getElementById('shipping-list');
        this.historyList = document.getElementById('history-list');
        this.shippingCount = document.getElementById('shipping-count');
        this.historyCount = document.getElementById('history-count');
        
        // Shipping modal elements
        this.shippingModal = document.getElementById('shipping-modal');
        this.closeModal = document.getElementById('close-modal');
        this.shippingToInput = document.getElementById('shipping-to-input');
        this.trackingInput = document.getElementById('tracking-input');
        this.carrierSelect = document.getElementById('carrier-select');
        this.confirmShippingBtn = document.getElementById('confirm-shipping-btn');
        this.cancelShippingBtn = document.getElementById('cancel-shipping-btn');
        this.selectedCardsInfo = document.getElementById('selected-cards-info');
        
        // Shipping view buttons
        this.shippingSelectAllBtn = document.getElementById('shipping-select-all-btn');
        this.shipNowBtn = document.getElementById('ship-now-btn');
        this.removeFromShippingBtn = document.getElementById('remove-from-shipping-btn');
        this.exportHistoryBtn = document.getElementById('export-history-btn');
    }

    bindEvents() {
        this.cameraInput.addEventListener('change', (e) => this.handleImageUpload(e));
        this.fileInput.addEventListener('change', (e) => this.handleImageUpload(e));
        this.clearBtn.addEventListener('click', () => this.clearAllPSAIds());
        this.exportBtn.addEventListener('click', () => this.exportToCSV());
        this.updatePricesBtn.addEventListener('click', () => this.updateMissingPrices());
        this.saveInfoBtn.addEventListener('click', () => this.saveCardInfo());
        this.cancelInfoBtn.addEventListener('click', () => this.cancelCardInfo());
        
        // Navigation events
        this.scannerViewBtn.addEventListener('click', () => this.switchView('scanner'));
        this.shippingViewBtn.addEventListener('click', () => this.switchView('shipping'));
        this.historyViewBtn.addEventListener('click', () => this.switchView('history'));
        
        // Card selection events
        this.selectAllBtn.addEventListener('click', () => this.selectAllCards());
        this.deleteSelectedBtn.addEventListener('click', () => this.deleteSelectedCards());
        this.enterInventoryBtn.addEventListener('click', () => this.enterSelectedToInventory());
        this.shipOutBtn.addEventListener('click', () => this.shipOutSelected());
        
        // Shipping events
        this.shippingSelectAllBtn.addEventListener('click', () => this.selectAllCards());
        this.shipNowBtn.addEventListener('click', () => this.showShippingModal());
        this.removeFromShippingBtn.addEventListener('click', () => this.removeFromShipping());
        this.exportHistoryBtn.addEventListener('click', () => this.exportShippingHistory());
        
        // Modal events
        this.closeModal.addEventListener('click', () => this.hideShippingModal());
        this.confirmShippingBtn.addEventListener('click', () => this.confirmShipping());
        this.cancelShippingBtn.addEventListener('click', () => this.hideShippingModal());
        
        // Delegate card checkbox events
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('card-checkbox')) {
                this.handleCardSelection(e);
            }
        });
        
        // Close modal when clicking outside
        this.shippingModal.addEventListener('click', (e) => {
            if (e.target === this.shippingModal) {
                this.hideShippingModal();
            }
        });
    }

    
    // Navigation methods
    switchView(viewName) {
        this.currentView = viewName;
        
        // Update nav button states
        document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`${viewName}-view-btn`).classList.add('active');
        
        // Show/hide sections
        this.scannerSection.style.display = viewName === 'scanner' ? 'block' : 'none';
        this.shippingSection.style.display = viewName === 'shipping' ? 'block' : 'none';
        this.historySection.style.display = viewName === 'history' ? 'block' : 'none';
        
        // Update the appropriate view
        this.updateUI();
    }
    
    // Card selection methods
    handleCardSelection(event) {
        const index = parseInt(event.target.dataset.index);
        if (event.target.checked) {
            this.selectedCards.add(index);
        } else {
            this.selectedCards.delete(index);
        }
        this.updateUI();
        this.updateSelectionCounter();
    }
    
    selectAllCards() {
        if (this.currentView === 'scanner') {
            // Select ALL scanned cards (not just visible ones)
            const scannedCards = this.psaIds
                .map((item, index) => ({ item, index }))
                .filter(({ item }) => item.shippingStatus === 'scanned');
            
            if (this.selectedCards.size === scannedCards.length) {
                // If all are selected, deselect all
                this.selectedCards.clear();
            } else {
                // Select all eligible cards
                this.selectedCards.clear(); // Clear first to avoid duplicates
                scannedCards.forEach(({ index }) => this.selectedCards.add(index));
            }
        } else if (this.currentView === 'shipping') {
            // Select all cards ready to ship
            const shippingCards = this.psaIds
                .map((item, index) => ({ item, index }))
                .filter(({ item }) => item.shippingStatus === 'prepare_to_ship');
            
            if (this.selectedCards.size === shippingCards.length) {
                this.selectedCards.clear();
            } else {
                this.selectedCards.clear(); // Clear first to avoid duplicates
                shippingCards.forEach(({ index }) => this.selectedCards.add(index));
            }
        }
        this.updateUI();
        this.updateSelectionCounter();
    }
    
    updateSelectionCounter() {
        if (this.selectedCards.size > 0) {
            this.selectedCountSpan.textContent = this.selectedCards.size;
            this.selectionCounter.style.display = 'block';
        } else {
            this.selectionCounter.style.display = 'none';
        }
    }
    
    // Shipping workflow methods
    async prepareSelectedCardsForShipping() {
        if (this.selectedCards.size === 0) {
            this.showStatus('Please select at least one card to prepare for shipping', 'error');
            return;
        }
        
        try {
            this.setLoading(true);
            let movedCount = 0;
            
            for (const index of this.selectedCards) {
                if (this.psaIds[index] && this.psaIds[index].mode === 'shipout') {
                    const psaId = this.psaIds[index].id;
                    const updates = { shippingStatus: 'prepare_to_ship' };
                    
                    if (this.database) {
                        await this.updatePSAIdInDatabase(psaId, updates);
                    }
                    
                    this.psaIds[index].shippingStatus = 'prepare_to_ship';
                    movedCount++;
                }
            }
            
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            this.selectedCards.clear();
            this.updateUI();
            this.showStatus(`${movedCount} card(s) prepared for shipping`, 'success');
        } catch (error) {
            console.error('Error preparing cards for shipping:', error);
            this.showStatus('Error preparing cards for shipping', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    async deleteSelectedCards() {
        if (this.selectedCards.size === 0) {
            this.showStatus('Please select at least one card to delete', 'error');
            return;
        }
        
        const selectedCount = this.selectedCards.size;
        if (!confirm(`Are you sure you want to delete ${selectedCount} selected card(s)? This action cannot be undone.`)) {
            return;
        }
        
        try {
            this.setLoading(true, 'Deleting selected cards...');
            
            const selectedIndices = Array.from(this.selectedCards).sort((a, b) => b - a); // Sort in descending order
            
            for (const index of selectedIndices) {
                if (this.psaIds[index]) {
                    const psaId = this.psaIds[index].id;
                    
                    if (this.database) {
                        await this.deletePSAIdFromDatabase(psaId);
                    }
                    
                    this.psaIds.splice(index, 1);
                }
            }
            
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            this.selectedCards.clear();
            this.updateUI();
            this.updateSelectionCounter();
            this.showStatus(`${selectedCount} card(s) deleted successfully`, 'success');
        } catch (error) {
            console.error('Error deleting selected cards:', error);
            this.showStatus('Error deleting cards', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    async enterSelectedToInventory() {
        if (this.selectedCards.size === 0) {
            this.showStatus('Please select at least one card to enter into inventory', 'error');
            return;
        }
        
        try {
            this.setLoading(true, 'Moving cards to inventory...');
            let movedCount = 0;
            
            for (const index of this.selectedCards) {
                if (this.psaIds[index] && this.psaIds[index].shippingStatus === 'scanned') {
                    const psaId = this.psaIds[index].id;
                    const updates = { status: 'inventory' };
                    
                    if (this.database) {
                        await this.updatePSAIdInDatabase(psaId, updates);
                    }
                    
                    this.psaIds[index].status = 'inventory';
                    movedCount++;
                }
            }
            
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            this.selectedCards.clear();
            this.updateUI();
            this.updateSelectionCounter();
            this.showStatus(`${movedCount} card(s) moved to inventory`, 'success');
        } catch (error) {
            console.error('Error moving cards to inventory:', error);
            this.showStatus('Error moving cards to inventory', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    async shipOutSelected() {
        if (this.selectedCards.size === 0) {
            this.showStatus('Please select at least one card to prepare for shipping', 'error');
            return;
        }
        
        try {
            this.setLoading(true, 'Moving cards to shipping...');
            let movedCount = 0;
            
            for (const index of this.selectedCards) {
                if (this.psaIds[index] && this.psaIds[index].shippingStatus === 'scanned') {
                    const psaId = this.psaIds[index].id;
                    const updates = { shippingStatus: 'prepare_to_ship' };
                    
                    if (this.database) {
                        await this.updatePSAIdInDatabase(psaId, updates);
                    }
                    
                    this.psaIds[index].shippingStatus = 'prepare_to_ship';
                    movedCount++;
                }
            }
            
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            this.selectedCards.clear();
            this.updateUI();
            this.updateSelectionCounter();
            this.showStatus(`${movedCount} card(s) prepared for shipping`, 'success');
        } catch (error) {
            console.error('Error preparing cards for shipping:', error);
            this.showStatus('Error preparing cards for shipping', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    async updateMissingPrices() {
        // Find cards without prices
        const cardsWithoutPrices = this.psaIds.filter(item => !item.cost || item.cost === '');
        
        if (cardsWithoutPrices.length === 0) {
            this.showStatus('All cards already have prices!', 'info');
            return;
        }
        
        if (!confirm(`Update prices for ${cardsWithoutPrices.length} cards without values? This may take a moment.`)) {
            return;
        }
        
        try {
            this.setLoading(true, `Updating prices for ${cardsWithoutPrices.length} cards...`);
            let updatedCount = 0;
            let failedCount = 0;
            
            for (let i = 0; i < cardsWithoutPrices.length; i++) {
                const card = cardsWithoutPrices[i];
                const cardIndex = this.psaIds.indexOf(card);
                
                try {
                    // Update progress in the loading overlay
                    this.loadingText.textContent = `Updating prices: ${i + 1}/${cardsWithoutPrices.length} - PSA ID ${card.id}...`;
                    
                    // Fetch price from API
                    const response = await fetch('https://api-pull.gacha.game/api/admin/inventory/analyze-single-psa', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-admin-password': 'nervu2-mEbdyb-xerxev'
                        },
                        body: JSON.stringify({ psaId: card.id })
                    });
                    
                    if (response.ok) {
                        const psaData = await response.json();
                        const newPrice = psaData.value ? `${psaData.value}` : '';
                        const newComments = `API Data: Status: ${psaData.status || 'N/A'}, NFT ID: ${psaData.nftId || 'N/A'}, Owner: ${psaData.owner || 'N/A'}`;
                        
                        // Update the card
                        const updates = {
                            cost: newPrice,
                            comments: newComments
                        };
                        
                        if (this.database) {
                            await this.updatePSAIdInDatabase(card.id, updates);
                        }
                        
                        // Update local array
                        this.psaIds[cardIndex].cost = newPrice;
                        this.psaIds[cardIndex].comments = newComments;
                        
                        if (newPrice) {
                            updatedCount++;
                        }
                    } else {
                        failedCount++;
                        console.warn(`Failed to fetch price for PSA ID ${card.id}: ${response.status}`);
                    }
                } catch (error) {
                    failedCount++;
                    console.error(`Error updating price for PSA ID ${card.id}:`, error);
                }
                
                // Small delay to avoid overwhelming the API
                if (i < cardsWithoutPrices.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            }
            
            // Save to localStorage if not using database
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            // Update UI
            this.updateUI();
            
            // Show final result
            let message = `Price update complete! Updated: ${updatedCount}`;
            if (failedCount > 0) {
                message += `, Failed: ${failedCount}`;
            }
            this.showStatus(message, updatedCount > 0 ? 'success' : 'error');
            
        } catch (error) {
            console.error('Error during bulk price update:', error);
            this.showStatus('Error updating prices', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    removeFromShipping() {
        const shippingCards = this.getShippingCards();
        const selectedIndices = Array.from(this.selectedCards)
            .filter(index => this.psaIds[index] && this.psaIds[index].shippingStatus === 'prepare_to_ship');
        
        if (selectedIndices.length === 0) {
            this.showStatus('Please select cards to remove from shipping', 'error');
            return;
        }
        
        selectedIndices.forEach(index => {
            this.psaIds[index].shippingStatus = 'scanned';
        });
        
        this.selectedCards.clear();
        this.savePSAIds();
        this.updateUI();
        this.showStatus(`${selectedIndices.length} card(s) removed from shipping`, 'success');
    }
    
    showShippingModal() {
        const shippingCards = this.getShippingCards();
        if (shippingCards.length === 0) {
            this.showStatus('No cards ready to ship', 'error');
            return;
        }
        
        // Show selected cards info
        this.selectedCardsInfo.innerHTML = `
            <h4>Cards to Ship (${shippingCards.length}):</h4>
            <ul>
                ${shippingCards.map(card => `<li>PSA ID: ${card.id} - $${card.cost || 'N/A'}</li>`).join('')}
            </ul>
        `;
        
        this.shippingModal.style.display = 'flex';
        this.trackingInput.focus();
    }
    
    hideShippingModal() {
        this.shippingModal.style.display = 'none';
        this.shippingToInput.value = 'Dyli'; // Reset to default
        this.trackingInput.value = '';
        this.carrierSelect.value = '';
    }
    
    async confirmShipping() {
        const shippingTo = this.shippingToInput.value.trim();
        const trackingNumber = this.trackingInput.value.trim();
        const carrier = this.carrierSelect.value;
        
        if (!shippingTo) {
            this.showStatus('Please enter who you are shipping to', 'error');
            return;
        }
        
        if (!trackingNumber) {
            this.showStatus('Please enter a tracking number', 'error');
            return;
        }
        
        if (!carrier) {
            this.showStatus('Please select a carrier', 'error');
            return;
        }
        
        try {
            this.setLoading(true);
            const shippingCards = this.getShippingCards();
            const shippedDate = new Date().toISOString();
            
            for (const card of shippingCards) {
                const updates = {
                    shippingStatus: 'shipped',
                    shippingTo: shippingTo,
                    trackingNumber: trackingNumber,
                    carrier: carrier,
                    shippedDate: shippedDate
                };
                
                if (this.database) {
                    await this.updatePSAIdInDatabase(card.id, updates);
                }
                
                // Update local array
                Object.assign(card, updates);
            }
            
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
            }
            
            this.hideShippingModal();
            this.updateUI();
            this.showStatus(`${shippingCards.length} card(s) shipped to ${shippingTo} with tracking: ${trackingNumber}`, 'success');
        } catch (error) {
            console.error('Error confirming shipping:', error);
            this.showStatus('Error confirming shipping', 'error');
        } finally {
            this.setLoading(false);
        }
    }
    
    // Helper methods
    getShippingCards() {
        return this.psaIds.filter(card => card.shippingStatus === 'prepare_to_ship');
    }
    
    getShippedCards() {
        return this.psaIds.filter(card => card.shippingStatus === 'shipped');
    }
    
    exportShippingHistory() {
        const shippedCards = this.getShippedCards();
        if (shippedCards.length === 0) {
            this.showStatus('No shipped cards to export', 'error');
            return;
        }
        
        const headers = ['PSA_ID', 'Value_USD', 'Shipped_To', 'Tracking_Number', 'Carrier', 'Shipped_Date', 'Comments'];
        const rows = shippedCards.map(card => [
            card.id,
            card.cost || '',
            card.shippingTo || '',
            card.trackingNumber || '',
            card.carrier || '',
            card.shippedDate ? new Date(card.shippedDate).toLocaleDateString() : '',
            card.comments || ''
        ]);
        
        const csvContent = [headers, ...rows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `psa-shipping-history-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        window.URL.revokeObjectURL(url);
        this.showStatus(`Exported ${shippedCards.length} shipped cards to CSV`, 'success');
    }

    async handleImageUpload(event) {
        const files = Array.from(event.target.files);
        
        if (files.length === 0) return;

        this.showStatus('Processing images...', 'info');

        let successCount = 0;
        let totalFiles = files.length;
        let errorDetails = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.type.startsWith('image/')) {
                console.log(`\n--- Processing file ${i + 1}: ${file.name} ---`);
                const result = await this.processImage(file);
                if (result.success) {
                    successCount++;
                    console.log(`✅ Success: Found PSA ID ${result.psaId}`);
                    
                    // Always fetch PSA info and add with price (formerly "shipout" behavior)
                    await this.addPSAIdWithPrice(result.psaId, result.url);
                } else {
                    errorDetails.push(`${file.name}: ${result.error}`);
                    console.log(`❌ Failed: ${result.error}`);
                }
            }
        }

        if (successCount > 0) {
            this.showStatus(`Successfully processed ${successCount}/${totalFiles} images`, 'success');
            this.updateUI();
        } else {
            const errorMsg = errorDetails.length > 0 
                ? `No QR codes found. Issues: ${errorDetails.join('; ')}`
                : 'No PSA QR codes found in the uploaded images. Make sure the QR code is visible and the image is clear.';
            this.showStatus(errorMsg, 'error');
        }

        event.target.value = '';
    }

    processImage(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        console.log(`Image loaded: ${img.width}x${img.height}`);
                        const qrData = this.scanQRCode(img);
                        
                        if (qrData) {
                            console.log(`QR data found: ${qrData}`);
                            const psaId = this.extractPSAId(qrData);
                            
                            if (psaId) {
                                console.log(`PSA ID extracted: ${psaId}`);
                                // Don't add immediately, wait for user to provide cost/comments
                                resolve({ success: true, psaId: psaId, url: qrData });
                            } else {
                                resolve({ success: false, error: 'QR found but not a PSA URL' });
                            }
                        } else {
                            resolve({ success: false, error: 'No QR code detected in image' });
                        }
                    } catch (error) {
                        console.error('Error processing image:', error);
                        resolve({ success: false, error: `Processing error: ${error.message}` });
                    }
                };
                img.onerror = () => {
                    resolve({ success: false, error: 'Failed to load image' });
                };
                img.src = e.target.result;
            };
            reader.onerror = () => {
                resolve({ success: false, error: 'Failed to read file' });
            };
            reader.readAsDataURL(file);
        });
    }

    scanQRCode(img) {
        // Increase size for better QR detail
        const maxSize = 1200;
        let { width, height } = img;
        
        if (width > maxSize || height > maxSize) {
            const scale = Math.min(maxSize / width, maxSize / height);
            width *= scale;
            height *= scale;
        }

        // Create a fresh canvas for each scan
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = width;
        canvas.height = height;
        
        ctx.drawImage(img, 0, 0, width, height);

        // Try multiple scanning strategies
        const strategies = [
            () => this.scanFullImage(ctx, width, height),
            () => this.scanTopRightRegions(ctx, width, height),
            () => this.scanWithPreprocessing(ctx, width, height),
            () => this.scanWithAggressivePreprocessing(ctx, width, height),
            () => this.scanWithSharpening(ctx, width, height)
        ];

        for (let i = 0; i < strategies.length; i++) {
            console.log(`Attempting strategy ${i + 1}...`);
            const result = strategies[i]();
            if (result && this.isPSAUrl(result)) {
                console.log(`✅ Success with strategy ${i + 1}:`, result);
                return result;
            }
        }

        console.log('❌ All strategies failed');
        return null;
    }

    scanFullImage(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const qrCode = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth",
        });
        return qrCode ? qrCode.data : null;
    }

    scanTopRightRegions(ctx, width, height) {
        // Try multiple top-right region configurations
        const regions = [
            { x: 0.65, y: 0, w: 0.35, h: 0.35 },
            { x: 0.6, y: 0, w: 0.4, h: 0.4 },
            { x: 0.7, y: 0, w: 0.3, h: 0.3 },
            { x: 0.55, y: 0, w: 0.45, h: 0.45 },
            { x: 0.72, y: 0.02, w: 0.28, h: 0.25 }
        ];

        for (const region of regions) {
            const x = Math.floor(width * region.x);
            const y = Math.floor(height * region.y);
            const w = Math.floor(width * region.w);
            const h = Math.floor(height * region.h);

            if (w > 50 && h > 50 && x + w <= width && y + h <= height) {
                const regionData = ctx.getImageData(x, y, w, h);
                const qrCode = jsQR(regionData.data, regionData.width, regionData.height, {
                    inversionAttempts: "attemptBoth",
                });
                if (qrCode) return qrCode.data;
            }
        }
        return null;
    }

    scanWithPreprocessing(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const thresholds = [120, 140, 160, 100, 180];
        
        for (const threshold of thresholds) {
            const processedData = this.createHighContrastVersion(imageData, threshold);
            const qrCode = jsQR(processedData.data, processedData.width, processedData.height, {
                inversionAttempts: "attemptBoth",
            });
            if (qrCode) return qrCode.data;
        }
        return null;
    }

    scanWithAggressivePreprocessing(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const processed = this.applyAggressiveFilters(imageData);
        
        const qrCode = jsQR(processed.data, processed.width, processed.height, {
            inversionAttempts: "attemptBoth",
        });
        return qrCode ? qrCode.data : null;
    }

    scanWithSharpening(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const sharpened = this.applySharpeningFilter(imageData);
        const contrast = this.createHighContrastVersion(sharpened, 130);
        
        const qrCode = jsQR(contrast.data, contrast.width, contrast.height, {
            inversionAttempts: "attemptBoth",
        });
        return qrCode ? qrCode.data : null;
    }

    extractTopRightRegion(ctx, width, height) {
        // Extract the top-right corner where PSA QR codes are typically located
        const regionX = Math.floor(width * 0.65);
        const regionY = 0;
        const regionWidth = Math.floor(width * 0.35);
        const regionHeight = Math.floor(height * 0.35);
        
        if (regionWidth < 50 || regionHeight < 50) {
            return null;
        }
        
        try {
            return ctx.getImageData(regionX, regionY, regionWidth, regionHeight);
        } catch (error) {
            console.error('Error extracting region:', error);
            return null;
        }
    }

    createHighContrastVersion(originalImageData, threshold = 130) {
        const data = new Uint8ClampedArray(originalImageData.data);
        
        // Convert to high contrast black and white
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            
            // Calculate luminance
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
            
            // Apply threshold for high contrast
            const value = luminance > threshold ? 255 : 0;
            
            data[i] = value;     // R
            data[i + 1] = value; // G
            data[i + 2] = value; // B
            // Alpha stays the same
        }
        
        return new ImageData(data, originalImageData.width, originalImageData.height);
    }

    applyAggressiveFilters(imageData) {
        const data = new Uint8ClampedArray(imageData.data);
        const { width, height } = imageData;
        
        // First pass: Reduce reflections by targeting bright spots
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
            
            // Aggressive contrast with reflection handling
            let value;
            if (luminance > 200) {
                // Very bright (likely reflection) - make it white
                value = 255;
            } else if (luminance > 110) {
                // Medium bright - make it white  
                value = 255;
            } else {
                // Dark - make it black
                value = 0;
            }
            
            data[i] = value;
            data[i + 1] = value;
            data[i + 2] = value;
        }
        
        return new ImageData(data, width, height);
    }

    applySharpeningFilter(imageData) {
        const { data, width, height } = imageData;
        const output = new Uint8ClampedArray(data);
        
        // Sharpening kernel
        const kernel = [
            0, -1, 0,
            -1, 5, -1,
            0, -1, 0
        ];
        
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                for (let c = 0; c < 3; c++) { // RGB channels only
                    let sum = 0;
                    let kernelIndex = 0;
                    
                    for (let ky = -1; ky <= 1; ky++) {
                        for (let kx = -1; kx <= 1; kx++) {
                            const pixelIndex = ((y + ky) * width + (x + kx)) * 4 + c;
                            sum += data[pixelIndex] * kernel[kernelIndex];
                            kernelIndex++;
                        }
                    }
                    
                    const outputIndex = (y * width + x) * 4 + c;
                    output[outputIndex] = Math.max(0, Math.min(255, sum));
                }
            }
        }
        
        return new ImageData(output, width, height);
    }

    isPSAUrl(url) {
        // Check if the URL matches PSA pattern - more flexible pattern
        return /psacard\.com.*cert.*\d+/i.test(url) || /psacard\.com\/cert\/\d+/i.test(url);
    }

    extractPSAId(qrData) {
        // Try multiple PSA URL patterns
        const patterns = [
            /https:\/\/www\.psacard\.com\/cert\/(\d+)\/psa/i,
            /https:\/\/www\.psacard\.com\/cert\/(\d+)\/?/i,
            /psacard\.com\/cert\/(\d+)/i
        ];
        
        for (const pattern of patterns) {
            const match = qrData.match(pattern);
            if (match) {
                return match[1];
            }
        }
        return null;
    }

    async addPSAIdWithPrice(psaId, url) {
        try {
            // Fetch PSA card information from API
            const response = await fetch('https://api-pull.gacha.game/api/admin/inventory/analyze-single-psa', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-admin-password': 'nervu2-mEbdyb-xerxev'
                },
                body: JSON.stringify({ psaId })
            });

            if (response.ok) {
                const psaData = await response.json();
                // Add PSA ID with price information
                this.addPSAId(psaId, url, psaData.value ? `${psaData.value}` : '', `API Data: Status: ${psaData.status || 'N/A'}, NFT ID: ${psaData.nftId || 'N/A'}, Owner: ${psaData.owner || 'N/A'}`, 'scanned');
                this.showStatus(`PSA ID ${psaId} added with price: $${psaData.value || 'N/A'}`, 'success');
            } else {
                // If API fails, add without price
                this.addPSAId(psaId, url, '', 'API fetch failed', 'scanned');
                this.showStatus(`PSA ID ${psaId} added (API unavailable)`, 'info');
            }
        } catch (error) {
            console.error('Error fetching PSA data:', error);
            // If API fails, add without price
            this.addPSAId(psaId, url, '', 'API fetch error', 'scanned');
            this.showStatus(`PSA ID ${psaId} added (API error)`, 'info');
        }
    }

    async addPSAId(psaId, url, cost = '', comments = '', status = 'scanned') {
        try {
            // Check if this PSA ID already exists
            const existingIndex = this.psaIds.findIndex(item => item.id === psaId);
            
            if (existingIndex !== -1) {
                // Update existing entry
                const updates = {
                    cost: cost,
                    comments: comments
                };
                
                if (this.database) {
                    await this.updatePSAIdInDatabase(psaId, updates);
                    // Update local array
                    Object.assign(this.psaIds[existingIndex], updates);
                } else {
                    Object.assign(this.psaIds[existingIndex], updates);
                    this.savePSAIdsToLocalStorage();
                }
            } else {
                // Add new entry - all cards start as 'scanned' status
                const newItem = {
                    id: psaId,
                    url: url,
                    cost: cost,
                    comments: comments,
                    timestamp: new Date().toISOString(),
                    status: status, // 'scanned', 'inventory', or 'shipped'
                    shippingStatus: 'scanned',
                    selectedForShipping: false,
                    trackingNumber: '',
                    shippedDate: null,
                    carrier: '',
                    shippingTo: ''
                };
                
                if (this.database) {
                    const savedCard = await this.savePSAIdToDatabase(newItem);
                    this.psaIds.unshift(savedCard);
                } else {
                    this.psaIds.unshift(newItem);
                    this.savePSAIdsToLocalStorage();
                }
            }
        } catch (error) {
            console.error('Error adding/updating PSA ID:', error);
            this.showStatus('Error saving card data', 'error');
        }
    }

    // Database methods
    async loadPSAIdsFromDatabase() {
        try {
            this.setLoading(true);
            const cards = await this.database.getAllCards();
            this.psaIds = cards;
            console.log(`Loaded ${cards.length} cards from database`);
        } catch (error) {
            console.error('Failed to load from database:', error);
            throw error;
        } finally {
            this.setLoading(false);
        }
    }

    async savePSAIdToDatabase(cardData) {
        try {
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
                return;
            }

            const savedCard = await this.database.addCard(cardData);
            console.log('Card saved to database:', savedCard.id);
            return savedCard;
        } catch (error) {
            console.error('Failed to save to database:', error);
            this.savePSAIdsToLocalStorage();
            throw error;
        }
    }

    async updatePSAIdInDatabase(psaId, updates) {
        try {
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
                return;
            }

            const updatedCard = await this.database.updateCard(psaId, updates);
            console.log('Card updated in database:', psaId);
            return updatedCard;
        } catch (error) {
            console.error('Failed to update in database:', error);
            this.savePSAIdsToLocalStorage();
            throw error;
        }
    }

    async deletePSAIdFromDatabase(psaId) {
        try {
            if (!this.database) {
                this.savePSAIdsToLocalStorage();
                return;
            }

            await this.database.deleteCard(psaId);
            console.log('Card deleted from database:', psaId);
        } catch (error) {
            console.error('Failed to delete from database:', error);
            throw error;
        }
    }

    // Fallback localStorage methods
    loadPSAIdsFromLocalStorage() {
        try {
            const stored = localStorage.getItem('psa-scanner-ids');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    }

    savePSAIdsToLocalStorage() {
        try {
            localStorage.setItem('psa-scanner-ids', JSON.stringify(this.psaIds));
        } catch (error) {
            console.error('Failed to save PSA IDs to localStorage:', error);
        }
    }

    setLoading(loading, message = 'Processing...') {
        this.isLoading = loading;
        
        if (loading) {
            this.loadingText.textContent = message;
            this.loadingOverlay.style.display = 'flex';
        } else {
            this.loadingOverlay.style.display = 'none';
        }
    }

    setupRealtimeSubscription() {
        if (!this.database) return;

        this.realtimeSubscription = this.database.subscribeToChanges((payload) => {
            console.log('Real-time update:', payload);
            // Refresh data when changes occur from other clients
            this.loadPSAIdsFromDatabase();
        });
    }

    showCardInfoForm(psaId, url) {
        this.pendingPSAData = { psaId, url };
        this.costInput.value = '';
        this.commentsInput.value = '';
        this.additionalInfo.style.display = 'block';
        this.costInput.focus();
        this.showStatus(`PSA ID ${psaId} found! Please enter card information.`, 'info');
    }

    saveCardInfo() {
        if (!this.pendingPSAData) return;

        const cost = this.costInput.value.trim();
        const comments = this.commentsInput.value.trim();
        
        this.addPSAId(this.pendingPSAData.psaId, this.pendingPSAData.url, cost, comments);
        this.hideCardInfoForm();
        this.updateUI();
        
        const costText = cost ? ` (Cost: $${cost})` : '';
        this.showStatus(`PSA ID ${this.pendingPSAData.psaId} saved successfully!${costText}`, 'success');
        this.pendingPSAData = null;
    }

    cancelCardInfo() {
        this.hideCardInfoForm();
        this.showStatus('Card information entry cancelled.', 'info');
        this.pendingPSAData = null;
    }

    hideCardInfoForm() {
        this.additionalInfo.style.display = 'none';
        this.costInput.value = '';
        this.commentsInput.value = '';
    }

    updateUI() {
        // Update main scanner view
        this.updateScannerView();
        
        // Update shipping view
        this.updateShippingView();
        
        // Update history view
        this.updateHistoryView();
        
        // Show/hide shipping controls based on current mode and view
        this.updateShippingControls();
    }
    
    updateScannerView() {
        this.countSpan.textContent = this.psaIds.length;
        
        if (this.psaIds.length === 0) {
            this.psaList.innerHTML = `
                <div class="empty-state">
                    <p>No PSA IDs scanned yet. Upload or capture PSA card images to get started.</p>
                </div>
            `;
            return;
        }
        
        // Show only cards that are scanned and not processed yet
        const scannerCards = this.psaIds.filter(item => 
            item.shippingStatus === 'scanned'
        );
        
        if (scannerCards.length === 0 && this.psaIds.length > 0) {
            this.psaList.innerHTML = `
                <div class="empty-state">
                    <p>All scanned cards have been processed. Switch to Shipping or History view to see them.</p>
                </div>
            `;
            return;
        }
        
        this.psaList.innerHTML = scannerCards.map((item, originalIndex) => {
            const actualIndex = this.psaIds.indexOf(item);
            const status = item.status || 'scanned';
            const shippingStatus = item.shippingStatus || 'scanned';
            const statusIcon = this.getShippingStatusIcon(shippingStatus);
            
            return `
            <div class="psa-item scanned-item status-${status}" data-index="${actualIndex}">
                <div class="card-selector">
                    <input type="checkbox" class="card-checkbox" data-index="${actualIndex}" ${this.selectedCards.has(actualIndex) ? 'checked' : ''}>
                </div>
                <div class="psa-details">
                    <div class="psa-id">
                        PSA ID: ${item.id} 📋 ${statusIcon}
                        ${item.trackingNumber ? `<span class="tracking-info">📋 ${item.trackingNumber}</span>` : ''}
                    </div>
                    <div class="psa-url">${item.url}</div>
                    ${item.cost ? `<div class="psa-cost psa-value">Value: $${item.cost}</div>` : ''}
                    ${item.comments ? `<div class="psa-comments">Comments: ${item.comments}</div>` : ''}
                    <div class="psa-status">
                        <span class="shipping-status">Status: ${this.getStatusText(status)}</span>
                        ${item.carrier ? `<span class="carrier-info">📦 ${item.carrier}</span>` : ''}
                    </div>
                </div>
                <div class="timestamp">
                    ${new Date(item.timestamp).toLocaleDateString()}
                </div>
            </div>
            `;
        }).join('');
    }
    
    updateShippingView() {
        // Only show cards in "prepare_to_ship" status, not shipped cards
        const shippingCards = this.getShippingCards();
        this.shippingCount.textContent = shippingCards.length;
        
        if (shippingCards.length === 0) {
            this.shippingList.innerHTML = `
                <div class="empty-state">
                    <p>No cards prepared for shipping yet. Select cards from Scanner view to add them here.</p>
                </div>
            `;
            return;
        }
        
        this.shippingList.innerHTML = shippingCards.map(item => {
            const actualIndex = this.psaIds.indexOf(item);
            return `
            <div class="psa-item shipout-item status-prepare_to_ship" data-index="${actualIndex}">
                <div class="card-selector">
                    <input type="checkbox" class="card-checkbox" data-index="${actualIndex}" ${this.selectedCards.has(actualIndex) ? 'checked' : ''}>
                </div>
                <div class="psa-details">
                    <div class="psa-id">
                        PSA ID: ${item.id} 🚚 📦
                    </div>
                    <div class="psa-url">${item.url}</div>
                    ${item.cost ? `<div class="psa-cost psa-value">Value: $${item.cost}</div>` : ''}
                    ${item.comments ? `<div class="psa-comments">Comments: ${item.comments}</div>` : ''}
                    <div class="psa-status">
                        <span class="shipping-status">Status: Ready to Ship</span>
                    </div>
                </div>
                <div class="timestamp">
                    ${new Date(item.timestamp).toLocaleDateString()}
                </div>
            </div>
            `;
        }).join('');
    }
    
    updateHistoryView() {
        const shippedCards = this.getShippedCards();
        this.historyCount.textContent = shippedCards.length;
        
        if (shippedCards.length === 0) {
            this.historyList.innerHTML = `
                <div class="empty-state">
                    <p>No shipped cards yet.</p>
                </div>
            `;
            return;
        }
        
        this.historyList.innerHTML = shippedCards.map(item => `
            <div class="psa-item shipout-item status-shipped">
                <div class="psa-details">
                    <div class="psa-id">
                        PSA ID: ${item.id} 🚚 ✅
                        <span class="tracking-info">📋 ${item.trackingNumber}</span>
                    </div>
                    <div class="psa-url">${item.url}</div>
                    ${item.cost ? `<div class="psa-cost psa-value">Value: $${item.cost}</div>` : ''}
                    ${item.comments ? `<div class="psa-comments">Comments: ${item.comments}</div>` : ''}
                    <div class="psa-status">
                        <span class="shipping-status">Status: Shipped</span>
                        ${item.shippingTo ? `<span class="shipping-to-info">👤 Shipped to: ${item.shippingTo}</span>` : ''}
                        <span class="carrier-info">📦 ${item.carrier}</span>
                    </div>
                </div>
                <div class="timestamp">
                    Scanned: ${new Date(item.timestamp).toLocaleDateString()}
                    <br><small>Shipped: ${new Date(item.shippedDate).toLocaleDateString()}</small>
                </div>
            </div>
        `).join('');
    }

    getShippingStatusIcon(status) {
        const icons = {
            'scanned': '📍',
            'prepare_to_ship': '📦',
            'shipped': '🚚',
            'delivered': '✅'
        };
        return icons[status] || '📍';
    }

    getShippingStatusText(status) {
        const statusTexts = {
            'scanned': 'Scanned',
            'prepare_to_ship': 'Ready to Ship',
            'shipped': 'Shipped',
            'delivered': 'Delivered'
        };
        return statusTexts[status] || 'Scanned';
    }

    getStatusText(status) {
        const statusTexts = {
            'scanned': 'Scanned',
            'inventory': 'In Inventory',
            'shipped': 'Shipped'
        };
        return statusTexts[status] || 'Scanned';
    }

    updateShippingControls() {
        const updatePricesBtn = document.getElementById('update-prices-btn');
        const selectAllBtn = document.getElementById('select-all-btn');
        const deleteSelectedBtn = document.getElementById('delete-selected-btn');
        const enterInventoryBtn = document.getElementById('enter-inventory-btn');
        const shipOutBtn = document.getElementById('ship-out-btn');
        const shippingSelectAllBtn = document.getElementById('shipping-select-all-btn');
        
        // Check for cards without prices
        const cardsWithoutPrices = this.psaIds.filter(item => !item.cost || item.cost === '');
        if (cardsWithoutPrices.length > 0) {
            updatePricesBtn.style.display = 'inline-block';
        } else {
            updatePricesBtn.style.display = 'none';
        }
        
        if (this.currentView === 'scanner') {
            // Show action buttons if there are scanned cards
            const scannedCards = this.psaIds.filter(item => item.shippingStatus === 'scanned');
            if (scannedCards.length > 0) {
                selectAllBtn.style.display = 'inline-block';
                deleteSelectedBtn.style.display = 'inline-block';
                enterInventoryBtn.style.display = 'inline-block';
                shipOutBtn.style.display = 'inline-block';
            } else {
                selectAllBtn.style.display = 'none';
                deleteSelectedBtn.style.display = 'none';
                enterInventoryBtn.style.display = 'none';
                shipOutBtn.style.display = 'none';
            }
            // Hide shipping select all in scanner view
            shippingSelectAllBtn.style.display = 'none';
        } else if (this.currentView === 'shipping') {
            // Hide scanner action buttons
            selectAllBtn.style.display = 'none';
            deleteSelectedBtn.style.display = 'none';
            enterInventoryBtn.style.display = 'none';
            shipOutBtn.style.display = 'none';
            
            // Show shipping select all if there are cards ready to ship
            const shippingCards = this.psaIds.filter(item => item.shippingStatus === 'prepare_to_ship');
            if (shippingCards.length > 0) {
                shippingSelectAllBtn.style.display = 'inline-block';
            } else {
                shippingSelectAllBtn.style.display = 'none';
            }
        } else {
            // Hide all action buttons in other views
            selectAllBtn.style.display = 'none';
            deleteSelectedBtn.style.display = 'none';
            enterInventoryBtn.style.display = 'none';
            shipOutBtn.style.display = 'none';
            shippingSelectAllBtn.style.display = 'none';
        }
    }

    async clearAllPSAIds() {
        if (this.psaIds.length === 0) return;
        
        if (confirm(`Are you sure you want to clear all ${this.psaIds.length} PSA IDs?`)) {
            try {
                this.setLoading(true);
                
                if (this.database) {
                    await this.database.clearAllCards();
                }
                
                this.psaIds = [];
                this.savePSAIdsToLocalStorage(); // Also clear localStorage
                this.updateUI();
                this.showStatus('All PSA IDs cleared', 'info');
            } catch (error) {
                console.error('Error clearing all PSA IDs:', error);
                this.showStatus('Error clearing PSA IDs', 'error');
            } finally {
                this.setLoading(false);
            }
        }
    }

    exportToCSV() {
        if (this.psaIds.length === 0) {
            this.showStatus('No PSA IDs to export', 'error');
            return;
        }

        // Always export in PSA_ID, Value, Date format
        const headers = ['PSA_ID', 'Value_USD', 'Scan_Date'];
        const rows = this.psaIds.map(item => [
            item.id,
            item.cost || '',
            new Date(item.timestamp).toLocaleDateString()
        ]);
        
        const filename = `psa-scanner-${new Date().toISOString().split('T')[0]}.csv`;

        const csvContent = [headers, ...rows]
            .map(row => row.map(field => `"${field}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        window.URL.revokeObjectURL(url);
        
        this.showStatus(`Exported ${this.psaIds.length} PSA IDs to CSV`, 'success');
    }

    showStatus(message, type = 'info') {
        this.statusMessage.textContent = message;
        this.statusMessage.className = `status-message ${type}`;
        this.statusMessage.style.display = 'block';
        
        setTimeout(() => {
            this.statusMessage.style.display = 'none';
        }, 4000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Wait a bit for all scripts to load
    setTimeout(() => {
        new PSAScanner();
    }, 100);
});