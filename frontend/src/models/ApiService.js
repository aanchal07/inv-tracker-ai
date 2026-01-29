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
        const errorData = await response.json();
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (err) {
      console.error(`API Fetch Error (${endpoint}):`, err);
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
