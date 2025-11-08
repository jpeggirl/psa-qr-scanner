class PSAScanner {
    constructor() {
        this.psaIds = this.loadPSAIds();
        this.pendingPSAData = null;
        this.currentMode = 'enter'; // 'enter' or 'shipout'
        this.initializeElements();
        this.bindEvents();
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
        this.clearBtn = document.getElementById('clear-btn');
        this.exportBtn = document.getElementById('export-btn');
        this.statusMessage = document.getElementById('status-message');
        this.additionalInfo = document.getElementById('additional-info');
        this.costInput = document.getElementById('cost-input');
        this.commentsInput = document.getElementById('comments-input');
        this.saveInfoBtn = document.getElementById('save-info-btn');
        this.cancelInfoBtn = document.getElementById('cancel-info-btn');
        this.modeRadios = document.querySelectorAll('input[name="mode"]');
    }

    bindEvents() {
        this.cameraInput.addEventListener('change', (e) => this.handleImageUpload(e));
        this.fileInput.addEventListener('change', (e) => this.handleImageUpload(e));
        this.clearBtn.addEventListener('click', () => this.clearAllPSAIds());
        this.exportBtn.addEventListener('click', () => this.exportToCSV());
        this.saveInfoBtn.addEventListener('click', () => this.saveCardInfo());
        this.cancelInfoBtn.addEventListener('click', () => this.cancelCardInfo());
        this.modeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => this.handleModeChange(e));
        });
    }

    handleModeChange(event) {
        this.currentMode = event.target.value;
        this.showStatus(`Mode changed to: ${this.currentMode === 'enter' ? 'Enter Inventory' : 'Ship Out Inventory'}`, 'info');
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
                    
                    // Handle different modes
                    if (this.currentMode === 'shipout') {
                        // Ship out mode - fetch PSA info and add with price
                        await this.addPSAIdWithPrice(result.psaId, result.url);
                    } else {
                        // Enter inventory mode - show form for the first successful scan
                        if (successCount === 1) {
                            this.showCardInfoForm(result.psaId, result.url);
                            return; // Stop processing after first success to get user input
                        }
                    }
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
                    'x-admin-password': 'sleekpokemon25!@#$'
                },
                body: JSON.stringify({ psaId })
            });

            if (response.ok) {
                const psaData = await response.json();
                // Add PSA ID with price information
                this.addPSAId(psaId, url, psaData.value ? `${psaData.value}` : '', `API Data: Status: ${psaData.status || 'N/A'}, NFT ID: ${psaData.nftId || 'N/A'}, Owner: ${psaData.owner || 'N/A'}`);
                this.showStatus(`PSA ID ${psaId} added with price: $${psaData.value || 'N/A'}`, 'success');
            } else {
                // If API fails, add without price
                this.addPSAId(psaId, url, '', 'API fetch failed');
                this.showStatus(`PSA ID ${psaId} added (API unavailable)`, 'info');
            }
        } catch (error) {
            console.error('Error fetching PSA data:', error);
            // If API fails, add without price
            this.addPSAId(psaId, url, '', 'API fetch error');
            this.showStatus(`PSA ID ${psaId} added (API error)`, 'info');
        }
    }

    addPSAId(psaId, url, cost = '', comments = '') {
        // Check if this PSA ID already exists
        const existingIndex = this.psaIds.findIndex(item => item.id === psaId);
        
        if (existingIndex !== -1) {
            // Update existing entry with cost and comments
            this.psaIds[existingIndex].cost = cost;
            this.psaIds[existingIndex].comments = comments;
            this.psaIds[existingIndex].mode = this.currentMode;
        } else {
            // Add new entry
            const newItem = {
                id: psaId,
                url: url,
                cost: cost,
                comments: comments,
                mode: this.currentMode,
                timestamp: new Date().toISOString()
            };
            this.psaIds.unshift(newItem);
        }

        this.savePSAIds();
    }

    loadPSAIds() {
        try {
            const stored = localStorage.getItem('psa-scanner-ids');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    }

    savePSAIds() {
        try {
            localStorage.setItem('psa-scanner-ids', JSON.stringify(this.psaIds));
        } catch (error) {
            console.error('Failed to save PSA IDs:', error);
        }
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
        this.countSpan.textContent = this.psaIds.length;

        if (this.psaIds.length === 0) {
            this.psaList.innerHTML = `
                <div class="empty-state">
                    <p>No PSA IDs scanned yet. Upload or capture PSA card images to get started.</p>
                </div>
            `;
        } else {
            this.psaList.innerHTML = this.psaIds.map(item => {
                const mode = item.mode || 'enter'; // Default to 'enter' for backward compatibility
                const costLabel = mode === 'shipout' ? 'Value' : 'Cost';
                return `
                <div class="psa-item ${mode === 'shipout' ? 'shipout-item' : 'enter-item'}">
                    <div class="psa-details">
                        <div class="psa-id">PSA ID: ${item.id} ${mode === 'shipout' ? '🚚' : '📦'}</div>
                        <div class="psa-url">${item.url}</div>
                        ${item.cost ? `<div class="psa-cost ${mode === 'shipout' ? 'psa-value' : ''}">${costLabel}: $${item.cost}</div>` : ''}
                        ${item.comments ? `<div class="psa-comments">Comments: ${item.comments}</div>` : ''}
                        <div class="psa-mode">Mode: ${mode === 'shipout' ? 'Ship Out' : 'Enter Inventory'}</div>
                    </div>
                    <div class="timestamp">
                        ${new Date(item.timestamp).toLocaleDateString()}
                    </div>
                </div>
                `;
            }).join('');
        }
    }

    clearAllPSAIds() {
        if (this.psaIds.length === 0) return;
        
        if (confirm(`Are you sure you want to clear all ${this.psaIds.length} PSA IDs?`)) {
            this.psaIds = [];
            this.savePSAIds();
            this.updateUI();
            this.showStatus('All PSA IDs cleared', 'info');
        }
    }

    exportToCSV() {
        if (this.psaIds.length === 0) {
            this.showStatus('No PSA IDs to export', 'error');
            return;
        }

        // Check if we have mixed modes or all ship out
        const hasShipOutOnly = this.psaIds.every(item => item.mode === 'shipout');
        const hasEnterOnly = this.psaIds.every(item => item.mode === 'enter');
        
        let headers, rows, filename;
        
        if (hasShipOutOnly) {
            // Ship out mode: single column with PSA IDs only
            headers = ['PSA_ID'];
            rows = this.psaIds.map(item => [item.id]);
            filename = `psa-shipout-${new Date().toISOString().split('T')[0]}.csv`;
        } else if (hasEnterOnly) {
            // Enter inventory mode: full details
            headers = ['PSA_ID', 'URL', 'Cost_USD', 'Comments', 'Scan_Date'];
            rows = this.psaIds.map(item => [
                item.id,
                item.url,
                item.cost || '',
                item.comments || '',
                new Date(item.timestamp).toLocaleDateString()
            ]);
            filename = `psa-inventory-${new Date().toISOString().split('T')[0]}.csv`;
        } else {
            // Mixed mode: include mode column
            headers = ['PSA_ID', 'Mode', 'URL', 'Cost_USD', 'Comments', 'Scan_Date'];
            rows = this.psaIds.map(item => [
                item.id,
                item.mode || 'enter',
                item.url,
                item.cost || '',
                item.comments || '',
                new Date(item.timestamp).toLocaleDateString()
            ]);
            filename = `psa-mixed-${new Date().toISOString().split('T')[0]}.csv`;
        }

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
    new PSAScanner();
});