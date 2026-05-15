import face_recognition #main library for face detection and encoding faces
import numpy as np #encodings
import json #for converting encodings
from PIL import Image #all libraries needed for image processing, face recognition encoding decoding and error handling
import io
import base64 #image manipulation and decoding
import traceback # for error handling
import cv2
import os #for file path operations

def validate_image(image_array): # check if the image is valid shape, type and size
    """Validate image array for face recognition."""
    print(f"Validating image array - Shape: {image_array.shape}, Type: {image_array.dtype}")
    if image_array is None:
        raise ValueError("Image array is None")
    if not isinstance(image_array, np.ndarray):
        raise ValueError("Image must be a numpy array")
    if len(image_array.shape) != 3:
        raise ValueError(f"Image must be a 3D array (height, width, channels), got shape {image_array.shape}")
    if image_array.shape[2] != 3:
        raise ValueError(f"Image must have 3 color channels (RGB), got {image_array.shape[2]} channels")
    if image_array.dtype != np.uint8:
        raise ValueError(f"Image must be uint8 type, got {image_array.dtype}")
    if image_array.size == 0:
        raise ValueError("Image array is empty")
    if np.any(np.isnan(image_array)):
        raise ValueError("Image array contains NaN values")
    if np.any(np.isinf(image_array)):
        raise ValueError("Image array contains infinite values")
    return True

def preprocess_image(image_array): #improves the image quality for better face detection
    """Preprocess image for better face detection.""" #processing can help in low light conditions
    try:
        print("Starting image preprocessing...")
        # Convert to grayscale
        gray = cv2.cvtColor(image_array, cv2.COLOR_RGB2GRAY)
        print("Converted to grayscale")
        
        # Apply histogram equalization
        gray = cv2.equalizeHist(gray)
        print("Applied histogram equalization")
        
        # Apply Gaussian blur to reduce noise
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        print("Applied Gaussian blur")
        
        # Apply adaptive thresholding
        thresh = cv2.adaptiveThreshold(blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                                     cv2.THRESH_BINARY, 11, 2)
        print("Applied adaptive thresholding")
        
        # Convert back to RGB
        enhanced = cv2.cvtColor(thresh, cv2.COLOR_GRAY2RGB)
        print("Converted back to RGB")
        
        return enhanced
    except Exception as e:
        print(f"Error in image preprocessing: {str(e)}")
        print("Full traceback:")
        print(traceback.format_exc())
        return image_array

def get_face_encoding(image_array): #main function to get the face encoding
    """Get face encoding from image array."""
    try:
        print("\nStarting face detection...")
        print(f"Input image shape: {image_array.shape}, dtype: {image_array.dtype}")
        
        # Validate image before processing
        validate_image(image_array)
        
        # Try face detection with different parameters
        print("Trying face detection with default parameters...")
        face_locations = face_recognition.face_locations(image_array, model="hog")
        print(f"Found {len(face_locations)} face(s) in the image")
        
        # If no faces found, try with upsampling
        if not face_locations:
            print("No faces found, trying with upsampling...")
            face_locations = face_recognition.face_locations(image_array, model="hog", number_of_times_to_upsample=2)
            print(f"Found {len(face_locations)} face(s) in upsampled image")
        
        # If still no faces, try with CNN model
        if not face_locations:
            print("No faces found with HOG, trying CNN model...")
            face_locations = face_recognition.face_locations(image_array, model="cnn")
            print(f"Found {len(face_locations)} face(s) with CNN model")
        
        if not face_locations:
            print("No faces found in any detection attempt")
            return None
            
        # Get face encodings
        print("Generating face encodings...")
        face_encodings = face_recognition.face_encodings(image_array, face_locations)
        print(f"Generated {len(face_encodings)} face encoding(s)")
        
        if not face_encodings:
            print("No face encodings generated")
            return None
            
        print("Face encoding successful")
        return face_encodings[0]
    except Exception as e:
        print(f"Error getting face encoding: {str(e)}")
        print("Full traceback:")
        print(traceback.format_exc())
        raise

def compare_faces(known_encoding, unknown_encoding, tolerance=0.6): #compare the face encodings if its the same person or not
    """Compare two face encodings."""
    if known_encoding is None or unknown_encoding is None:
        print("One or both face encodings are None")
        return False
    if not isinstance(known_encoding, np.ndarray) or not isinstance(unknown_encoding, np.ndarray):
        print("Encodings must be numpy arrays")
        return False
    return face_recognition.compare_faces([known_encoding], unknown_encoding, tolerance)[0]

def encoding_to_json(encoding): #convert face encodings to JSON format
    """Convert numpy array to JSON string."""
    if encoding is None:
        return None
    if not isinstance(encoding, np.ndarray):
        raise ValueError("Encoding must be a numpy array")
    return encoding.tolist()

def json_to_encoding(json_string): #convert JSON format to face encodings
    """Convert JSON string to numpy array."""
    if json_string is None:
        return None
    if not isinstance(json_string, list):
        raise ValueError("JSON string must be a list")
    return np.array(json_string)

def decode_base64_image(base64_string): #to handle image uploads from frontend #converts to image array
    import base64
    import numpy as np
    import cv2

    # Remove header if present # allow images to backend process
    if base64_string.startswith('data:image'):
        base64_string = base64_string.split(',')[1]
    img_data = base64.b64decode(base64_string)
    np_arr = np.frombuffer(img_data, np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    print("Decoded image shape:", img.shape)
    return img