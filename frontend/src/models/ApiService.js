/**
 * Base API Service - Handles all HTTP communications
 * Part of the Model layer in MVC architecture
 */

// Use empty string for relative URLs - Vite proxy will forward /api/* to backend
// This eliminates CORS issues during development
const API_BASE_URL = '';

class ApiService {
  /**
   * Generic API fetch method with error handling
   * @param {string} endpoint - API endpoint
   * @param {Object} options - Fetch options
   * @returns {Promise} - API response
   */
  static async fetch(endpoint, options = {}) {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (e) {
          // If response is not JSON, create a generic error
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        // Handle validation errors with field-specific messages
        if (errorData.errors && typeof errorData.errors === 'object') {
          const errorMessages = Object.entries(errorData.errors)
            .map(([field, msg]) => `${field}: ${msg}`)
            .join(', ');
          throw new Error(errorMessages || errorData.message || `Validation failed`);
        }
        
        // Use the message from error response, or fallback
        throw new Error(errorData.message || errorData.error || `HTTP error! status: ${response.status}`);
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (err) {
      console.error(`API Fetch Error (${endpoint}):`, err);
      // Don't append "Is the backend server running?" for validation errors (4xx)
      // Only append for network/connection errors
      if (err.message.includes('HTTP error!') || err.message.includes('Validation')) {
        throw err; // Re-throw as-is for HTTP/validation errors
      }
      throw new Error(err.message + ". Is the backend server running?");
    }
  }

  /**
   * GET request
   */
  static get(endpoint) {
    return this.fetch(endpoint, { method: 'GET' });
  }

  /**
   * POST request
   */
  static post(endpoint, data) {
    return this.fetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  /**
   * PUT request
   */
  static put(endpoint, data) {
    return this.fetch(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  /**
   * DELETE request
   */
  static delete(endpoint) {
    return this.fetch(endpoint, { method: 'DELETE' });
  }
}

export default ApiService;
