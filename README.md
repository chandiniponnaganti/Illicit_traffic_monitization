# Illicit Traffic Monetization Detection Simulator

A stunning, colorful web-based simulator for detecting illicit traffic monetization using hybrid machine learning models (supervised learning + anomaly detection).

## Features

- 🎨 **Beautiful Colorful UI** - Modern, gradient-based design with smooth animations
- 🔄 **Real-time Detection** - Test transactions from your datasets in real-time
- 📊 **Interactive Dashboard** - Visual statistics and detailed prediction results
- 🤖 **Auto Mode** - Continuous automatic transaction analysis
- 📈 **Hybrid ML Models** - Combines Random Forest and PyTorch neural network
- 🎯 **Dataset Integration** - Samples real transactions from Elliptic dataset

## Installation

1. Install required packages:
```bash
pip install -r requirements.txt
```

2. Ensure your model files are in the `models/` directory:
   - `models/supervised_model.pkl`
   - `models/anomaly_model.pkl`

3. Ensure your dataset files are in the project root:
   - `elliptic_txs_features.csv`
   - `elliptic_txs_classes.csv`
   - `elliptic.emb` (optional, for embeddings)

## Running the Application

1. Start the Flask server:
```bash
python app.py
```

2. Open your browser and navigate to:
```
http://localhost:5000
```

## Usage

### Manual Testing
- **Test Illicit Transaction**: Click to test a known illicit transaction from your dataset
- **Test Licit Transaction**: Click to test a known licit transaction
- **Random Transaction**: Test a random transaction from the dataset

### Auto Mode
Click the "Auto Mode" button to enable continuous automatic testing. The system will randomly select and analyze transactions every 3 seconds.

### Keyboard Shortcuts
- `1` - Test illicit transaction
- `2` - Test licit transaction
- `3` - Test random transaction
- `A` - Toggle auto mode

## Features Displayed

- **Verdict**: ILLICIT or LICIT classification
- **Illicit Probability**: Probability score from supervised model (0.000 - 1.000)
- **Reconstruction Error**: Anomaly detection score
- **Hybrid Decision Score**: Combined score from both models
- **Transaction Details**: Transaction ID, time step, actual class, and model predictions

## Technical Details

### Models
- **Supervised Model**: Random Forest Classifier (scikit-learn)
- **Anomaly Model**: PyTorch Neural Network (Autoencoder-style)
- **Feature Count**: 215 features (93 transaction features + 72 aggregate features + 50 embeddings)

### Architecture
- **Backend**: Flask (Python)
- **Frontend**: HTML5, CSS3, JavaScript
- **Styling**: Custom gradient-based design with animations

## Project Structure

```
.
├── app.py                      # Flask application
├── requirements.txt            # Python dependencies
├── templates/
│   └── index.html             # Main HTML template
├── static/
│   ├── style.css              # Styling
│   └── script.js              # Frontend JavaScript
├── models/
│   ├── supervised_model.pkl   # Random Forest model
│   └── anomaly_model.pkl     # PyTorch model
└── README.md                  # This file
```

## Notes

- The application will work even if the full dataset is not available (uses synthetic data generation)
- Large datasets are loaded in chunks for better performance
- The UI is fully responsive and works on desktop and mobile devices
- All predictions are logged with timestamps

## Troubleshooting

### Models not loading
- Ensure model files exist in `models/` directory
- Check that PyTorch and scikit-learn versions are compatible

### Dataset not loading
- Check file paths are correct
- For very large files, the app will load a sample (first 50,000 rows)
- The app will fall back to synthetic data generation if datasets are unavailable

### Port already in use
- Change the port in `app.py`: `app.run(debug=True, host='0.0.0.0', port=5001)`

## License

This project is part of research on "Illicit traffic monetization on darkgram detection for security automation using crypto mining and machine learning techniques"

