# PSA Card QR Scanner

A mobile-optimized web application for scanning QR codes from PSA graded trading cards and exporting PSA certification IDs to CSV format.

## Features

- 📱 **Mobile-Responsive**: Optimized for both mobile and desktop use
- 📷 **Camera Integration**: Take photos directly from mobile devices
- 📁 **File Upload**: Upload existing images from device storage
- 🔍 **Smart QR Detection**: Focuses on top-right corner where PSA QR codes are located
- 💾 **Local Storage**: Automatically saves scanned PSA IDs locally
- 📊 **CSV Export**: Export all collected PSA IDs with scan dates
- 🗑️ **Data Management**: Clear all stored data when needed

## How to Use

1. **Open the App**: Open `index.html` in any modern web browser
2. **Scan Cards**: 
   - Use "Take Photo" for camera capture (mobile)
   - Use "Upload Image" to select images from device
   - Supports multiple image uploads at once
3. **View Results**: Scanned PSA IDs appear in the results section
4. **Export Data**: Click "Export CSV" to download all PSA IDs as a CSV file
5. **Clear Data**: Use "Clear All" to remove all stored PSA IDs

## Supported Card Format

The app is designed for PSA graded cards that have:
- QR codes located in the **top-right corner**
- QR codes that link to URLs in the format: `https://www.psacard.com/cert/[PSA_ID]/psa`

Example: A QR code linking to `https://www.psacard.com/cert/63076723/psa` will extract the PSA ID `63076723`.

## Technical Details

- **Frontend**: Vanilla HTML, CSS, and JavaScript
- **QR Detection**: jsQR library for client-side QR code scanning
- **Storage**: Browser localStorage for data persistence
- **No Server Required**: Runs entirely in the browser

## Browser Compatibility

Works on all modern browsers that support:
- File API
- Canvas API
- ES6+ JavaScript features
- localStorage

## Privacy

- All processing happens locally in your browser
- No data is sent to external servers
- PSA IDs are stored only in your browser's local storage
- You can clear all data at any time using the "Clear All" button

## CSV Export Format

The exported CSV file contains:
- `PSA_ID`: The extracted PSA certification ID
- `URL`: The full QR code URL
- `Scan_Date`: Date when the card was scanned

## Troubleshooting

**QR Code Not Detected:**
- Ensure the image is clear and well-lit
- Make sure the QR code is visible in the top-right corner
- Try cropping the image to focus on the QR code area

**Multiple Upload Issues:**
- Upload images one at a time if batch processing fails
- Ensure all files are valid image formats (JPG, PNG, etc.)

**Export Not Working:**
- Check that you have PSA IDs in your list
- Ensure your browser allows file downloads