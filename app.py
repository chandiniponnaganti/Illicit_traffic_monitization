from flask import Flask, render_template, jsonify, request
import pandas as pd
import numpy as np
import joblib
import torch
import torch.nn as nn
import torch.nn.functional as F
import os
from datetime import datetime
import random

app = Flask(__name__, static_folder='static', static_url_path='/static')

# Global variables for models and data
supervised_model = None
anomaly_model = None
device = None
feature_columns = None
dataset_features = None
dataset_classes = None

# Load models and prepare data
def load_models():
    global supervised_model, anomaly_model, device, feature_columns, dataset_features, dataset_classes
    
    # Set device
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")
    
    # Load supervised model
    try:
        supervised_model = joblib.load("models/supervised_model.pkl")
        feature_columns = list(supervised_model.feature_names_in_)
        print(f"Loaded supervised model with {len(feature_columns)} features")
    except Exception as e:
        print(f"Error loading supervised model: {e}")
        return False
    
        # Load anomaly model (PyTorch)
    try:
        # Define the model architecture first (must match training)
        class Network(nn.Module):
            def __init__(self):
                super().__init__()
                self.hidden = nn.Linear(215, 50)
                self.output = nn.Linear(50, 1)
                self.out = nn.Sigmoid()
            
            def forward(self, x):
                x = F.relu(self.hidden(x))
                x = self.out(self.output(x))
                return x
        
        # Load the model
        anomaly_model = joblib.load("models/anomaly_model.pkl")
        if isinstance(anomaly_model, nn.Module):
            anomaly_model.eval()
            anomaly_model.to(device)
        print("Loaded anomaly model")
    except Exception as e:
        print(f"Error loading anomaly model: {e}")
        print("Note: Anomaly detection will be disabled")
        anomaly_model = None
    
    # Load dataset for sampling
    try:
        print("Loading datasets...")
        # Try to load a reasonable sample size
        try:
            dataset_features = pd.read_csv("elliptic_txs_features.csv", header=None, nrows=50000)
        except:
            # If file is too large, try reading in chunks
            print("Reading dataset in chunks...")
            chunk_list = []
            chunk_size = 10000
            for chunk in pd.read_csv("elliptic_txs_features.csv", header=None, chunksize=chunk_size, nrows=50000):
                chunk_list.append(chunk)
            dataset_features = pd.concat(chunk_list, ignore_index=True)
        
        dataset_classes = pd.read_csv("elliptic_txs_classes.csv")
        
        # Prepare feature columns
        tx_features = [f"tx_feat_{i}" for i in range(2, 95)]
        agg_features = [f"agg_feat_{i}" for i in range(1, 73)]
        dataset_features.columns = ["txId", "time_step"] + tx_features + agg_features
        
        # Merge with classes
        dataset_features = pd.merge(dataset_features, dataset_classes, left_on="txId", right_on="txId", how='left')
        dataset_features['class'] = dataset_features['class'].apply(lambda x: '0' if x == "unknown" else x)
        
        print(f"Loaded {len(dataset_features)} samples from dataset")
    except Exception as e:
        print(f"Warning: Could not load full dataset: {e}")
        print("Will use synthetic data generation instead")
        dataset_features = None
        dataset_classes = None
    
    return True

# Autoencoder anomaly detection
def autoencoder_anomaly_score(model, df, threshold=0.08):
    """Calculate reconstruction error using autoencoder"""
    if model is None:
        return 0.0, False
    
    try:
        with torch.no_grad():
            x = torch.tensor(df.values, dtype=torch.float32).to(device)
            # For the Network model, it's a classifier, not an autoencoder
            # So we'll use the output probability as anomaly indicator
            output = model(x)
            # Use reconstruction error approximation based on output
            # Lower output = more anomalous for this use case
            anomaly_score = 1.0 - output.item()
            is_anomaly = anomaly_score > threshold
            return anomaly_score, is_anomaly
    except Exception as e:
        print(f"Error in anomaly detection: {e}")
        return 0.0, False

# Hybrid prediction function
def hybrid_predict(df):
    """Combine supervised and anomaly detection models"""
    try:
        # Supervised prediction
        sup_pred = supervised_model.predict(df)[0]
        sup_prob = supervised_model.predict_proba(df)[0][1]
        
        # Anomaly detection
        recon_error, is_anomaly = autoencoder_anomaly_score(anomaly_model, df)
        
        # Weighted hybrid logic
        score = 0.0
        if sup_pred == 1:
            score += 0.6
        if is_anomaly:
            score += 0.4
        
        verdict = "ILLICIT" if score >= 0.6 else "LICIT"
        
        return {
            "verdict": verdict,
            "illicit_probability": round(float(sup_prob), 3),
            "reconstruction_error": round(float(recon_error), 5),
            "hybrid_score": round(score, 3),
            "supervised_prediction": int(sup_pred),
            "is_anomaly": bool(is_anomaly),
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        }
    except Exception as e:
        print(f"Error in prediction: {e}")
        return {
            "verdict": "ERROR",
            "illicit_probability": 0.0,
            "reconstruction_error": 0.0,
            "hybrid_score": 0.0,
            "error": str(e)
        }

# Sample real data from dataset
def sample_from_dataset(class_type=None):
    """Sample a real transaction from the dataset"""
    global dataset_features, feature_columns
    
    if dataset_features is None or feature_columns is None:
        # Generate synthetic data if dataset not available
        return generate_synthetic_sample(class_type)
    
    # Filter by class if specified
    if class_type == "illicit":
        filtered = dataset_features[dataset_features['class'] == '1']
    elif class_type == "licit":
        filtered = dataset_features[dataset_features['class'] == '2']
    else:
        filtered = dataset_features
    
    if len(filtered) == 0:
        filtered = dataset_features
    
    # Random sample
    sample = filtered.sample(1).iloc[0]
    
    # Extract features
    tx_features = [f"tx_feat_{i}" for i in range(2, 95)]
    agg_features = [f"agg_feat_{i}" for i in range(1, 73)]
    
    # Try to load embeddings if available
    try:
        embeddings = pd.read_csv("elliptic.emb", delimiter=" ", skiprows=1, header=None, nrows=10000)
        embed_names = [f"emb_{i}" for i in range(1, 51)]
        embeddings.columns = ['txId'] + embed_names
        
        # Merge embeddings
        sample_with_emb = pd.merge(
            pd.DataFrame([sample]),
            embeddings,
            left_on='txId',
            right_on='txId',
            how='left'
        )
        
        if len(sample_with_emb) > 0 and not sample_with_emb[embed_names].isna().all().all():
            features = sample[tx_features + agg_features].tolist() + sample_with_emb[embed_names].iloc[0].fillna(0).tolist()
        else:
            # Fill with zeros if embeddings not found
            features = sample[tx_features + agg_features].tolist() + [0.0] * 50
    except:
        # If embeddings file not available, use zeros
        features = sample[tx_features + agg_features].tolist() + [0.0] * 50
    
    # Create DataFrame with correct column names
    feature_df = pd.DataFrame([features], columns=feature_columns)
    
    return {
        "txId": int(sample['txId']),
        "time_step": int(sample['time_step']),
        "actual_class": str(sample['class']),
        "features": feature_df
    }

# Generate synthetic sample if dataset not available
def generate_synthetic_sample(class_type=None):
    """Generate synthetic transaction data"""
    global feature_columns
    
    if feature_columns is None:
        return None
    
    # Generate baseline features
    if class_type == "illicit":
        # Higher values for illicit patterns
        features = np.random.normal(loc=0.5, scale=1.0, size=len(feature_columns))
        # Boost certain features
        for i, col in enumerate(feature_columns):
            if any(keyword in col.lower() for keyword in ['cpu', 'packet', 'flow', 'crypto']):
                features[i] = np.random.uniform(0.7, 1.5)
    elif class_type == "licit":
        # Lower, normal values for licit
        features = np.random.normal(loc=0.0, scale=0.3, size=len(feature_columns))
    else:
        # Random
        features = np.random.normal(loc=0.0, scale=0.5, size=len(feature_columns))
    
    feature_df = pd.DataFrame([features], columns=feature_columns)
    
    return {
        "txId": random.randint(100000000, 999999999),
        "time_step": random.randint(1, 49),
        "actual_class": "1" if class_type == "illicit" else ("2" if class_type == "licit" else "0"),
        "features": feature_df
    }

@app.route('/')
def index():
    """Main page"""
    return render_template('index.html')

@app.route('/api/sample', methods=['POST'])
def sample_data():
    """Sample data from dataset"""
    data = request.json
    class_type = data.get('class_type', None)  # 'illicit', 'licit', or None
    
    sample = sample_from_dataset(class_type)
    
    if sample is None:
        return jsonify({"error": "Dataset not available"}), 500
    
    return jsonify({
        "txId": sample["txId"],
        "time_step": sample["time_step"],
        "actual_class": sample["actual_class"],
        "class_name": "Illicit" if sample["actual_class"] == "1" else "Licit" if sample["actual_class"] == "2" else "Unknown"
    })

@app.route('/api/predict', methods=['POST'])
def predict():
    """Make prediction on transaction data"""
    data = request.json
    
    # Get class type for sampling
    class_type = data.get('class_type', None)
    
    # Sample from dataset
    sample = sample_from_dataset(class_type)
    
    if sample is None:
        return jsonify({"error": "Dataset not available"}), 500
    
    # Make prediction
    result = hybrid_predict(sample["features"])
    
    # Add sample info
    result["txId"] = sample["txId"]
    result["time_step"] = sample["time_step"]
    result["actual_class"] = sample["actual_class"]
    result["class_name"] = "Illicit" if sample["actual_class"] == "1" else "Licit" if sample["actual_class"] == "2" else "Unknown"
    
    return jsonify(result)

@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Get dataset statistics"""
    global dataset_features
    
    if dataset_features is None:
        return jsonify({
            "total_transactions": 0,
            "illicit_count": 0,
            "licit_count": 0,
            "unknown_count": 0
        })
    
    total = len(dataset_features)
    illicit = len(dataset_features[dataset_features['class'] == '1'])
    licit = len(dataset_features[dataset_features['class'] == '2'])
    unknown = len(dataset_features[dataset_features['class'] == '0'])
    
    return jsonify({
        "total_transactions": total,
        "illicit_count": illicit,
        "licit_count": licit,
        "unknown_count": unknown,
        "illicit_percentage": round((illicit / total) * 100, 2) if total > 0 else 0,
        "licit_percentage": round((licit / total) * 100, 2) if total > 0 else 0
    })

if __name__ == '__main__':
    print("Initializing application...")
    if load_models():
        print("Models loaded successfully!")
        app.run(debug=True, host='0.0.0.0', port=5000)
    else:
        print("Failed to load models. Please check model files.")

